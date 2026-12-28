package main

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"
)

var testKey = []byte(strings.Repeat("0123456789abcdef", 2))

const testZone, testNS = "t.example.org", "ns.example.org"

// The Worker test checks the same vector, so both sides stay compatible.
const vectorMAC = "pprxm4g6js"

func issue(at time.Time) string {
	minute, stamp := at.Unix()/60&(1<<20-1), ""
	for shift := 15; shift >= 0; shift -= 5 {
		stamp += string(alphabet[minute>>shift&31])
	}
	body := "abcdefghij" + stamp
	return body + tokenMAC(testKey, body)
}

func ask(name string, qtype uint16, edns bool) []byte {
	out := []byte{0xab, 0xcd, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0}
	out = append(out, packName(name)...)
	out = binary.BigEndian.AppendUint16(out, qtype)
	out = binary.BigEndian.AppendUint16(out, classIN)
	if edns {
		out[11] = 1
		out = append(out, 0, 0, typeOPT, 4, 208, 0, 0, 0, 0, 0, 0)
	}
	return out
}

func newTestServer() (*server, *[]string) {
	var seen []string
	s := &server{zone: testZone, ns: testNS, key: testKey, limit: newLimiter(1000, 1000)}
	s.observe = func(token string, ip netip.Addr) { seen = append(seen, token+" "+ip.String()) }
	return s, &seen
}

func rcode(msg []byte) uint16 { return binary.BigEndian.Uint16(msg[2:]) & 15 }

func TestTokenVector(t *testing.T) {
	if got := tokenMAC(testKey, "abcdefghijabcd"); got != vectorMAC {
		t.Fatalf("MAC changed: %s", got)
	}
}

func TestReportVector(t *testing.T) {
	want := "ce59728657e349440b0e0e9a977a" +
		"c2b44ad189a5513c744d54ff7242" +
		"152d373c"
	if got := signature(testKey, "1700000000", []byte("{}")); got != want {
		t.Fatalf("signature changed: %s", got)
	}
}

func TestOnlyIssuedNamesAreObserved(t *testing.T) {
	now := time.Now()
	s, seen := newTestServer()
	ip := netip.MustParseAddr("192.0.2.9")
	token := issue(now)
	out := s.handle(ask(strings.ToUpper(token)+"3."+testZone, 1, true), ip, now)
	if rcode(out) != rcodeOK || binary.BigEndian.Uint16(out[6:]) != 0 || binary.BigEndian.Uint16(out[8:]) != 1 {
		t.Fatalf("want an empty authoritative answer, got % x", out[:12])
	}
	if len(*seen) != 1 || (*seen)[0] != token+" 192.0.2.9" {
		t.Fatalf("observed %v", *seen)
	}
	stale, forged := issue(now.Add(-12*time.Minute)), token[:14]+"aaaaaaaaaa"
	for _, name := range []string{token + "6", token, stale + "0", forged + "0", "www", "a." + token + "0"} {
		if out := s.handle(ask(name+"."+testZone, 1, false), ip, now); rcode(out) != rcodeNX {
			t.Errorf("%s: rcode %d", name, rcode(out))
		}
	}
	if len(*seen) != 1 {
		t.Fatalf("an unissued name was observed: %v", *seen)
	}
}

func TestNeverResolvesOrAmplifies(t *testing.T) {
	now := time.Now()
	s, _ := newTestServer()
	ip := netip.MustParseAddr("192.0.2.9")
	for _, name := range []string{"example.com", "org", "xt.example.org", testZone + ".evil.net"} {
		if out := s.handle(ask(name, 255, true), ip, now); rcode(out) != rcodeRefused || len(out) > len(ask(name, 255, true)) {
			t.Errorf("%s: rcode %d size %d", name, rcode(out), len(out))
		}
	}
	for _, qtype := range []uint16{1, 28, 65, 255, typeNS, typeSOA} {
		for _, name := range []string{testZone, issue(now) + "0." + testZone} {
			in := ask(name, qtype, true)
			if out := s.handle(in, ip, now); len(out) > 4*len(in) {
				t.Errorf("type %d: %d bytes for %d", qtype, len(out), len(in))
			}
		}
	}
	answer := ask(testZone, 1, false)
	answer[2] |= 0x80
	if s.handle(answer, ip, now) != nil || s.handle([]byte{1, 2, 3}, ip, now) != nil {
		t.Error("answered an answer or a fragment")
	}
}

func TestLimiterIsPerNetwork(t *testing.T) {
	l, now := newLimiter(1, 3), time.Now()
	a, b := netip.MustParseAddr("192.0.2.1"), netip.MustParseAddr("198.51.100.1")
	for i := 0; i < 3; i++ {
		l.allow(a, now)
	}
	if l.allow(netip.MustParseAddr("192.0.2.200"), now) || !l.allow(b, now) || !l.allow(a, now.Add(2*time.Second)) {
		t.Error("limit is not applied per source network")
	}
}

// A real resolver library over real sockets, for UDP and TCP.
func TestStandardResolver(t *testing.T) {
	s, _ := newTestServer()
	seen := make(chan string, 16)
	s.observe = func(token string, _ netip.Addr) { seen <- token }
	udp, err := net.ListenUDP("udp", &net.UDPAddr{IP: net.IPv4(127, 0, 0, 1)})
	if err != nil {
		t.Fatal(err)
	}
	defer udp.Close()
	tcp, err := net.Listen("tcp", udp.LocalAddr().String())
	if err != nil {
		t.Skip(err)
	}
	defer tcp.Close()
	go s.serveUDP(udp)
	go s.serveTCP(tcp)
	token := issue(time.Now())
	for i, network := range []string{"udp", "tcp"} {
		r := &net.Resolver{PreferGo: true, Dial: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, network, udp.LocalAddr().String())
		}}
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		_, err := r.LookupHost(ctx, token+string(rune('0'+i))+"."+testZone+".")
		if dnsErr, ok := err.(*net.DNSError); !ok || !dnsErr.IsNotFound {
			t.Errorf("%s: want no address, got %v", network, err)
		}
		if ns, err := r.LookupNS(ctx, testZone+"."); err != nil || len(ns) != 1 || ns[0].Host != testNS+"." {
			t.Errorf("%s: NS %v %v", network, ns, err)
		}
		cancel()
		select {
		case got := <-seen:
			if got != token {
				t.Errorf("observed %s", got)
			}
		case <-time.After(time.Second):
			t.Errorf("%s: nothing observed", network)
		}
	}
}

func TestReporterSendsOnce(t *testing.T) {
	got := make(chan []observation, 4)
	hub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		if r.Header.Get("X-Observer-Signature") != signature(testKey, r.Header.Get("X-Observer-Time"), body) {
			t.Error("bad signature")
		}
		var in struct{ Observations []observation }
		_ = json.Unmarshal(body, &in)
		got <- in.Observations
	}))
	defer hub.Close()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	r := newReporter(hub.URL, testKey)
	go r.run(ctx)
	for i := 0; i < 5; i++ {
		r.add("token", netip.MustParseAddr("192.0.2.9"))
	}
	r.add("token", netip.MustParseAddr("2001:db8::9"))
	select {
	case batch := <-got:
		if len(batch) != 2 {
			t.Errorf("sent %v", batch)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("nothing sent")
	}
}

func FuzzHandle(f *testing.F) {
	f.Add(ask(testZone, 1, true))
	f.Add(ask("a."+testZone, 255, false)[:20])
	s, _ := newTestServer()
	s.limit = newLimiter(1e12, 1e12)
	ip := netip.MustParseAddr("192.0.2.9")
	f.Fuzz(func(t *testing.T, msg []byte) {
		if out := s.handle(msg, ip, time.Now()); len(out) > len(msg)+160 {
			t.Fatalf("%d bytes for %d", len(out), len(msg))
		}
	})
}
