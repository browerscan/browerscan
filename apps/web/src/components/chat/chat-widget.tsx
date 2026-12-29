'use client';

import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { ChatButton } from './chat-button';
import { ChatWindow } from './chat-window';
import { useChat } from '@/lib/use-chat';

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [shouldPulse, setShouldPulse] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const chat = useChat();

  // Start pulse animation after 15 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isOpen) {
        setShouldPulse(true);
      }
    }, 15000);

    return () => clearTimeout(timer);
  }, [isOpen]);

  const handleOpen = () => {
    setIsOpen(true);
    setShouldPulse(false);
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence onExitComplete={() => launcher.current?.focus({ preventScroll: true })}>
        {isOpen && (
          <ChatWindow
            messages={chat.messages}
            isLoading={chat.isLoading}
            error={chat.error}
            onSendMessage={chat.sendMessage}
            onClose={handleClose}
          />
        )}
      </AnimatePresence>

      {!isOpen && (
        <ChatButton
          ref={launcher}
          onClick={handleOpen}
          shouldPulse={shouldPulse}
        />
      )}
    </MotionConfig>
  );
}
