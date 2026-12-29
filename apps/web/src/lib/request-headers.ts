/** Query only these fields. Never enumerate or serialize the incoming header bag. */
export const headerNames = {
  'user-agent': 'User-Agent',
  'sec-ch-ua': 'Sec-CH-UA',
  'sec-ch-ua-mobile': 'Sec-CH-UA-Mobile',
  accept: 'Accept',
  'accept-language': 'Accept-Language',
  'sec-fetch-site': 'Sec-Fetch-Site',
  'sec-fetch-mode': 'Sec-Fetch-Mode',
  'sec-fetch-dest': 'Sec-Fetch-Dest',
  dnt: 'DNT',
  'sec-gpc': 'Sec-GPC'
} as const;

export type HeaderKey = keyof typeof headerNames;
export type HeaderReading = {
  headers: Partial<Record<HeaderKey, string>>;
  omitted: HeaderKey[];
};

const keys = Object.keys(headerNames) as HeaderKey[];

export function selectRequestHeaders(source: Headers): HeaderReading {
  const headers: HeaderReading['headers'] = {};
  const omitted: HeaderKey[] = [];
  for (const key of keys) {
    const value = source.get(key);
    if (!value) continue;
    // Avoid reflecting unexpectedly large or non-printable values, even on allowed fields.
    if (value.length > 512 || /[^ -~]/.test(value)) {
      omitted.push(key);
      continue;
    }
    headers[key] = value;
  }
  return { headers, omitted };
}
