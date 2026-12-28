package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base32"
	"strings"
	"time"
)

// A test name is <10 random><4 issue minute><10 MAC><1 index>, in lower-case base32.
// The Worker issues it with the same key, so this service can drop unknown names without any lookup.
const (
	alphabet   = "abcdefghijklmnopqrstuvwxyz" + "234567"
	tokenLen   = 24
	maxAgeMins = 10
	probes     = 6
)

var encoding = base32.NewEncoding(alphabet).WithPadding(base32.NoPadding)

func tokenMAC(key []byte, body string) string {
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte("dns-test-v1|" + body))
	return encoding.EncodeToString(mac.Sum(nil))[:10]
}

func validLabel(key []byte, label string, now time.Time) (token string, ok bool) {
	if len(label) != tokenLen+1 || strings.Trim(label[:tokenLen], alphabet) != "" {
		return "", false
	}
	if index := label[tokenLen]; index < '0' || index >= '0'+probes {
		return "", false
	}
	token = label[:tokenLen]
	if !hmac.Equal([]byte(tokenMAC(key, token[:14])), []byte(token[14:])) {
		return "", false
	}
	issued := int64(0)
	for _, c := range token[10:14] {
		issued = issued<<5 | int64(strings.IndexRune(alphabet, c))
	}
	age := (now.Unix()/60 - issued) & (1<<20 - 1)
	return token, age <= maxAgeMins || age == 1<<20-1 // one minute of clock skew
}
