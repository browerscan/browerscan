import { describe, expect, it } from 'vitest';
import { ChatRequestSchema } from '../src/schemas';
import { buildChatRequest } from '../src/services/ai-chat';
import app from '../src/worker';

const question = 'What does a WebRTC warning mean?';
const id = crypto.randomUUID();
const reportLink = `https://browserscan.org/report?id=${id}`;
const prior = { role: 'user', content: 'Explain browser privacy.', timestamp: 123 };

describe('Chat privacy', () => {
  it('allows only conversation text through the actual provider serializer', () => {
    const chat = ChatRequestSchema.parse({
      message: question,
      scan_id: id,
      context: { reportLink, fingerprint: 'private' },
      history: [{ ...prior, scan_id: id, evidence: reportLink }]
    });
    expect(chat).toEqual({ message: question, history: [prior] });
    const payload = buildChatRequest(chat);
    expect(payload.messages).toEqual([
      { role: 'system', content: expect.any(String) },
      { role: 'user', content: prior.content },
      { role: 'user', content: question }
    ]);
    expect(JSON.stringify(payload)).not.toContain(id);
  });

  it.each([
    ['a report link', reportLink],
    ['a pasted ID', id.toUpperCase()],
    ['an encoded API link', encodeURIComponent('/api/scan/' + id)],
    ['a printable link', '/tools/pdf-gen?id=private'],
    ['a report field', '{"canvas_hash":"private"}'],
    ['an address', '192.0.2.9'],
    ['a v6 address', '2001:db8::1']
  ])('blocks %s in the current message and earlier turns', async (_, text) => {
    for (const role of ['user', 'assistant']) {
      const response = await app.request('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(role === 'user'
          ? { message: text, history: [] }
          : { message: question, history: [{ ...prior, role, content: text }] })
      }, { ENVIRONMENT: 'test' });
      expect(response.status).toBe(400);
      expect(await response.text()).not.toContain(text);
    }
  });

  it('ignores a legacy ID and fails closed when the provider is unavailable', async () => {
    const response = await app.request('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: question, history: [], scan_id: id })
    }, { ENVIRONMENT: 'test' });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain(id);
  });
});
