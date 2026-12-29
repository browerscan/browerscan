'use client';

import { useState, useRef } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { ChatButton } from './chat-button';
import { ChatWindow } from './chat-window';
import { useChat } from '@/lib/use-chat';

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const chat = useChat();

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence onExitComplete={() => launcher.current?.focus({ preventScroll: true })}>
        {isOpen && (
          <ChatWindow
            messages={chat.messages}
            isLoading={chat.isLoading}
            error={chat.error}
            onSendMessage={chat.sendMessage}
            onClose={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>

      <ChatButton ref={launcher} isOpen={isOpen} onClick={() => setIsOpen(true)} />
    </MotionConfig>
  );
}
