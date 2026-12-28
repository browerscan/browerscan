package main

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/netip"
	"strconv"
	"sync"
	"sync/atomic"
	"time"
)

type observation struct {
	Token    string `json:"token"`
	Resolver string `json:"resolver"`
}

// reporter sends each (token, resolver) pair once, in small batches. Nothing is written to disk.
type reporter struct {
	url    string
	key    []byte
	client *http.Client
	queue  chan observation

	mu   sync.Mutex
	seen map[observation]struct{}

	sent, dropped, failed atomic.Int64
}

const maxSeen, maxBatch = 20000, 50

func newReporter(url string, key []byte) *reporter {
	return &reporter{
		url: url, key: key, client: &http.Client{Timeout: 4 * time.Second},
		queue: make(chan observation, 1024), seen: map[observation]struct{}{},
	}
}

func (r *reporter) add(token string, resolver netip.Addr) {
	o := observation{token, resolver.String()}
	r.mu.Lock()
	_, dup := r.seen[o]
	if !dup {
		if len(r.seen) >= maxSeen {
			clear(r.seen)
		}
		r.seen[o] = struct{}{}
	}
	r.mu.Unlock()
	if dup {
		return
	}
	select {
	case r.queue <- o:
	default:
		r.dropped.Add(1)
	}
}

func (r *reporter) run(ctx context.Context) {
	for {
		var batch []observation
		select {
		case <-ctx.Done():
			return
		case o := <-r.queue:
			batch = append(batch, o)
		}
		// The probes of one test arrive together.
		wait := time.After(150 * time.Millisecond)
	collect:
		for len(batch) < maxBatch {
			select {
			case o := <-r.queue:
				batch = append(batch, o)
			case <-wait:
				break collect
			}
		}
		if r.send(ctx, batch) != nil && r.send(ctx, batch) != nil {
			r.failed.Add(int64(len(batch)))
			continue
		}
		r.sent.Add(int64(len(batch)))
	}
}

func signature(key []byte, at string, body []byte) string {
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte("dns-report-v1|" + at + "|"))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

type statusError int

func (e statusError) Error() string { return "report refused: " + strconv.Itoa(int(e)) }

func (r *reporter) send(ctx context.Context, batch []observation) error {
	body, err := json.Marshal(map[string]any{"observations": batch})
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, r.url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	at := strconv.FormatInt(time.Now().Unix(), 10)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "browserscan-dns-observer/1")
	req.Header.Set("X-Observer-Time", at)
	req.Header.Set("X-Observer-Signature", signature(r.key, at, body))
	res, err := r.client.Do(req)
	if err != nil {
		return err
	}
	res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return statusError(res.StatusCode)
	}
	return nil
}
