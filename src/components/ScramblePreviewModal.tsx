import { useEffect, useRef, useState } from 'react';
import { Check, Copy, RefreshCw, Tag, X } from 'lucide-react';
import { PuzzleEvent } from '../types/app';
import { ScrambleNet } from './ScrambleNet';

interface ScramblePreviewModalProps {
  open: boolean;
  event: PuzzleEvent;
  scramble: string;
  timerFontFamily?: string;
  onClose: () => void;
  onNextScramble?: () => void;
}

export function ScramblePreviewModal({
  open,
  event,
  scramble,
  timerFontFamily,
  onClose,
  onNextScramble,
}: ScramblePreviewModalProps) {
  const [showLabels, setShowLabels] = useState(true);
  const [copied, setCopied] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      setCopied(false);
      closeButtonRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scramble);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be restricted in some environments
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Expanded scramble preview"
        data-testid="scramble-preview-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[760px] rounded-xl border border-[var(--ot-border)] bg-[var(--ot-surface)] text-[var(--ot-text)] p-5 sm:p-7 ot-view-enter"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--ot-border)] pb-4">
          <div className="min-w-0">
            <h2 className="font-[var(--font-display)] text-lg font-semibold tracking-tight">
              {event === 'fto' ? 'FTO Scramble Preview' : '3x3 Scramble Preview'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ot-text-muted)]">
              {event === 'fto'
                ? 'Random-state FTO scramble · Front (U/L/R/F) and Back (B/BR/BL/D)'
                : 'WCA random-state 3x3 scramble · White top, Green front'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-pressed={showLabels}
              onClick={() => setShowLabels((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                showLabels
                  ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                  : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
              }`}
            >
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Face labels</span>
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close expanded scramble preview"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:bg-[var(--ot-surface-muted)] hover:text-[var(--ot-text)] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center rounded-xl border border-[var(--ot-border)] bg-[var(--ot-bg)]/75 px-4 py-6 sm:px-8 sm:py-8">
          <ScrambleNet
            event={event}
            scramble={scramble}
            showLabels={showLabels}
            className="w-full max-w-[600px] h-[230px] sm:h-[300px]"
          />
        </div>

        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p
            data-testid="modal-scramble-text"
            className="text-sm sm:text-base font-medium leading-relaxed text-[var(--ot-text)] select-text break-words"
            style={timerFontFamily ? { fontFamily: timerFontFamily } : undefined}
          >
            {scramble}
          </p>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-muted)] px-3.5 text-xs font-semibold text-[var(--ot-text)] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--ot-ready)]" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
            {onNextScramble && (
              <button
                type="button"
                onClick={onNextScramble}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--ot-accent)] px-3.5 text-xs font-semibold text-[var(--ot-accent-fg)] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New scramble</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
