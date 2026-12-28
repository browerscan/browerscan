// Command dns-observer answers one delegated test zone and reports which resolvers asked.
// It never resolves other names, writes no files and logs only counters.
package main

import (
	"context"
	"log"
	"net"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

func env(name, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(name)); v != "" {
		return v
	}
	return fallback
}

func main() {
	log.SetFlags(0)
	zone, ns := env("DNS_ZONE", ""), env("DNS_NS", "")
	url, keyFile := env("REPORT_URL", ""), env("KEY_FILE", "")
	if zone == "" || ns == "" || !strings.HasPrefix(url, "https://") || keyFile == "" {
		log.Fatal("DNS_ZONE, DNS_NS, an https REPORT_URL and KEY_FILE are required")
	}
	raw, err := os.ReadFile(keyFile)
	key := []byte(strings.TrimSpace(string(raw)))
	if err != nil || len(key) < 32 {
		log.Fatal("KEY_FILE must contain at least 32 characters")
	}
	listen := env("LISTEN", ":53")

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	rep := newReporter(url, key)
	go rep.run(ctx)
	s := &server{zone: strings.ToLower(zone), ns: strings.ToLower(ns), key: key, limit: newLimiter(30, 120), observe: rep.add}

	addr, err := net.ResolveUDPAddr("udp", listen)
	if err != nil {
		log.Fatal(err)
	}
	udp, err := net.ListenUDP("udp", addr)
	if err != nil {
		log.Fatal(err)
	}
	tcp, err := net.Listen("tcp", listen)
	if err != nil {
		log.Fatal(err)
	}
	failed := make(chan error, 2)
	go func() { failed <- s.serveUDP(udp) }()
	go func() { failed <- s.serveTCP(tcp) }()
	log.Printf("serving %s on %s", s.zone, listen)

	tick := time.NewTicker(5 * time.Minute)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case err := <-failed:
			log.Fatal(err)
		case <-tick.C:
			log.Printf("queries=%d limited=%d refused=%d sent=%d dropped=%d failed=%d",
				s.queries.Load(), s.limited.Load(), s.refused.Load(), rep.sent.Load(), rep.dropped.Load(), rep.failed.Load())
		}
	}
}
