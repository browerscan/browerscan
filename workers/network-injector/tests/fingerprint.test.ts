import { describe, it, expect } from 'vitest';
import {
  buildProtocolFingerprints,
  checkLanguageConsistency,
  checkOsConsistency,
  checkTimezoneConsistency,
  parseUserAgent
} from '../src/services/fingerprint';

describe('checkTimezoneConsistency', () => {
  it('passes on exact IANA match', () => {
    const result = checkTimezoneConsistency('America/New_York', 'America/New_York');
    expect(result.status).toBe('PASS');
  });

  it('fails on IANA continent mismatch', () => {
    const result = checkTimezoneConsistency('Europe/Berlin', 'America/New_York');
    expect(result.status).toBe('FAIL');
  });

  it('passes when a UTC offset matches the client timezone offset', () => {
    // Compute the client zone's current offset so the test is DST-proof
    const name = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      timeZoneName: 'longOffset'
    })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')!.value; // e.g. GMT-07:00
    const offset = name.replace('GMT', '');

    const result = checkTimezoneConsistency(offset, 'America/Los_Angeles');
    expect(result.status).toBe('PASS');
  });

  it('fails when a UTC offset is far from the client timezone offset', () => {
    const result = checkTimezoneConsistency('+08:00', 'America/New_York');
    expect(result.status).toBe('FAIL');
  });

  it('is unknown when the client timezone is invalid', () => {
    const result = checkTimezoneConsistency('-07:00', 'Not/AZone');
    expect(result.status).toBe('UNKNOWN');
  });
});

describe('buildProtocolFingerprints', () => {
  it('reports the actual edge cipher without claiming JA3 or JA4', () => {
    const protocols = buildProtocolFingerprints(
      'TLSv1.3',
      'AEAD-AES256-GCM-SHA384',
      'HTTP/3'
    );

    expect(protocols).toMatchObject({
      tls_profile: 'TLSv1.3 · AEAD-AES256-GCM-SHA384 · HTTP/3',
      tls_cipher: 'AEAD-AES256-GCM-SHA384',
      tls_profile_method: 'cloudflare-edge-metadata',
      tcp_os_guess: 'Not measured'
    });
    expect(protocols.tls_ja3).toBeUndefined();
  });
});

describe('checkTimezoneConsistency with aliases and gaps', () => {
  it('treats aliases of one zone as the same time', () => {
    expect(checkTimezoneConsistency('Asia/Kolkata', 'Asia/Calcutta').status).toBe('PASS');
  });

  it('does not turn a missing reading into a mismatch', () => {
    for (const zone of ['', 'unknown', 'Unknown']) {
      expect(checkTimezoneConsistency(zone, 'Asia/Shanghai').status).toBe('UNKNOWN');
      expect(checkTimezoneConsistency('Asia/Shanghai', zone).status).toBe('UNKNOWN');
    }
  });
});

describe('parseUserAgent', () => {
  const webkit = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
  const iphone = `Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) ${webkit}`;
  const blink = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0';
  const mac = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${webkit} Version/18.1 Safari/605.1.15`;

  it.each([
    [`${iphone} Version/18.1 Mobile/15E148 Safari/604.1`, 0, ['Safari', '18', 'iOS', '18.1', 'Mobile']],
    [`${iphone} CriOS/141.0.0.0 Mobile/15E148 Safari/604.1`, 0, ['Chrome', '141', 'iOS', '18.1', 'Mobile']],
    [`${iphone} FxiOS/140.0 Mobile/15E148 Safari/605.1.15`, 0, ['Firefox', '140', 'iOS', '18.1', 'Mobile']],
    [`${iphone} Version/18.0 EdgiOS/140.0.0.0 Mobile/15E148 Safari/604.1`, 0, ['Edge', '140', 'iOS', '18.1', 'Mobile']],
    [mac, 0, ['Safari', '18', 'macOS', '', 'Desktop']],
    [mac.replace('10_15_7', '10_14_6'), 0, ['Safari', '18', 'macOS', '10.14.6', 'Desktop']],
    [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${blink} Safari/537.36`, 5, ['Chrome', '141', 'macOS', '', 'Desktop']],
    [mac, 5, ['Safari', '18', 'iPadOS', '', 'Tablet']],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${blink} Safari/537.36 OPR/125.0.0.0`, 0, ['Opera', '125', 'Windows', '10/11', 'Desktop']],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${blink} Safari/537.36`, 10, ['Chrome', '141', 'Windows', '10/11', 'Desktop']],
    [`Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ${blink} Safari/537.36`, 0, ['Chrome', '141', 'ChromeOS', '', 'Desktop']],
    [`Mozilla/5.0 (Linux; Android 15; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`, 5, ['Samsung Internet', '28', 'Android', '15', 'Mobile']],
    ['curl/8.7.1', 0, ['Unknown', '', 'Unknown', '', 'Desktop']]
  ])('reads %s with %i touch points', (ua, touch, expected) => {
    const { browser, browserVersion, os, osVersion, device } = parseUserAgent(ua, touch);
    expect([browser, browserVersion, os, osVersion, device]).toEqual(expected);
  });
});

describe('checkLanguageConsistency', () => {
  it('knows countries with several official languages', () => {
    for (const [country, language] of [['BE', 'nl-BE'], ['CH', 'de-CH'], ['AT', 'de-AT'], ['LU', 'fr-LU'], ['NO', 'nn-NO']]) {
      expect(checkLanguageConsistency(country, [language]).status).toBe('PASS');
    }
  });

  it('has no opinion about a country or language it does not know', () => {
    expect(checkLanguageConsistency('XX', ['zh-CN']).status).toBe('UNKNOWN');
    expect(checkLanguageConsistency('DE', []).status).toBe('UNKNOWN');
  });

  it('still reports a language that does not fit', () => {
    expect(checkLanguageConsistency('JP', ['pl-PL']).status).toBe('FAIL');
  });
});

describe('checkOsConsistency', () => {
  it('accepts Apple graphics on every Apple system and rejects them elsewhere', () => {
    for (const os of ['macOS', 'iOS', 'iPadOS']) expect(checkOsConsistency(os, 'Apple GPU').status).toBe('PASS');
    expect(checkOsConsistency('Windows', 'ANGLE (Apple, Apple M4)').status).toBe('FAIL');
  });

  it('does not judge a blocked or generic renderer', () => {
    for (const renderer of ['unknown', 'WebKit WebGL', 'Mozilla', 'WebGL Renderer']) {
      expect(checkOsConsistency('Windows', renderer).status).toBe('UNKNOWN');
    }
  });
});
