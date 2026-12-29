export type ScanMeta = {
  scan_id: string;
  timestamp: number;
  version: string;
  /** False for a result that exists only in the visitor's tab. Stored reports omit it. */
  saved?: false;
  server?: {
    colo?: string;
    http_protocol?: string;
    tls_version?: string;
    ray_id?: string;
    ip?: string;
  };
};

export type ScoreDeduction = {
  code: string;
  score: number;
  desc: string;
};

export type ScoreCard = {
  total: number;
  grade: string;
  verdict: string;
  deductions: ScoreDeduction[];
};

export type ScanIdentity = {
  ip: string;
  asn: string;
  location: string;
  browser: string;
  os: string;
  device: string;
};

export type NetworkRisk = {
  is_proxy: boolean;
  is_vpn: boolean;
  is_tor: boolean;
  fraud_score: number;
  /** False when no provider answered, so the flags above are not evidence. Older reports omit it. */
  checked?: boolean;
  /** Per-field coverage, absent in older saved reports. */
  measured?: Record<'is_proxy' | 'is_vpn' | 'is_tor' | 'fraud_score', boolean>;
};

export function hasRiskReading(risk: NetworkRisk, key: keyof NonNullable<NetworkRisk['measured']>): boolean {
  return risk.checked !== false && (risk.measured?.[key] ?? true);
}

export type ProtocolFingerprints = {
  /** Edge-observed TLS metadata. This is not a JA3/JA4 ClientHello fingerprint. */
  tls_profile?: string;
  tls_cipher?: string;
  tls_profile_method?: 'cloudflare-edge-metadata';
  /** @deprecated Legacy reports may still contain the old pseudo-JA3 field. */
  tls_ja3?: string;
  tls_version: string;
  http_version: string;
  tcp_os_guess: string;
};

export type LeakStatus = 'SAFE' | 'LEAK' | 'WARN' | 'UNKNOWN';

export type LeakTelemetry = {
  webrtc: { status: LeakStatus; ip: string; region: string; reason?: string };
  dns: { status: LeakStatus; servers: string[] };
};

export type DnsResolver = {
  ip: string;
  operator?: string;
  country?: string;
  relation: 'same-network' | 'public-service' | 'other-network' | 'unknown';
};

/** Result of the DNS test tool. It is not part of a stored report and does not affect the score. */
export type DnsTestResult = {
  status: 'unknown' | 'same-network' | 'public-service' | 'review' | 'likely-leak';
  resolvers: DnsResolver[];
  /** Further resolver addresses that were seen but not looked up. */
  more: number;
};

export type NetworkSection = {
  risk: NetworkRisk;
  protocols: ProtocolFingerprints;
  leaks: LeakTelemetry;
};

export type HardwareFingerprint = {
  canvas_hash: string;
  webgl_vendor: string;
  webgl_renderer: string;
  screen: string;
  concurrency: number;
  memory: number;
};

export type SoftwareFingerprint = {
  fonts_hash: string;
  timezone_name: string;
  languages: string[];
};

/**
 * Extended, permissionless signals collected client-side. All fields are
 * optional and additive — older stored reports may omit them (see
 * docs/ENDGAME.md, report-shape contract).
 */
export type ExtendedFingerprint = {
  /** Hash of a battery of Math.* results; differs across JS engines/platforms. */
  math_hash?: string;
  platform?: string;
  vendor?: string;
  touch_points?: number;
  color_depth?: number;
  pixel_ratio?: number;
  timezone_offset?: number;
  media_devices?: {
    audioinput: number;
    audiooutput: number;
    videoinput: number;
  };
};

export type FingerprintSection = {
  hardware: HardwareFingerprint;
  software: SoftwareFingerprint;
  extended?: ExtendedFingerprint;
};

export type ConsistencyCheck = {
  status: 'PASS' | 'FAIL' | 'WARN' | string;
  evidence: string;
};

export type ConsistencySection = {
  os_check: ConsistencyCheck;
  timezone_check: ConsistencyCheck;
  language_check: ConsistencyCheck;
};

export type ScanReport = {
  meta: ScanMeta;
  score: ScoreCard;
  identity: ScanIdentity;
  network: NetworkSection;
  fingerprint: FingerprintSection;
  consistency: ConsistencySection;
};

export type ApiResponse<T> = {
  status: 'ok';
  data: T;
};

/**
 * Error codes for API responses
 */
export type ApiErrorCode =
  | 'RATE_LIMITED'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'INTERNAL_ERROR'
  | 'UNAUTHORIZED'
  | 'SERVICE_UNAVAILABLE';

/**
 * Standardized error response type
 */
export type ApiError = {
  status: 'error';
  error: {
    code: ApiErrorCode;
    message: string;
    details?: Record<string, unknown>;
  };
};

/** The dashboard and Worker share these public behavior endpoints. */
export const BEHAVIOR_PATH = '/api/simulation/behavior';
export const BEHAVIOR_HISTORY_PATH = BEHAVIOR_PATH + '/history';

// ============================================
// AI Chat Types
// ============================================

/**
 * Role of a chat message
 */
export type ChatMessageRole = 'user' | 'assistant' | 'system';

/**
 * Individual chat message
 */
export type ChatMessage = {
  role: ChatMessageRole;
  content: string;
  timestamp: number;
};

/**
 * Request payload for AI chat endpoint
 */
export type ChatRequest = {
  /** User's message */
  message: string;
  /** Conversation history (last N messages) */
  history: ChatMessage[];
};

/**
 * Response from AI chat endpoint
 */
export type ChatResponse = {
  status: 'ok' | 'error';
  data?: {
    /** AI's response */
    response: string;
    /** Tokens used (for monitoring) */
    tokens?: number;
  };
  error?: {
    code: ApiErrorCode;
    message: string;
  };
};

/** Stop direct pastes of report links, identifiers, addresses and exported fields. */
export function containsReportData(text: string): boolean {
  // Decode URL escapes without letting a stray percent sign hide the rest of a link.
  const decoded = text.replace(/%([a-f\d]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return /[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}/i.test(decoded)
    || /\/(?:api\/scan\/|report(?:[/?#]|$)|tools\/pdf-gen[?#])/i.test(decoded)
    || /\b(?:scan_id|report_blob|canvas_hash|fonts_hash|audio_hash|webrtc_ips|webgl_renderer|user_agent)["']?\s*[:=]/i.test(decoded)
    || /\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(decoded)
    || /(?:[a-f\d]{0,4}:){3,}[a-f\d:]+|\b[a-f\d]{1,4}::[a-f\d]*\b|::[a-f\d]{1,4}\b/i.test(decoded);
}

// ============================================
// Scoring rules (single source of truth)
// ============================================

export type ScoringRule = {
  code: string;
  label: string;
  /** Points added to the score (negative). */
  score: number;
  category: 'Network' | 'Leak' | 'Consistency' | 'Automation';
  /** Plain-language trigger, matching the worker's check. */
  condition: string;
  /** False when BrowserScan never measures the input today, so the rule cannot fire. */
  measured: boolean;
};

/**
 * Every deduction the worker can apply. `scoring.ts`, the home page and the
 * methodology page all read this table; change a value here, not in copy.
 */
export const SCORING_RULES = {
  IP_RISK: {
    code: 'IP_RISK',
    label: 'IP risk',
    score: -20,
    category: 'Network',
    condition: 'IP intelligence reports a proxy, a Tor exit, or a fraud score above 75',
    measured: true
  },
  VPN_DETECTED: {
    code: 'VPN_DETECTED',
    label: 'VPN',
    score: -10,
    category: 'Network',
    condition: 'IP intelligence reports a VPN (only when IP risk did not apply)',
    measured: true
  },
  WEBRTC_LEAK: {
    code: 'WEBRTC_LEAK',
    label: 'WebRTC leak',
    score: -25,
    category: 'Leak',
    condition: 'WebRTC exposes a public IP on a different network or in a different country from the connection IP',
    measured: true
  },
  DNS_LEAK: {
    code: 'DNS_LEAK',
    label: 'DNS leak',
    score: -10,
    category: 'Leak',
    condition: 'A DNS leak is confirmed. Not measured: DNS is always reported as not determined',
    measured: false
  },
  TZ_MISMATCH: {
    code: 'TZ_MISMATCH',
    label: 'Timezone mismatch',
    score: -15,
    category: 'Consistency',
    condition: 'The browser and IP time zones are more than one hour apart',
    measured: true
  },
  OS_MISMATCH: {
    code: 'OS_MISMATCH',
    label: 'OS mismatch',
    score: -15,
    category: 'Consistency',
    condition: 'The WebGL GPU contradicts the OS in the User-Agent (for example an Apple GPU on Windows)',
    measured: true
  },
  LANG_MISMATCH: {
    code: 'LANG_MISMATCH',
    label: 'Language mismatch',
    score: -5,
    category: 'Consistency',
    condition: 'No browser language is common in the IP country',
    measured: true
  },
  LANG_WARN: {
    code: 'LANG_WARN',
    label: 'Language warning',
    score: -2,
    category: 'Consistency',
    condition: 'Only a secondary browser language fits the IP country, or English is the main language where it is not listed',
    measured: true
  },
  OPEN_PORTS: {
    code: 'OPEN_PORTS',
    label: 'Open ports',
    score: -10,
    category: 'Network',
    condition: 'SSH, RDP or VNC is reachable. Not measured: Workers cannot probe ports',
    measured: false
  },
  BOT_DETECTED: {
    code: 'BOT_DETECTED',
    label: 'Automation signals',
    score: -30,
    category: 'Automation',
    condition: 'navigator.webdriver is set or headless-browser markers are present',
    measured: true
  }
} as const satisfies Record<string, ScoringRule>;

export type ScoringRuleCode = keyof typeof SCORING_RULES;

export type GradeBand = { grade: string; min: number; verdict: string };

/** Ordered high to low; the first band whose `min` the score reaches applies. */
export const GRADE_BANDS: readonly GradeBand[] = [
  { grade: 'A+', min: 95, verdict: 'Low Risk' },
  { grade: 'A', min: 90, verdict: 'Low Risk' },
  { grade: 'A-', min: 85, verdict: 'Low Risk' },
  { grade: 'B+', min: 80, verdict: 'Moderate Risk' },
  { grade: 'B', min: 75, verdict: 'Moderate Risk' },
  { grade: 'B-', min: 70, verdict: 'Moderate Risk' },
  { grade: 'C+', min: 65, verdict: 'Elevated Risk' },
  { grade: 'C', min: 60, verdict: 'Elevated Risk' },
  { grade: 'C-', min: 55, verdict: 'Elevated Risk' },
  { grade: 'D', min: 50, verdict: 'Elevated Risk' },
  { grade: 'F', min: 0, verdict: 'High Risk' }
];

export function gradeBandFor(score: number): GradeBand {
  return GRADE_BANDS.find((band) => score >= band.min) ?? GRADE_BANDS[GRADE_BANDS.length - 1];
}
