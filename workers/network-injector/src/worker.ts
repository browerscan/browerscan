import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { BEHAVIOR_HISTORY_PATH, BEHAVIOR_PATH } from '@browserscan/types';
import type { ScanReport, NetworkSection, LeakStatus, HardwareFingerprint, SoftwareFingerprint } from '@browserscan/types';
import { calculateScore, addBotDeduction } from './services/scoring';
import { extractCloudflareData, withEdgeFallback } from './services/ip-intel';
import { getIpIntel } from './services/ipbot';
import {
  parseUserAgent,
  buildConsistencySection,
  buildProtocolFingerprints,
  generateScanId
} from './services/fingerprint';
import { printHeaders as reportHeaders, printResponse } from '@browserscan/ui';
import {
  analyzeBehavior,
  hashIp,
  generateSessionId,
  type BehaviorSession,
  type BehaviorAnalysis,
  type RecaptchaSimulation
} from './services/simulation';
import { performLeakTest, type LeakTestResult } from './services/leak-detector';
import { compareWebRTC } from './services/webrtc-compare';
import { issueToken, PROBES, validReport, validToken, type DnsObservations } from './services/dns-session';
import { judgeDns } from './services/dns-verdict';
import { generateChatResponse } from './services/ai-chat';
import {
  validateBody,
  validateQuery,
  getValidatedBody,
  scanRateLimit,
  toolRateLimit,
  strictRateLimit,
} from './middleware';
import {
  ClientFingerprintSchema,
  DnsReportSchema,
  IpLookupSchema,
  PortScanSchema,
  LeakTestSchema,
  WebRTCCheckSchema,
  TurnstileVerifySchema,
  RecaptchaSimulationSchema,
  BehaviorSessionSchema,
  ChatRequestSchema,
  type ClientFingerprintInput,
  type IpLookupInput,
  type PortScanInput,
  type LeakTestInput,
  type WebRTCCheckInput,
  type TurnstileVerifyInput,
  type RecaptchaSimulationInput,
  type BehaviorSessionInput,
  type ChatRequestInput,
} from './schemas';

interface Env {
  DB: D1Database;
  REPORTS_BUCKET: R2Bucket;
  RATE_LIMIT_KV?: KVNamespace;
  IPINFO_CACHE_KV?: KVNamespace;
  IPINFO_TOKEN: string;
  IPBOT_API_ORIGIN?: string;
  IPBOT_API_KEY?: string;
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  OPENROUTER_API_KEY: string;
  ENVIRONMENT: string;
  /** DNS test. All three are needed; without them the tool reports that it is not available. */
  DNS_SESSIONS?: DurableObjectNamespace;
  DNS_TEST_ZONE?: string;
  DNS_OBSERVER_KEY?: string;
}

const app = new Hono<{ Bindings: Env }>();

// CORS middleware - restrict in production
app.use('*', cors({
  origin: (origin, c) => {
    // Allow any origin in development/test
    if (c.env.ENVIRONMENT !== 'production') {
      return origin || '*';
    }
    // Production: restrict to allowed domains
    const allowedOrigins = [
      'https://browserscan.org',
      'https://www.browserscan.org'
    ];
    return allowedOrigins.includes(origin || '') ? origin : allowedOrigins[0];
  },
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

// ============================================
// Health & Status Endpoints
// ============================================

app.get('/api/health', (c) => {
  return c.json({
    status: 'ok',
    data: {
      env: c.env.ENVIRONMENT ?? 'production',
      timestamp: Date.now(),
      version: '1.0.0'
    },
  });
});

// ============================================
// Scan Endpoints
// ============================================

// Apply to success and error responses, including requests rejected before the handler.
app.use('/api/scan/*', async (c, next) => {
  for (const [key, value] of Object.entries(reportHeaders)) c.header(key, value);
  await next();
});

/**
 * Start a new scan - creates initial record and returns scan_id
 */
app.post('/api/scan/start', scanRateLimit, async (c) => {
  try {
    const scanId = generateScanId();
    const timestamp = Math.floor(Date.now() / 1000);

    // Extract Cloudflare request data
    const cfData = extractCloudflareData(c.req.raw);

    // Initial placeholder - will be updated when client sends fingerprints
    await c.env.DB.prepare(`
      INSERT INTO scans (id, created_at, ip_address, country_code)
      VALUES (?1, ?2, ?3, ?4)
    `).bind(scanId, timestamp, cfData.ip, cfData.country).run();

    return c.json({
      status: 'ok',
      data: {
        scan_id: scanId,
        eta_seconds: 3,
        server_data: {
          ip: cfData.ip,
          country: cfData.country,
          colo: cfData.colo,
          tls_version: cfData.tlsVersion,
          http_protocol: cfData.httpProtocol
        }
      }
    });
  } catch {
    return c.json({ status: 'error', message: 'Failed to start scan' }, 500);
  }
});

/**
 * Collect fingerprints from client and build complete report
 */
app.post('/api/scan/collect', scanRateLimit, validateBody(ClientFingerprintSchema), async (c) => {
  try {
    const body = getValidatedBody<ClientFingerprintInput>(c);
    const { scan_id } = body;

    // Extract server-side data
    const cfData = extractCloudflareData(c.req.raw);
    if (body.save === 'link' && body.expected_ip !== cfData.ip) {
      return c.json({ status: 'error', message: 'Your network changed after this scan' }, 409);
    }
    const userAgent = c.req.header('user-agent') || '';
    const parsedUA = parseUserAgent(userAgent, body.extended?.touch_points);

    // Lookup IP intelligence
    const lookup = (ip: string) => getIpIntel(ip, c.env, c.env.IPINFO_CACHE_KV);
    const ipIntel = withEdgeFallback(await lookup(cfData.ip), cfData);

    // Build network section
    const { status, ip, region, reason } = await compareWebRTC(
      cfData.ip,
      body.webrtc_ips,
      async (address) => address === cfData.ip ? ipIntel : lookup(address),
      body.webrtc_complete
    );
    const webrtcLeak = { status, ip, region, ...(reason ? { reason } : {}) };
    const dnsLeak = detectDNSLeak(body.dns_servers);

    const network: NetworkSection = {
      risk: {
        is_proxy: ipIntel.isProxy,
        is_vpn: ipIntel.isVpn,
        is_tor: ipIntel.isTor,
        fraud_score: ipIntel.fraudScore,
        // Older cached defaults cannot establish a negative reading.
        measured: ipIntel.measured ?? {
          is_proxy: ipIntel.isProxy, is_vpn: ipIntel.isVpn, is_tor: ipIntel.isTor,
          fraud_score: ipIntel.fraudScore > 0
        },
        ...(ipIntel.riskUnknown ? { checked: false } : {})
      },
      protocols: buildProtocolFingerprints(
        cfData.tlsVersion,
        cfData.tlsCipher,
        cfData.httpProtocol
      ),
      leaks: {
        webrtc: webrtcLeak,
        dns: dnsLeak
      }
    };

    // Build fingerprint section
    const hardware: HardwareFingerprint = {
      canvas_hash: body.canvas_hash || 'unknown',
      webgl_vendor: body.webgl_vendor || 'unknown',
      webgl_renderer: body.webgl_renderer || 'unknown',
      screen: body.screen || 'unknown',
      concurrency: body.concurrency || 0,
      memory: body.memory || 0
    };

    const software: SoftwareFingerprint = {
      fonts_hash: body.fonts_hash || 'unknown',
      timezone_name: body.timezone || 'unknown',
      languages: body.languages || []
    };

    // Build consistency section
    const consistency = buildConsistencySection(
      ipIntel.timezone,
      body.timezone,
      ipIntel.countryCode,
      body.languages,
      parsedUA.os,
      body.webgl_renderer
    );

    // Calculate score
    let scoreCard = calculateScore(network, consistency);

    // Check for bot indicators
    if (body.is_webdriver || body.is_headless) {
      scoreCard = addBotDeduction(scoreCard, body.is_webdriver ? 'WebDriver detected' : 'Headless browser detected');
    }

    // Build complete report
    const report: ScanReport = {
      meta: {
        scan_id,
        timestamp: Math.floor(Date.now() / 1000),
        version: '1.0.0',
        server: {
          colo: cfData.colo,
          http_protocol: cfData.httpProtocol,
          tls_version: cfData.tlsVersion,
          ray_id: c.req.header('cf-ray') || undefined,
          ip: cfData.ip
        }
      },
      score: scoreCard,
      identity: {
        ip: cfData.ip,
        asn: ipIntel.org.trim().split(/\s+/, 1)[0] === ipIntel.asn ? ipIntel.org : `${ipIntel.asn} ${ipIntel.org}`,
        location: `${ipIntel.city}, ${ipIntel.country}`,
        browser: `${parsedUA.browser} ${parsedUA.browserVersion}`.trim(),
        os: `${parsedUA.os} ${parsedUA.osVersion}`.trim(),
        device: parsedUA.device
      },
      network,
      fingerprint: {
        hardware,
        software,
        ...(body.extended ? { extended: body.extended } : {})
      },
      consistency
    };

    if (body.save === false) {
      return c.json({ status: 'ok', data: { ...report, meta: { ...report.meta, saved: false } } });
    }
    if (body.save === 'link') {
      // A new server-chosen ID, so this can never replace or complete another report.
      report.meta.scan_id = generateScanId();
      const saved = await c.env.DB.prepare(`
        INSERT INTO scans (id, created_at, country_code, trust_score, trust_grade, browser_family, os_family,
          has_proxy, has_webrtc_leak, is_bot, report_blob)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
      `).bind(
        report.meta.scan_id, report.meta.timestamp, cfData.country, scoreCard.total, scoreCard.grade,
        parsedUA.browser, parsedUA.os, network.risk.is_proxy ? 1 : 0, webrtcLeak.status === 'LEAK' ? 1 : 0,
        body.is_webdriver || body.is_headless ? 1 : 0, JSON.stringify(report)
      ).run();
      if (!saved.success) return c.json({ status: 'error', message: 'Failed to save scan' }, 500);
      return c.json({ status: 'ok', data: report });
    }

    // Only the first completion of a recent start can write a report.
    const result = await c.env.DB.prepare(`
      UPDATE scans SET
        trust_score = ?1,
        trust_grade = ?2,
        browser_family = ?3,
        os_family = ?4,
        has_proxy = ?5,
        has_webrtc_leak = ?6,
        is_bot = ?7,
        report_blob = ?8
      WHERE id = ?9 AND report_blob IS NULL AND created_at >= ?10
    `).bind(
      scoreCard.total,
      scoreCard.grade,
      parsedUA.browser,
      parsedUA.os,
      network.risk.is_proxy ? 1 : 0,
      webrtcLeak.status === 'LEAK' ? 1 : 0,
      body.is_webdriver || body.is_headless ? 1 : 0,
      JSON.stringify(report),
      scan_id,
      Math.floor(Date.now() / 1000) - 600
    ).run();

    if (!result.success) {
      return c.json({ status: 'error', message: 'Failed to save scan' }, 500);
    }
    if (result.meta?.changes !== 1) {
      return c.json({ status: 'error', message: 'Scan is already complete, expired or unknown' }, 409);
    }

    return c.json({ status: 'ok', data: report });
  } catch {
    return c.json({ status: 'error', message: 'Failed to process scan' }, 500);
  }
});

// Keep this before /:id. A network address cannot prove ownership of a report.
app.get('/api/scan/latest', (c) => {
  return c.json({ status: 'error', message: 'Latest scan not found' }, 404);
});

/**
 * Get scan by ID
 */
app.get('/api/scan/:id', async (c) => {
  try {
    const scanId = c.req.param('id');

    const row = await c.env.DB.prepare(
      'SELECT report_blob FROM scans WHERE id = ?'
    ).bind(scanId).first<{ report_blob?: string }>();

    if (!row || !row.report_blob) {
      return c.json({ status: 'error', message: 'Scan not found' }, 404);
    }

    const report = JSON.parse(row.report_blob) as ScanReport;
    if (report.meta?.scan_id !== scanId) {
      return c.json({ status: 'error', message: 'Scan not found' }, 404);
    }
    return c.json({ status: 'ok', data: report });
  } catch {
    return c.json({ status: 'error', message: 'Failed to fetch scan' }, 500);
  }
});

/**
 * Generate PDF report
 */
app.post('/api/scan/:id/pdf', async (c) => {
  try {
    const scanId = c.req.param('id');
    const row = await c.env.DB.prepare(
      'SELECT report_blob FROM scans WHERE id = ?'
    ).bind(scanId).first<{ report_blob?: string }>();
    if (!row?.report_blob) {
      return c.json({ status: 'error', message: 'Scan not found' }, 404);
    }

    const report = JSON.parse(row.report_blob) as ScanReport;
    if (report.meta.scan_id !== scanId) {
      return c.json({ status: 'error', message: 'Scan not found' }, 404);
    }
    return printResponse(report);
  } catch {
    return c.json({ status: 'error', message: 'Failed to generate report' }, 500);
  }
});

// ============================================
// Tools Endpoints
// ============================================

/**
 * IP Lookup tool
 */
app.post('/api/tools/ip-lookup', toolRateLimit, validateBody(IpLookupSchema), async (c) => {
  try {
    const body = getValidatedBody<IpLookupInput>(c);
    const ip = body.ip || c.req.header('cf-connecting-ip');
    if (!ip) {
      return c.json({ status: 'error', message: 'No IP address given and none observed on the request' }, 400);
    }

    const intel = await getIpIntel(ip, c.env, c.env.IPINFO_CACHE_KV);

    return c.json({
      status: 'ok',
      data: {
        ip: intel.ip,
        asn: intel.asn,
        org: intel.org,
        country: intel.country,
        country_code: intel.countryCode,
        region: intel.region,
        city: intel.city,
        timezone: intel.timezone || 'Unknown',
        is_proxy: intel.isProxy,
        is_vpn: intel.isVpn,
        is_tor: intel.isTor,
        is_hosting: intel.isHosting,
        fraud_score: intel.fraudScore,
        ...(intel.riskUnknown ? { risk_checked: false } : {}),
        coordinates: intel.lat && intel.lon ? { lat: intel.lat, lon: intel.lon } : null
      }
    });
  } catch (error) {
    console.error('ip-lookup error:', error);
    return c.json({ status: 'error', message: 'IP lookup failed' }, 500);
  }
});

/**
 * Network exposure assessment.
 *
 * Cloudflare Workers cannot perform arbitrary TCP probes. This endpoint keeps
 * the legacy URL but returns only evidence IP intelligence can actually prove.
 */
app.post('/api/tools/port-scan', toolRateLimit, validateBody(PortScanSchema), async (c) => {
  try {
    const body = getValidatedBody<PortScanInput>(c);
    const ip = body.ip || c.req.header('cf-connecting-ip') || '';
    const ports = body.ports || [22, 80, 443, 3389, 8080];
    const intel = await getIpIntel(ip, c.env, c.env.IPINFO_CACHE_KV);
    const results = ports.map(port => ({
      port,
      status: 'not_tested' as const,
      service: getServiceName(port)
    }));

    return c.json({
      status: 'ok',
      data: {
        target_ip: intel.ip,
        capability: 'network_exposure_assessment',
        tcp_scan_performed: false,
        ports: results,
        assessment: {
          asn: intel.asn,
          organization: intel.org,
          country: intel.country,
          is_hosting: intel.isHosting,
          is_proxy: intel.isProxy,
          is_vpn: intel.isVpn,
          is_tor: intel.isTor,
          risk_score: intel.fraudScore
        },
        note: 'No TCP connection was attempted. Results describe public network identity and reputation only.'
      }
    });
  } catch (error) {
    console.error('port-scan error:', error);
    return c.json({ status: 'error', message: 'Port scan failed' }, 500);
  }
});

/**
 * Turnstile verification
 */
app.post('/api/tools/turnstile-verify', strictRateLimit, validateBody(TurnstileVerifySchema), async (c) => {
  try {
    const body = getValidatedBody<TurnstileVerifyInput>(c);
    const { token } = body;

    const ip = c.req.header('cf-connecting-ip') || '';

    const formData = new FormData();
    formData.append('secret', c.env.TURNSTILE_SECRET_KEY);
    formData.append('response', token);
    formData.append('remoteip', ip);

    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData
    });

    const outcome = await result.json<{
      success: boolean;
      challenge_ts?: string;
      hostname?: string;
      'error-codes'?: string[];
    }>();

    return c.json({
      status: 'ok',
      data: {
        success: outcome.success,
        challenge_timestamp: outcome.challenge_ts,
        hostname: outcome.hostname,
        errors: outcome['error-codes']
      }
    });
  } catch (error) {
    console.error('turnstile-verify error:', error);
    return c.json({ status: 'error', message: 'Verification failed' }, 500);
  }
});

// ============================================
// Simulation Endpoints
// ============================================

/**
 * Save reCAPTCHA simulation score
 */
app.post('/api/simulation/recaptcha', toolRateLimit, validateBody(RecaptchaSimulationSchema), async (c) => {
  try {
    const body = getValidatedBody<RecaptchaSimulationInput>(c);
    const { score, action } = body;

    const ip = c.req.header('cf-connecting-ip') || 'unknown';
    const ipHash = hashIp(ip, 'recaptcha-salt');
    const timestamp = Math.floor(Date.now() / 1000);
    const id = generateSessionId();

    // Store in D1 (create table if needed via migration)
    try {
      await c.env.DB.prepare(`
        INSERT INTO recaptcha_simulations (id, score, timestamp, ip_hash, action)
        VALUES (?1, ?2, ?3, ?4, ?5)
      `).bind(id, score, timestamp, ipHash, action).run();
    } catch (dbError) {
      // Table might not exist yet, continue anyway
      console.warn('recaptcha simulation DB error (table may not exist):', dbError);
    }

    // Determine verdict based on score
    let verdict: string;
    let riskLevel: string;
    if (score >= 0.7) {
      verdict = 'Likely human';
      riskLevel = 'low';
    } else if (score >= 0.3) {
      verdict = 'Suspicious activity';
      riskLevel = 'medium';
    } else {
      verdict = 'Likely bot';
      riskLevel = 'high';
    }

    return c.json({
      status: 'ok',
      data: {
        id,
        score,
        timestamp,
        action,
        verdict,
        risk_level: riskLevel,
        interpretation: {
          '0.0-0.3': 'Very likely a bot - block or challenge',
          '0.3-0.7': 'Suspicious - additional verification recommended',
          '0.7-1.0': 'Likely legitimate user - allow'
        }
      }
    });
  } catch (error) {
    console.error('simulation/recaptcha error:', error);
    return c.json({ status: 'error', message: 'Simulation failed' }, 500);
  }
});

/**
 * Analyze behavioral telemetry data
 */
app.post(BEHAVIOR_PATH, toolRateLimit, validateBody(BehaviorSessionSchema), async (c) => {
  try {
    const body = getValidatedBody<BehaviorSessionInput>(c);

    if (body.events.length < 5) {
      return c.json({
        status: 'ok',
        data: {
          session_id: body.session_id || generateSessionId(),
          timestamp: Math.floor(Date.now() / 1000),
          verdict: 'UNKNOWN',
          human_probability: 50,
          bot_probability: 50,
          message: 'Insufficient data for analysis (minimum 5 events required)',
          scores: []
        }
      });
    }

    // Ensure session has required fields
    const session: BehaviorSession = {
      session_id: body.session_id || generateSessionId(),
      events: body.events,
      start_time: body.start_time || body.events[0]?.timestamp || Date.now(),
      end_time: body.end_time || body.events[body.events.length - 1]?.timestamp || Date.now()
    };

    // Analyze the behavior
    const analysis: BehaviorAnalysis = analyzeBehavior(session);

    // Store in D1 (optional, for analytics)
    try {
      const ip = c.req.header('cf-connecting-ip') || 'unknown';
      const ipHash = hashIp(ip, 'behavior-salt');

      await c.env.DB.prepare(`
        INSERT INTO behavior_sessions (
          id, timestamp, ip_hash, verdict, human_probability, bot_probability,
          mouse_entropy, click_entropy, keyboard_entropy, event_count
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
      `).bind(
        analysis.session_id,
        analysis.timestamp,
        ipHash,
        analysis.verdict,
        analysis.human_probability,
        analysis.bot_probability,
        analysis.mouse_entropy,
        analysis.click_entropy,
        analysis.keyboard_entropy,
        session.events.length
      ).run();
    } catch (dbError) {
      // Table might not exist yet, continue anyway
      console.warn('behavior session DB error (table may not exist):', dbError);
    }

    return c.json({ status: 'ok', data: analysis });
  } catch (error) {
    console.error('simulation/behavior error:', error);
    return c.json({ status: 'error', message: 'Analysis failed' }, 500);
  }
});

// A shared IP hash cannot establish session ownership. Keep the public shape without a lookup.
app.get(BEHAVIOR_HISTORY_PATH, () =>
  Response.json({ status: 'ok', data: [] }, { headers: reportHeaders })
);

// ============================================
// Leak Test Endpoints
// ============================================

/**
 * Comprehensive leak test (WebRTC, DNS, IPv6)
 */
app.post('/api/tools/leak-test', toolRateLimit, validateBody(LeakTestSchema), async (c) => {
  try {
    const body = getValidatedBody<LeakTestInput>(c);
    const publicIp = body.ip || c.req.header('cf-connecting-ip') || '127.0.0.1';
    const lookup = (ip: string) => getIpIntel(ip, c.env, c.env.IPINFO_CACHE_KV);

    const result: LeakTestResult = await performLeakTest(
      publicIp,
      body.webrtc_ips || [],
      body.dns_servers || [],
      body.ipv6_address ?? null,
      lookup,
      body.webrtc_complete
    );

    return c.json({ status: 'ok', data: result });
  } catch (error) {
    console.error('leak-test error:', error);
    return c.json({ status: 'error', message: 'Leak test failed' }, 500);
  }
});

/**
 * DNS test. The page asks for names that nobody has looked up before. Whoever then asks the delegated
 * zone for them is the visitor's resolver. Work per test: one session, at most nine cached IP lookups.
 */
function dnsTest(env: Env) {
  const { DNS_SESSIONS: sessions, DNS_TEST_ZONE: zone, DNS_OBSERVER_KEY: key } = env;
  if (!sessions || !zone || !key) return;
  const call = async (token: string, action: 'open' | 'observe' | 'read', body?: unknown) => {
    const response = await sessions.get(sessions.idFromName(token)).fetch('https://dns-session/' + action, {
      method: 'POST', body: JSON.stringify(body ?? null)
    });
    return await response.json() as DnsObservations | null;
  };
  return { zone, key, call };
}

app.post('/api/tools/dns-test', toolRateLimit, async (c) => {
  const test = dnsTest(c.env);
  c.header('Cache-Control', 'no-store');
  if (!test) return c.json({ status: 'error', message: 'The DNS test is not available' }, 503);
  const token = await issueToken(test.key);
  await test.call(token, 'open');
  return c.json({ status: 'ok', data: { token, hosts: Array.from({ length: PROBES }, (_, n) => `${token}${n}.${test.zone}`) } });
});

app.get('/api/tools/dns-test/:token', async (c) => {
  const test = dnsTest(c.env);
  c.header('Cache-Control', 'no-store');
  const token = c.req.param('token');
  if (!test || !await validToken(test.key, token)) return c.json({ status: 'error', message: 'Unknown DNS test' }, 404);
  const seen = await test.call(token, 'read');
  if (!seen) return c.json({ status: 'error', message: 'Unknown DNS test' }, 404);
  const lookup = (ip: string) => getIpIntel(ip, c.env, c.env.IPINFO_CACHE_KV);
  if (seen.resolvers.length === 0) return c.json({ status: 'ok', data: { status: 'unknown', resolvers: [], more: 0 } });
  const cfData = extractCloudflareData(c.req.raw);
  const [connection, ...resolvers] = await Promise.all([cfData.ip, ...seen.resolvers].map(lookup));
  return c.json({ status: 'ok', data: judgeDns(withEdgeFallback(connection, cfData), resolvers, seen.more) });
});

/** Signed reports from the DNS observer only. */
app.post('/api/internal/dns-observations', async (c) => {
  const test = dnsTest(c.env);
  const body = await c.req.text();
  if (!test || body.length > 8192 ||
      !await validReport(test.key, c.req.header('x-observer-time') ?? '', body, c.req.header('x-observer-signature') ?? '')) {
    return c.json({ status: 'error', message: 'Not found' }, 404);
  }
  let input: unknown;
  try { input = JSON.parse(body); } catch { input = null; }
  const report = DnsReportSchema.safeParse(input);
  if (!report.success) return c.json({ status: 'error', message: 'Invalid report' }, 400);
  const byToken = new Map<string, string[]>();
  for (const { token, resolver } of report.data.observations) byToken.set(token, [...byToken.get(token) ?? [], resolver]);
  await Promise.all([...byToken].map(([token, ips]) => test.call(token, 'observe', ips)));
  return c.json({ status: 'ok' });
});

/**
 * Quick WebRTC-only leak check
 */
app.post('/api/tools/webrtc-check', toolRateLimit, validateBody(WebRTCCheckSchema), async (c) => {
  try {
    const body = getValidatedBody<WebRTCCheckInput>(c);
    const publicIp = c.req.header('cf-connecting-ip') || '127.0.0.1';

    const { status, ip, region, reason } = await compareWebRTC(
      publicIp,
      body.webrtc_ips,
      (address) => getIpIntel(address, c.env, c.env.IPINFO_CACHE_KV)
    );

    return c.json({
      status: 'ok',
      data: {
        public_ip: publicIp,
        status,
        ip,
        region,
        ...(reason ? { reason } : {}),
        is_leaked: status === 'LEAK'
      }
    });
  } catch (error) {
    console.error('webrtc-check error:', error);
    return c.json({ status: 'error', message: 'WebRTC check failed' }, 500);
  }
});

// ============================================
// Helper Functions
// ============================================

function detectDNSLeak(
  dnsServers: string[]
): { status: LeakStatus; servers: string[] } {
  if (!dnsServers || dnsServers.length === 0) {
    return { status: 'UNKNOWN', servers: [] };
  }

  // A resolver address alone cannot prove transport encryption or a leak.
  // Real leak detection requires a unique query observed at authoritative DNS.
  return { status: 'UNKNOWN', servers: Array.from(new Set(dnsServers)) };
}

function getServiceName(port: number): string {
  const services: Record<number, string> = {
    21: 'FTP',
    22: 'SSH',
    23: 'Telnet',
    25: 'SMTP',
    53: 'DNS',
    80: 'HTTP',
    110: 'POP3',
    143: 'IMAP',
    443: 'HTTPS',
    445: 'SMB',
    3306: 'MySQL',
    3389: 'RDP',
    5432: 'PostgreSQL',
    5900: 'VNC',
    6379: 'Redis',
    8080: 'HTTP-ALT',
    8443: 'HTTPS-ALT'
  };
  return services[port] || 'Unknown';
}

// ============================================
// AI Chat Endpoint
// ============================================

/**
 * AI-powered chat for fingerprint analysis
 */
app.post('/api/ai/chat', strictRateLimit, validateBody(ChatRequestSchema), async (c) => {
  try {
    const body = getValidatedBody<ChatRequestInput>(c);

    // Check if API key is configured
    if (!c.env.OPENROUTER_API_KEY) {
      return c.json({
        status: 'error',
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'AI chat service is not configured'
        }
      }, 503);
    }

    const result = await generateChatResponse(body, c.env.OPENROUTER_API_KEY);

    return c.json({
      status: 'ok',
      data: {
        response: result.response,
        tokens: result.tokens
      }
    });
  } catch (error) {
    // Provide user-friendly error messages
    const errorMessage = error instanceof Error
      ? (error.message.includes('OpenRouter')
          ? 'AI service temporarily unavailable. Please try again.'
          : 'Failed to process chat message.')
      : 'An unexpected error occurred.';

    return c.json({
      status: 'error',
      error: {
        code: 'INTERNAL_ERROR',
        message: errorMessage
      }
    }, 500);
  }
});

export { DnsSession } from './services/dns-session';
export default app;
