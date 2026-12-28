/**
 * Server-side Fingerprint Service
 * TLS metadata, consistency checks, and protocol analysis
 */

import type {
  ConsistencyCheck,
  ConsistencySection,
  ProtocolFingerprints,
  HardwareFingerprint,
  SoftwareFingerprint
} from '@browserscan/types';

/**
 * Build an honest profile from metadata exposed at the Cloudflare edge.
 * This is deliberately not labeled JA3/JA4 because Workers do not expose the
 * raw ClientHello fields required to calculate those fingerprints.
 */
export function buildTlsEdgeProfile(
  tlsVersion: string,
  tlsCipher: string,
  httpProtocol: string
): string {
  return [tlsVersion, tlsCipher, httpProtocol]
    .map((value) => value || 'unknown')
    .join(' · ');
}

/**
 * Parse User-Agent for OS detection
 */
export function parseUserAgent(ua: string, touchPoints = 0): {
  browser: string;
  browserVersion: string;
  os: string;
  osVersion: string;
  device: string;
} {
  // Brands that also claim Chrome or Safari must come first.
  const browsers: Array<[RegExp, string]> = [
    [/Edg(?:A|iOS)?\/(\d+)/, 'Edge'],
    [/(?:OPR|OPT|OPiOS)\/(\d+)/, 'Opera'],
    [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
    [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'],
    [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'],
    [/Version\/(\d+)[\d.]* .*Safari\//, 'Safari']
  ];
  const [browser, browserVersion] = browsers
    .map(([pattern, name]) => [name, ua.match(pattern)?.[1]] as const)
    .find(([, version]) => version) ?? ['Unknown', ''];
  const version = (pattern: RegExp) => ua.match(pattern)?.[1]?.replace(/_/g, '.') ?? '';

  let os = 'Unknown', osVersion = '', device = 'Desktop';
  // iPhone and iPad also contain "like Mac OS X", Android contains "Linux".
  if (/iPhone|iPod/.test(ua)) {
    [os, osVersion, device] = ['iOS', version(/ OS ([\d_]+)/), 'Mobile'];
  } else if (ua.includes('iPad')) {
    [os, osVersion, device] = ['iPadOS', version(/ OS ([\d_]+)/), 'Tablet'];
  } else if (ua.includes('Android')) {
    [os, osVersion, device] = ['Android', version(/Android ([\d.]+)/), /Mobile/.test(ua) ? 'Mobile' : 'Tablet'];
  } else if (ua.includes('Windows NT')) {
    const names: Record<string, string> = { '10.0': '10/11', '6.3': '8.1', '6.2': '8', '6.1': '7' };
    [os, osVersion] = ['Windows', names[version(/Windows NT ([\d.]+)/)] ?? ''];
  } else if (ua.includes('CrOS')) {
    os = 'ChromeOS';
  } else if (/Macintosh|Mac OS X/.test(ua)) {
    // iPadOS asks for desktop sites with a Macintosh User-Agent. Its browsers all use WebKit.
    if (touchPoints > 1 && !/Chrome\/|Firefox\//.test(ua)) [os, device] = ['iPadOS', 'Tablet'];
    else [os, osVersion] = ['macOS', version(/Mac OS X ([\d_.]+)/)];
    // Browsers report 10.15.7 on every later macOS, so it says nothing about the real version.
    if (/^10\.15(\.7)?$/.test(osVersion)) osVersion = '';
  } else if (ua.includes('Linux')) {
    os = 'Linux';
  }

  return { browser, browserVersion: browserVersion ?? '', os, osVersion, device };
}

/** Collectors and providers use these strings when there was no reading. */
function usable(value: string | undefined): value is string {
  return !!value?.trim() && !['unknown', 'unsupported', 'error', 'xx'].includes(value.trim().toLowerCase());
}

/**
 * Check timezone consistency between IP location and client timezone
 */
export function checkTimezoneConsistency(
  ipTimezone: string,
  clientTimezone: string
): ConsistencyCheck {
  const ip = offsetMinutes(ipTimezone);
  const client = offsetMinutes(clientTimezone);
  if (ip === null || client === null) {
    return { status: 'UNKNOWN', evidence: 'The IP or browser time zone is not available to compare' };
  }
  // Compare current offsets. Names have aliases, and some providers only return an offset.
  const readings = `IP (${UTC_OFFSET_RE.test(ipTimezone) ? 'UTC' + ipTimezone : ipTimezone}), browser (${clientTimezone})`;
  const difference = Math.abs(ip - client);
  if (difference === 0) return { status: 'PASS', evidence: `Same local time: ${readings}` };
  // One hour covers daylight saving changes and nearby zones.
  if (difference <= 60) return { status: 'WARN', evidence: `Up to one hour apart: ${readings}` };
  return { status: 'FAIL', evidence: `Time zone mismatch: ${readings}` };
}

const UTC_OFFSET_RE = /^[+-]\d{2}:\d{2}$/;

function offsetMinutes(value: string): number | null {
  if (!usable(value)) return null;
  return UTC_OFFSET_RE.test(value) ? parseUtcOffsetMinutes(value) : getUtcOffsetMinutes(value);
}

function parseUtcOffsetMinutes(offset: string): number {
  const sign = offset.startsWith('-') ? -1 : 1;
  const [hours, minutes] = offset.slice(1).split(':').map(Number);
  return sign * (hours * 60 + minutes);
}

/**
 * Resolve the current UTC offset of an IANA timezone in minutes
 */
function getUtcOffsetMinutes(timeZone: string): number | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset'
    }).formatToParts(new Date());
    const name = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    if (name === 'GMT') return 0;
    const match = name.match(/GMT([+-]\d{2}):(\d{2})/);
    if (!match) return null;
    const sign = match[1].startsWith('-') ? -1 : 1;
    return sign * (Math.abs(Number(match[1])) * 60 + Number(match[2]));
  } catch {
    return null;
  }
}

/**
 * Check language consistency between IP country and browser languages
 */
export function checkLanguageConsistency(
  ipCountryCode: string,
  languages: string[]
): ConsistencyCheck {
  if (!languages || languages.length === 0) {
    return {
      status: 'UNKNOWN',
      evidence: 'No language data available'
    };
  }

  // Map countries to expected primary languages
  // Official or widely used languages, space separated.
  const countryLanguages: Record<string, string> = {
    US: 'en es', GB: 'en', IE: 'en ga', CA: 'en fr', AU: 'en', NZ: 'en mi', DE: 'de', AT: 'de',
    CH: 'de fr it rm', LI: 'de', LU: 'lb fr de', BE: 'nl fr de', NL: 'nl', FR: 'fr', MC: 'fr', IT: 'it',
    SM: 'it', ES: 'es ca eu gl', AD: 'ca es fr', PT: 'pt', BR: 'pt', AO: 'pt', MZ: 'pt', MX: 'es', AR: 'es',
    CL: 'es', CO: 'es', PE: 'es', VE: 'es', EC: 'es', UY: 'es', PY: 'es gn', BO: 'es', CR: 'es', PA: 'es',
    GT: 'es', HN: 'es', SV: 'es', NI: 'es', DO: 'es', CU: 'es', PR: 'es en', SE: 'sv', NO: 'no nb nn', DK: 'da',
    FI: 'fi sv', IS: 'is', EE: 'et', LV: 'lv', LT: 'lt', PL: 'pl', CZ: 'cs', SK: 'sk', HU: 'hu', RO: 'ro',
    MD: 'ro', BG: 'bg', SI: 'sl', HR: 'hr', BA: 'bs hr sr', RS: 'sr', ME: 'sr', MK: 'mk sq', AL: 'sq', GR: 'el',
    CY: 'el tr', MT: 'mt en', TR: 'tr', RU: 'ru', UA: 'uk ru', BY: 'be ru', KZ: 'kk ru', KG: 'ky ru',
    UZ: 'uz ru', GE: 'ka', AM: 'hy', AZ: 'az', JP: 'ja', KR: 'ko', CN: 'zh', TW: 'zh', HK: 'zh en', MO: 'zh pt',
    SG: 'en zh ms ta', MN: 'mn', TH: 'th', VN: 'vi', ID: 'id', MY: 'ms en zh', PH: 'en fil tl', KH: 'km',
    LA: 'lo', MM: 'my', IN: 'en hi bn te mr ta gu kn ml pa ur', PK: 'ur en', BD: 'bn', LK: 'si ta', NP: 'ne',
    IR: 'fa', AF: 'fa ps', IL: 'he iw en ar', AE: 'ar en', SA: 'ar', QA: 'ar', KW: 'ar', BH: 'ar', OM: 'ar',
    JO: 'ar', LB: 'ar fr', IQ: 'ar ku', EG: 'ar', MA: 'ar fr', DZ: 'ar fr', TN: 'ar fr', ZA: 'en af zu xh',
    NG: 'en', KE: 'en sw', GH: 'en', TZ: 'sw en', UG: 'en sw', ET: 'am', SN: 'fr', CI: 'fr', CM: 'fr en'
  };

  const expectedLangs = countryLanguages[ipCountryCode?.toUpperCase()]?.split(' ') ?? [];
  if (expectedLangs.length === 0) {
    return { status: 'UNKNOWN', evidence: 'No language list is available for this IP country' };
  }
  const primaryLang = languages[0]?.split('-')[0]?.toLowerCase();

  // Check if primary language matches expected
  if (expectedLangs.includes(primaryLang)) {
    return {
      status: 'PASS',
      evidence: `Language (${primaryLang}) matches IP country (${ipCountryCode})`
    };
  }

  // Check if any language matches
  const hasMatch = languages.some(lang => {
    const code = lang.split('-')[0].toLowerCase();
    return expectedLangs.includes(code);
  });

  if (hasMatch) {
    return {
      status: 'WARN',
      evidence: `Primary language (${primaryLang}) differs from expected (${expectedLangs.join('/')}), but secondary match found`
    };
  }

  // English is international, so it's often a soft warning
  if (primaryLang === 'en' && ipCountryCode !== 'US' && ipCountryCode !== 'GB') {
    return {
      status: 'WARN',
      evidence: `IP country is ${ipCountryCode} but browser language is English`
    };
  }

  return {
    status: 'FAIL',
    evidence: `Language mismatch: IP (${ipCountryCode}) expects ${expectedLangs.join('/')}, got ${primaryLang}`
  };
}

const GRAPHICS = /apple|nvidia|geforce|quadro|tegra|\bamd\b|radeon|intel|adreno|mali|immortalis|powervr|xclipse|videocore|direct3d|d3d1[12]|metal|vulkan|llvmpipe|swiftshader|\bmesa\b/;

/**
 * Check OS consistency between UA and WebGL renderer
 */
export function checkOsConsistency(
  uaOs: string,
  webglRenderer: string
): ConsistencyCheck {
  if (!usable(uaOs) || !usable(webglRenderer)) {
    return {
      status: 'UNKNOWN',
      evidence: 'Incomplete data for OS consistency check'
    };
  }

  const renderer = webglRenderer.toLowerCase();
  // Privacy settings return a generic name such as "WebKit WebGL". That is no evidence either way.
  if (!GRAPHICS.test(renderer)) {
    return { status: 'UNKNOWN', evidence: `The graphics name (${webglRenderer}) does not identify a device` };
  }
  const os = uaOs.toLowerCase();

  // Check for Apple Silicon on non-macOS
  const appleOs = /mac|ios|ipad/.test(os);
  if (renderer.includes('apple') && !appleOs) {
    return {
      status: 'FAIL',
      evidence: `Apple GPU detected (${webglRenderer}) but OS is ${uaOs}`
    };
  }

  // Check for macOS with non-Apple GPU (possible, but uncommon)
  if (os.includes('mac') && !renderer.includes('apple') && !renderer.includes('amd') && !renderer.includes('nvidia') && !renderer.includes('intel')) {
    return {
      status: 'WARN',
      evidence: `macOS with unusual GPU: ${webglRenderer}`
    };
  }

  // Check for Android/iOS WebGL anomalies
  if (/android|ios|ipad/.test(os) && renderer.includes('nvidia') && !renderer.includes('tegra')) {
    return {
      status: 'FAIL',
      evidence: `Desktop GPU (NVIDIA) detected on mobile OS (${uaOs})`
    };
  }

  return {
    status: 'PASS',
    evidence: `No conflict between ${uaOs} and ${webglRenderer}`
  };
}

/**
 * Build complete consistency section
 */
export function buildConsistencySection(
  ipTimezone: string,
  clientTimezone: string,
  ipCountryCode: string,
  languages: string[],
  uaOs: string,
  webglRenderer: string
): ConsistencySection {
  return {
    timezone_check: checkTimezoneConsistency(ipTimezone, clientTimezone),
    language_check: checkLanguageConsistency(ipCountryCode, languages),
    os_check: checkOsConsistency(uaOs, webglRenderer)
  };
}

/**
 * Build protocol fingerprints section
 */
export function buildProtocolFingerprints(
  tlsVersion: string,
  tlsCipher: string,
  httpProtocol: string
): ProtocolFingerprints {
  return {
    tls_profile: buildTlsEdgeProfile(tlsVersion, tlsCipher, httpProtocol),
    tls_cipher: tlsCipher || 'unknown',
    tls_profile_method: 'cloudflare-edge-metadata',
    tls_version: tlsVersion || 'unknown',
    http_version: httpProtocol || 'HTTP/1.1',
    // Kept for the stored report shape. A Worker never sees TCP packets.
    tcp_os_guess: 'Not measured'
  };
}

/**
 * Generate a random scan ID
 */
export function generateScanId(): string {
  return crypto.randomUUID();
}
