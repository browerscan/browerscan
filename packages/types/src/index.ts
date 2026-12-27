export type ScanMeta = {
  scan_id: string;
  timestamp: number;
  version: string;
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
};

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
  webrtc: { status: LeakStatus; ip: string; region: string };
  dns: { status: LeakStatus; servers: string[] };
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
