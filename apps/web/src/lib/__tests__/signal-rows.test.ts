import { describe, expect, it } from 'vitest';
import { SCORING_RULES } from '@browserscan/types';
import { sampleReport } from '../sample-report';
import { signalRows } from '../signal-rows';

describe('signal rows', () => {
  it('groups real report readings without modifying the report or displaying raw hashes or IDs', () => {
    const report = structuredClone(sampleReport);
    const rows = signalRows(report);
    expect(report).toEqual(sampleReport);
    expect(new Set(rows.map(row => row.key)).size).toBe(rows.length);
    expect([...new Set(rows.map(row => row.group))]).toEqual(['Network', 'Browser', 'Fingerprint']);
    for (const key of ['fonts', 'canvas', 'webgl']) {
      expect(rows.find(row => row.key === key)).toMatchObject({ value: 'Readable', status: 'observed' });
    }
    const text = JSON.stringify(rows);
    for (const value of [report.meta.scan_id, report.fingerprint.hardware.canvas_hash, report.fingerprint.software.fonts_hash]) {
      expect(text).not.toContain(value);
    }
  });

  it('keeps measured zero, absent classifications and confirmed classifications distinct', () => {
    const report = structuredClone(sampleReport);
    report.network.risk = {
      is_proxy: false, is_vpn: false, is_tor: true, fraud_score: 0,
      measured: { is_proxy: false, is_vpn: true, is_tor: true, fraud_score: true }
    };
    const rows = signalRows(report);
    expect(rows.find(row => row.key === 'risk')).toMatchObject({ status: 'observed', value: '0/100' });
    expect(rows.find(row => row.key === 'vpn')).toMatchObject({ status: 'observed', value: 'Not listed' });
    expect(rows.find(row => row.key === 'tor')).toMatchObject({ status: 'attention', value: 'Listed' });
    expect(rows.find(row => row.key === 'proxy')).toMatchObject({ status: 'unknown', value: 'Not measured' });
    report.network.risk.checked = false;
    expect(signalRows(report).filter(row => ['vpn', 'proxy', 'tor', 'risk'].includes(row.key))
      .every(row => row.status === 'unknown')).toBe(true);
  });

  it('keeps unverified older defaults and the separate DNS test out of successful checks', () => {
    const rows = signalRows(sampleReport);
    expect(rows.find(row => row.key === 'vpn')?.status).toBe('attention');
    expect(rows.find(row => row.key === 'proxy')?.status).toBe('unknown');
    expect(rows.find(row => row.key === 'dns')).toMatchObject({ status: 'unknown', href: '/tools/leak-test#dns' });
    expect(rows.find(row => row.key === 'automation')?.status).toBe('observed');
  });

  it('requires matching public addresses for a WebRTC match', () => {
    const report = structuredClone(sampleReport);
    const rtc = () => signalRows(report).find(row => row.key === 'webrtc');
    expect(rtc()?.status).toBe('attention');
    report.network.leaks.webrtc.status = 'WARN';
    expect(rtc()).toMatchObject({ status: 'attention', value: 'Same network' });
    report.network.leaks.webrtc.status = 'SAFE';
    expect(rtc()?.status).toBe('unknown');
    report.network.leaks.webrtc.ip = report.identity.ip;
    expect(rtc()?.status).toBe('match');
    report.identity.ip = '127.0.0.1';
    report.network.leaks.webrtc.ip = report.identity.ip;
    expect(rtc()?.status).toBe('unknown');
    expect(signalRows(report).find(row => row.key === 'ip')?.status).toBe('unknown');
  });

  it('does not mark an OS, language or time zone check as matched without its input', () => {
    const report = structuredClone(sampleReport);
    const rows = signalRows(report);
    expect(rows.find(row => row.key === 'timezone')?.status).toBe('attention');
    expect(rows.find(row => row.key === 'graphics-os')?.status).toBe('match');
    report.fingerprint.hardware.webgl_renderer = 'unsupported';
    report.fingerprint.software.languages = ['unknown'];
    report.fingerprint.software.timezone_name = '';
    report.consistency.timezone_check.status = 'PASS';
    report.fingerprint.hardware.memory = 0;
    report.fingerprint.hardware.canvas_hash = 'error';
    for (const key of ['timezone', 'language', 'graphics-os', 'memory', 'webgl', 'canvas']) {
      expect(signalRows(report).find(row => row.key === key)?.status).toBe('unknown');
    }
  });

  it('surfaces warnings and automation deductions without treating them as score changes', () => {
    const report = structuredClone(sampleReport);
    report.consistency.language_check.status = 'WARN';
    report.consistency.os_check.status = 'UNKNOWN';
    report.score.deductions.push({ code: 'BOT_DETECTED', score: SCORING_RULES.BOT_DETECTED.score, desc: 'WebDriver detected' });
    const rows = signalRows(report);
    expect(rows.find(row => row.key === 'language')).toMatchObject({ status: 'attention', value: 'Review' });
    expect(rows.find(row => row.key === 'graphics-os')?.status).toBe('unknown');
    expect(rows.find(row => row.key === 'automation')?.status).toBe('attention');
    expect(report.score.total).toBe(sampleReport.score.total);
  });
});
