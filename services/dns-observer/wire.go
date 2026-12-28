package main

import (
	"encoding/binary"
	"errors"
	"strings"
)

const (
	typeNS, typeSOA, typeOPT   = 2, 6, 41
	rcodeOK, rcodeForm         = 0, 1
	rcodeNX, rcodeNotImp       = 3, 4
	rcodeRefused               = 5
	maxQuery                   = 1232
	negativeTTL, delegationTTL = 60, 3600
	flagQR, flagAA, flagRD     = 0x8000, 0x0400, 0x0100
	classIN                    = 1
)

type query struct {
	id       uint16
	rd, edns bool
	opcode   uint16
	name     string // lower case, no trailing dot
	question []byte // echoed unchanged, because resolvers randomise the case
	qtype    uint16
	qclass   uint16
}

var errMalformed = errors.New("malformed query")

// parseQuery accepts one uncompressed question and an optional OPT record.
func parseQuery(msg []byte) (query, error) {
	var q query
	if len(msg) < 12 || len(msg) > maxQuery {
		return q, errMalformed
	}
	flags := binary.BigEndian.Uint16(msg[2:])
	q.id, q.rd, q.opcode = binary.BigEndian.Uint16(msg), flags&flagRD != 0, flags>>11&0xf
	if flags&flagQR != 0 || binary.BigEndian.Uint16(msg[4:]) != 1 {
		return q, errMalformed
	}
	var labels []string
	at := 12
	for {
		if at >= len(msg) {
			return q, errMalformed
		}
		n := int(msg[at])
		at++
		if n == 0 {
			break
		}
		if n > 63 || at+n > len(msg) || at+n-12 > 254 {
			return q, errMalformed
		}
		labels = append(labels, string(msg[at:at+n]))
		at += n
	}
	if at+4 > len(msg) {
		return q, errMalformed
	}
	q.name = strings.ToLower(strings.Join(labels, "."))
	q.qtype, q.qclass = binary.BigEndian.Uint16(msg[at:]), binary.BigEndian.Uint16(msg[at+2:])
	q.question = msg[12 : at+4]
	// Resolvers put OPT first: root name, then type 41.
	rest := msg[at+4:]
	q.edns = binary.BigEndian.Uint16(msg[10:]) > 0 && len(rest) >= 11 && rest[0] == 0 && binary.BigEndian.Uint16(rest[1:]) == typeOPT
	return q, nil
}

func packName(name string) []byte {
	var out []byte
	for _, label := range strings.Split(name, ".") {
		out = append(append(out, byte(len(label))), label...)
	}
	return append(out, 0)
}

func record(owner string, rtype uint16, ttl uint32, data []byte) []byte {
	out := packName(owner)
	out = binary.BigEndian.AppendUint16(out, rtype)
	out = binary.BigEndian.AppendUint16(out, classIN)
	out = binary.BigEndian.AppendUint32(out, ttl)
	out = binary.BigEndian.AppendUint16(out, uint16(len(data)))
	return append(out, data...)
}

func soa(zone, ns string, ttl uint32) []byte {
	data := append(packName(ns), packName("hostmaster."+zone)...)
	for _, v := range []uint32{1, 3600, 600, 86400, negativeTTL} {
		data = binary.BigEndian.AppendUint32(data, v)
	}
	return record(zone, typeSOA, ttl, data)
}

func reply(q query, rcode uint16, authoritative bool, answer, authority []byte) []byte {
	flags := uint16(flagQR) | q.opcode<<11 | rcode
	if authoritative {
		flags |= flagAA
	}
	if q.rd {
		flags |= flagRD
	}
	count := func(b []byte) uint16 {
		if len(b) > 0 {
			return 1
		}
		return 0
	}
	var extra []byte
	if q.edns {
		extra = []byte{0, 0, typeOPT, maxQuery >> 8, maxQuery & 0xff, 0, 0, 0, 0, 0, 0}
	}
	out := binary.BigEndian.AppendUint16(nil, q.id)
	questions := uint16(0)
	if len(q.question) > 0 {
		questions = 1
	}
	for _, v := range []uint16{flags, questions, count(answer), count(authority), count(extra)} {
		out = binary.BigEndian.AppendUint16(out, v)
	}
	out = append(out, q.question...)
	out = append(out, answer...)
	out = append(out, authority...)
	return append(out, extra...)
}
