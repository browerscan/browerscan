/**
 * AI Chat Service
 * OpenRouter Llama 3.3 70B integration for fingerprint analysis
 */

import type { ChatRequestInput } from '../schemas';

const OPENROUTER_API_BASE = 'https://openrouter.ai/api/v1';
const MODEL_ID = 'meta-llama/llama-3.3-70b-instruct:free';
const MAX_TOKENS = 1000; // Limit response length

interface OpenRouterRequest {
  model: string;
  messages: Array<{ role: string; content: string }>;
  max_tokens?: number;
  temperature?: number;
}

interface OpenRouterResponse {
  id: string;
  choices: Array<{
    message: { role: string; content: string };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/** Construct the complete provider payload from validated conversation text only. */
export function buildChatRequest({ message, history }: ChatRequestInput): OpenRouterRequest {
  return {
    model: MODEL_ID,
    messages: [
      {
        role: 'system',
        content: 'Explain browser fingerprinting and privacy in plain language. You cannot see a scan report. Never ask for a report link, ID, IP address or raw fingerprint.'
      },
      ...history.map(({ role, content }) => ({ role, content })),
      { role: 'user', content: message }
    ],
    max_tokens: MAX_TOKENS,
    temperature: 0.7
  };
}

export async function generateChatResponse(
  chat: ChatRequestInput,
  apiKey: string
): Promise<{ response: string; tokens?: number }> {
  const response = await fetch(`${OPENROUTER_API_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://browserscan.org', // Required by OpenRouter
      'X-Title': 'BrowserScan AI Assistant',
    },
    body: JSON.stringify(buildChatRequest(chat)),
  });

  if (!response.ok) {
    throw new Error(`OpenRouter API failed: ${response.status}`);
  }

  const data: OpenRouterResponse = await response.json();

  if (!data.choices || data.choices.length === 0) {
    throw new Error('No response from AI model');
  }

  return {
    response: data.choices[0].message.content,
    tokens: data.usage?.total_tokens,
  };
}
