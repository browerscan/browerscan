# DNS observer

A small authoritative DNS server for the leak test. The visitor's browser looks up names that exist only
for one test. The resolver that asks this server for them is the DNS server the visitor really uses.

It answers one zone, never resolves other names, returns no address, writes no files and logs only counters.
Only names signed by the API are reported, over HTTPS and with a signed body.

| Variable | Meaning |
| --- | --- |
| `DNS_ZONE` | Delegated zone, the same value as `DNS_TEST_ZONE` in the API |
| `DNS_NS` | Public name of this server |
| `REPORT_URL` | `https://<api>/api/internal/dns-observations` |
| `KEY_FILE` | File with the shared key, at least 32 characters. The API holds it as `DNS_OBSERVER_KEY` |
| `LISTEN` | Default `:53`, UDP and TCP |

DNS records in the parent zone, not proxied:

```
<zone>  NS  <ns name>
<ns name>  A  <server address>
```

Build and test:

```bash
go test -race ./...
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags='-s -w' -o dns-observer .
```

`dns-observer.service` runs it as an unprivileged, sandboxed user. To switch the test off, delete the
`DNS_OBSERVER_KEY` secret from the API. The page then reports DNS as not measured.
