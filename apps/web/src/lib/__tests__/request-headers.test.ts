import { describe, expect, it } from 'vitest';
import { selectRequestHeaders } from '../request-headers';

describe('request header selection', () => {
  it('keeps observed fields and excludes private or unlisted headers', () => {
    const source = new Headers({
      'Accept-Language': 'en-US,en;q=0.8',
      'Sec-GPC': '1',
      'Sec-Fetch-Mode': 'same-origin',
      Cookie: 'session=private',
      Authorization: 'Bearer private',
      Referer: 'https://example.org/report',
      'X-Forwarded-For': '192.0.2.1',
      'CF-Connecting-IP': '192.0.2.1',
      'CF-Ray': 'private',
      'X-Unlisted': 'private'
    });
    expect(selectRequestHeaders(source)).toEqual({
      headers: { 'accept-language': 'en-US,en;q=0.8', 'sec-gpc': '1', 'sec-fetch-mode': 'same-origin' },
      omitted: []
    });
  });

  it('distinguishes a missing field from a value withheld by the size or character limit', () => {
    const source = new Headers({ Accept: 'a'.repeat(512), 'User-Agent': 'b'.repeat(513), 'Sec-CH-UA': 'a\tb' });
    expect(selectRequestHeaders(source)).toEqual({
      headers: { accept: 'a'.repeat(512) },
      omitted: ['user-agent', 'sec-ch-ua']
    });
    expect(selectRequestHeaders(new Headers())).toEqual({ headers: {}, omitted: [] });
  });
});
