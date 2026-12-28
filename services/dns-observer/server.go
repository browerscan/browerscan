package main

import (
	"encoding/binary"
	"io"
	"net"
	"net/netip"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type server struct {
	zone, ns                  string
	key                       []byte
	limit                     *limiter
	observe                   func(token string, resolver netip.Addr)
	queries, limited, refused atomic.Int64
}

// handle returns nil when the query must be dropped.
func (s *server) handle(msg []byte, from netip.Addr, now time.Time) []byte {
	s.queries.Add(1)
	if !s.limit.allow(from, now) {
		s.limited.Add(1)
		return nil
	}
	q, err := parseQuery(msg)
	if err != nil {
		if len(msg) < 12 || msg[2]&0x80 != 0 {
			return nil // never answer an answer
		}
		return reply(query{id: q.id}, rcodeForm, false, nil, nil)
	}
	if q.opcode != 0 {
		return reply(q, rcodeNotImp, false, nil, nil)
	}
	if q.qclass != classIN || (q.name != s.zone && !strings.HasSuffix(q.name, "."+s.zone)) {
		s.refused.Add(1)
		return reply(q, rcodeRefused, false, nil, nil)
	}
	if q.name == s.zone {
		switch q.qtype {
		case typeSOA:
			return reply(q, rcodeOK, true, soa(s.zone, s.ns, delegationTTL), nil)
		case typeNS:
			return reply(q, rcodeOK, true, record(s.zone, typeNS, delegationTTL, packName(s.ns)), nil)
		}
		return reply(q, rcodeOK, true, nil, soa(s.zone, s.ns, negativeTTL))
	}
	token, ok := validLabel(s.key, strings.TrimSuffix(q.name, "."+s.zone), now)
	if !ok {
		return reply(q, rcodeNX, true, nil, soa(s.zone, s.ns, negativeTTL))
	}
	s.observe(token, from)
	// The question itself is the measurement. No address means the browser connects nowhere.
	return reply(q, rcodeOK, true, nil, soa(s.zone, s.ns, negativeTTL))
}

func (s *server) serveUDP(conn *net.UDPConn) error {
	buf := make([]byte, maxQuery+1)
	for {
		n, from, err := conn.ReadFromUDPAddrPort(buf)
		if err != nil {
			return err
		}
		if out := s.handle(buf[:n], from.Addr().Unmap(), time.Now()); out != nil {
			_, _ = conn.WriteToUDPAddrPort(out, from)
		}
	}
}

func (s *server) serveTCP(ln net.Listener) error {
	slots := make(chan struct{}, 64)
	for {
		conn, err := ln.Accept()
		if err != nil {
			return err
		}
		select {
		case slots <- struct{}{}:
			go func() {
				defer func() { conn.Close(); <-slots }()
				_ = conn.SetDeadline(time.Now().Add(5 * time.Second))
				s.oneTCP(conn)
			}()
		default:
			conn.Close()
		}
	}
}

func (s *server) oneTCP(conn net.Conn) {
	from, err := netip.ParseAddrPort(conn.RemoteAddr().String())
	var size uint16
	if err != nil || binary.Read(conn, binary.BigEndian, &size) != nil || size > maxQuery {
		return
	}
	msg := make([]byte, size)
	if _, err := io.ReadFull(conn, msg); err != nil {
		return
	}
	if out := s.handle(msg, from.Addr().Unmap(), time.Now()); out != nil {
		_, _ = conn.Write(append(binary.BigEndian.AppendUint16(nil, uint16(len(out))), out...))
	}
}

// limiter allows a burst per source network. The table is bounded and cleared when full.
type limiter struct {
	mu      sync.Mutex
	rate    float64
	burst   float64
	buckets map[netip.Prefix]bucket
}

type bucket struct {
	tokens float64
	last   time.Time
}

func newLimiter(rate, burst float64) *limiter {
	return &limiter{rate: rate, burst: burst, buckets: map[netip.Prefix]bucket{}}
}

func (l *limiter) allow(ip netip.Addr, now time.Time) bool {
	bits := 24
	if ip.Is6() {
		bits = 48
	}
	key, err := ip.Prefix(bits)
	if err != nil {
		return false
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	b, ok := l.buckets[key]
	if !ok {
		if len(l.buckets) >= 20000 {
			clear(l.buckets)
		}
		b = bucket{l.burst, now}
	}
	b.tokens = min(l.burst, b.tokens+now.Sub(b.last).Seconds()*l.rate)
	b.last = now
	allowed := b.tokens >= 1
	if allowed {
		b.tokens--
	}
	l.buckets[key] = b
	return allowed
}
