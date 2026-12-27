'use client';

import { useState, useCallback } from 'react';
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

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      if (containsReportData(message)) {
        throw new Error('Remove report links, IDs, addresses and scan data before sending.');
      }
      const response = await fetch('/api/ai/chat', {
        referrerPolicy: 'no-referrer',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          history: messages.slice(-maxHistory).filter((item) => !containsReportData(item.content)),
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({})) as { error?: { message?: string } };
        throw new Error(error.error?.message || 'Failed to send message');
      }

      const data: ChatResponse = await response.json();

      if (data.status === 'error') {
        throw new Error(data.error?.message || 'AI service error');
      }

      return data.data?.response || 'No response received';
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
    chatMutation.mutate(message);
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
