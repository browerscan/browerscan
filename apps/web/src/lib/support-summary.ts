import type { ScanReport } from '@browserscan/types';
import { findings, otherChecks } from './findings';
import { presentJoined } from './present';

/** Titles and broad labels only. Evidence values can contain addresses or a location, so none are included. */
export function supportSummary(report: ScanReport): string {
  const items = findings(report);
  const { matched, review, missing } = otherChecks(report);
  return [
    `BrowserScan.org result: ${report.score.total}/100 (${report.score.verdict})`,
    `Browser: ${presentJoined(report.identity.browser) ?? 'Not measured'} on ${presentJoined(report.identity.os) ?? 'an unknown system'}`,
    '',
    items.length ? 'To look at:' : 'Nothing lowered the score.',
    ...items.map(item => `- ${item.title} (${item.points})`),
    '',
    ...(review.length ? [`Review without deduction: ${review.map(note => note.label).join('; ')}`] : []),
    `Matched: ${matched.map(note => note.label).join('; ') || 'none'}`,
    `Not measured: ${missing.map(note => note.label).join('; ') || 'none'}`
  ].join('\n');
}
