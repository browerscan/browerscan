'use client';

import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Send, Sparkles } from 'lucide-react';
import { ChatMessage } from './chat-message';
import type { ChatMessage as ChatMessageType } from '@browserscan/types';

interface ChatWindowProps {
  messages: ChatMessageType[];
  isLoading: boolean;
  error: Error | null;
  onSendMessage: (message: string) => Promise<void>;
  onClose: () => void;
}

const QUICK_START_QUESTIONS = [
  'How do I read a fingerprint report?',
  'What makes a fingerprint unique?',
  'What are the biggest privacy risks?',
  'How can I improve my privacy?',
];

export function ChatWindow({
  messages,
  isLoading,
  error,
  onSendMessage,
  onClose,
}: ChatWindowProps) {
  const [input, setInput] = useState('');
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep feedback visible without scrolling the dashboard behind the dialog.
  useEffect(() => {
    const list = messagesRef.current;
    if (list && (messages.length || isLoading || error)) list.scrollTop = list.scrollHeight;
  }, [messages, isLoading, error]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const send = async (message: string) => {
    if (!message.trim() || isLoading) return;
    inputRef.current?.focus({ preventScroll: true });
    try {
      await onSendMessage(message.trim());
      setInput('');
    } catch {
      // Keep the question editable after a privacy refusal or a failed request.
      setInput(message);
    }
  };

  const showQuickStart = messages.length === 0 && !isLoading && !error;

  return (
    <motion.div
      role="dialog"
      aria-label="AI Assistant"
      onKeyDown={event => { if (event.key === 'Escape') onClose(); }}
      className="fixed bottom-3 right-3 z-50 flex h-[600px] max-h-[calc(100dvh-1.5rem)] w-[400px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/95 shadow-2xl backdrop-blur-xl sm:bottom-6 sm:right-6 sm:max-h-[calc(100dvh-3rem)]"
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 20 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-emerald-500/10 to-sky-500/10 p-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-emerald-400" />
          <div>
            <h3 className="font-semibold text-zinc-100">AI Assistant</h3>
            <p className="text-xs text-zinc-400">
              General guidance. Your report stays out of chat.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          aria-label="Close chat"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Messages */}
      <div ref={messagesRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
        {showQuickStart && (
          <div className="space-y-3">
            <p className="text-sm text-zinc-400">Get started with a question:</p>
            {QUICK_START_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => void send(question)}
                className="block w-full rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-left text-sm text-zinc-200 transition hover:border-emerald-500/50 hover:bg-emerald-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {question}
              </button>
            ))}
          </div>
        )}

        {messages.map((message, index) => (
          <ChatMessage key={index} message={message} />
        ))}

        {isLoading && (
          <div role="status" className="flex items-center gap-2 text-sm text-zinc-400">
            <div aria-hidden="true" className="flex gap-1 motion-reduce:hidden">
              <motion.div
                className="h-2 w-2 rounded-full bg-emerald-400"
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: 0 }}
              />
              <motion.div
                className="h-2 w-2 rounded-full bg-emerald-400"
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: 0.2 }}
              />
              <motion.div
                className="h-2 w-2 rounded-full bg-emerald-400"
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: 0.4 }}
              />
            </div>
            <span>Thinking...</span>
          </div>
        )}

        {error && (
          <div role="alert" className="break-words rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
            {error.message}
          </div>
        )}

      </div>

      {/* Input */}
      <form onSubmit={event => { event.preventDefault(); void send(input); }} className="border-t border-white/10 p-3 sm:p-4">
        <p className="mb-2 text-xs text-zinc-300">
          OpenRouter and its model provider receive your question and recent messages.
          Leave out links, addresses and private details.
        </p>
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            aria-label="Message"
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your fingerprint..."
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-base text-zinc-100 placeholder-zinc-400 transition focus:border-emerald-500/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
            readOnly={isLoading}
            maxLength={2000}
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="grid h-11 w-11 place-items-center rounded-lg bg-emerald-400 text-zinc-950 transition hover:bg-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            aria-label="Send message"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
      </form>
    </motion.div>
  );
}
