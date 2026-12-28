import { ScanReport } from '@browserscan/types';

export const sampleReport: ScanReport = {
  meta: {
    scan_id: 'demo-scan-id',
    timestamp: 1710000000,
    version: '1.0.0',
    server: {
      colo: 'LAX',
      http_protocol: 'HTTP/3',
      tls_version: 'TLS 1.3'
    }
  },
  score: {
    total: 50,
    grade: 'D',
    verdict: 'Elevated Risk',
    deductions: [
      { code: 'WEBRTC_LEAK', score: -25, desc: 'WebRTC shows an address on another network (182.150.247.57)' },
      { code: 'TZ_MISMATCH', score: -15, desc: 'Time zone mismatch: IP (America/Los_Angeles), browser (Asia/Shanghai)' },
      { code: 'VPN_DETECTED', score: -10, desc: 'VPN connection detected' }
    ]
  },
  identity: {
    ip: '64.32.13.210',
    asn: 'AS40065 Sharktech',
    location: 'Los Angeles, US',
    browser: 'Chrome 142',
    os: 'macOS',
    device: 'Desktop'
  },
  network: {
    risk: {
      is_proxy: false,
      is_vpn: true,
      is_tor: false,
      fraud_score: 45
    },
    protocols: {
      tls_profile: 'TLS 1.3 · AEAD-AES128-GCM-SHA256 · h3',
      tls_cipher: 'AEAD-AES128-GCM-SHA256',
      tls_profile_method: 'cloudflare-edge-metadata',
      tls_version: 'TLS 1.3',
      http_version: 'h3',
      tcp_os_guess: 'Not measured'
    },
    leaks: {
      webrtc: { status: 'LEAK', ip: '182.150.247.57', region: 'China', reason: 'WebRTC used an address on another network or in another country.' },
      dns: { status: 'UNKNOWN', servers: [] }
    }
  },
  fingerprint: {
    hardware: {
      canvas_hash: 'a1b2c3d4',
      webgl_vendor: 'Google Inc. (Apple)',
      webgl_renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4)',
      screen: '3840x2160',
      concurrency: 10,
      memory: 8
    },
    software: {
      fonts_hash: 'f9e8d7c6',
      timezone_name: 'Asia/Shanghai',
      languages: ['en-US', 'zh-CN']
    }
  },
  consistency: {
    os_check: {
      status: 'PASS',
      evidence: 'No conflict between macOS and ANGLE (Apple, ANGLE Metal Renderer: Apple M4)'
    },
    timezone_check: {
      status: 'FAIL',
      evidence: 'Time zone mismatch: IP (America/Los_Angeles), browser (Asia/Shanghai)'
    },
    language_check: {
      status: 'PASS',
      evidence: 'Language (en) matches IP country (US)'
    }
  }
};
