'use client';

import type { Ref } from 'react';
import { Fingerprint } from 'lucide-react';

interface ChatButtonProps {
  ref: Ref<HTMLButtonElement>;
  onClick: () => void;
  isOpen: boolean;
}

export function ChatButton({ ref, onClick, isOpen }: ChatButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={isOpen}
      aria-haspopup="dialog"
      aria-label="Open AI chat assistant"
      className="group inline-flex min-h-11 items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 disabled:invisible"
    >
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300/20 bg-violet-400/10 px-2.5 py-1.5 text-xs font-medium text-violet-200 group-hover:border-violet-300/40 group-hover:bg-violet-400/20">
        <Fingerprint size={15} aria-hidden />AI chat
      </span>
    </button>
  );
}
