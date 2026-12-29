'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { containsReportData, type ChatMessage, type ChatResponse } from '@browserscan/types';

interface UseChatOptions {
  /** Maximum messages to keep in history */
  maxHistory?: number;
}

interface UseChatReturn {
  messages: ChatMessage[];
  isLoading: boolean;
  error: Error | null;
  sendMessage: (message: string) => Promise<void>;
  clearMessages: () => void;
}

/**
 * Hook for managing AI chat state and API calls
 */
export function useChat(options: UseChatOptions = {}): UseChatReturn {
  const { maxHistory = 20 } = options;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const chatMutation = useMutation({
    networkMode: 'always',
    mutationFn: async (message: string) => {
      if (containsReportData(message)) {
        throw new Error('Remove report links, IDs, addresses and scan data before sending.');
      }
      const controller = new AbortController();
      pending.current = controller;
      const timer = setTimeout(() => controller.abort(), 30_000);
      let response: Response;
      let data: ChatResponse | null;
      try {
        response = await fetch('/api/ai/chat', {
          referrerPolicy: 'no-referrer',
          signal: controller.signal,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message,
            history: messages.slice(-maxHistory).filter((item) => !containsReportData(item.content)),
          }),
        });
        data = await response.json() as ChatResponse | null;
      } catch {
        throw new Error(controller.signal.aborted
          ? 'The assistant took too long to respond. Try again.'
          : 'The assistant could not respond. Check your connection and try again.');
      } finally {
        clearTimeout(timer);
        pending.current = null;
      }

      if (!response.ok || data?.status !== 'ok') {
        const detail = data?.error?.message;
        throw new Error(typeof detail === 'string' && detail.trim() ? detail : 'The assistant is unavailable. Try again later.');
      }
      const answer = data.data?.response;
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('The assistant returned an empty response. Try again.');
      return answer;
    },
    onSuccess: (aiResponse, userMessage) => {
      const now = Date.now();

      // Add both user message and AI response
      setMessages(prev => [
        ...prev,
        {
          role: 'user',
          content: userMessage,
          timestamp: now,
        },
        {
          role: 'assistant',
          content: aiResponse,
          timestamp: now + 1, // Slight offset for ordering
        },
      ]);
    },
  });

  const sendMessage = useCallback(async (message: string) => {
    if (!message.trim()) return;
    await chatMutation.mutateAsync(message);
  }, [chatMutation]);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  return {
    messages,
    isLoading: chatMutation.isPending,
    error: chatMutation.error,
    sendMessage,
    clearMessages,
  };
}
