import { useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, Upload, X } from 'lucide-react';
import { formatLabel, parseSolveImport } from '../core/importSolves';
import { effectiveMs, formatTime } from '../core/stats';
import type { DecimalPrecision, PuzzleEvent, SolveRecord } from '../types/app';

interface ImportSolvesModalProps {
  open: boolean;
  defaultEvent: PuzzleEvent;
  decimals: DecimalPrecision;
  existingSolves: ReadonlyArray<SolveRecord>;
  isSignedIn: boolean;
  onClose: () => void;
  onConfirmImport: (solves: SolveRecord[]) => void;
}

export function ImportSolvesModal({
  open,
  defaultEvent,
  decimals,
  existingSolves,
  isSignedIn,
  onClose,
  onConfirmImport,
}: ImportSolvesModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [targetEvent, setTargetEvent] = useState<PuzzleEvent | 'auto'>('auto');
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseSolveImport(rawText, {
      targetEvent,
      defaultEvent,
      existingSolves,
      skipDuplicates,
    });
  }, [rawText, targetEvent, defaultEvent, existingSolves, skipDuplicates]);

  const counts = useMemo(() => {
    if (!parsed) return { fto: 0, cube: 0, plus2: 0, dnf: 0 };
    let fto = 0;
    let cube = 0;
    let plus2 = 0;
    let dnf = 0;
    for (const s of parsed.solves) {
      if (s.event === 'fto') fto++;
      else cube++;
      if (s.penalty === '+2') plus2++;
      else if (s.penalty === 'dnf') dnf++;
    }
    return { fto, cube, plus2, dnf };
  }, [parsed]);

  if (!open) return null;

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setFileName(file.name);
    setRawText(text);
  };

  const handleImport = () => {
    if (!parsed || parsed.solves.length === 0) return;
    onConfirmImport(parsed.solves);
    setRawText('');
    setFileName(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-solves-title"
      data-testid="import-solves-modal"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-xl flex-col rounded-xl border border-[var(--ot-border)] p-5 sm:p-6 text-[var(--ot-text)] shadow-2xl"
        style={{ backgroundColor: 'var(--ot-surface)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--ot-border)] pb-3.5">
          <div className="flex items-center gap-2.5">
            <Upload className="h-4 w-4 text-[var(--ot-accent)]" aria-hidden="true" />
            <div>
              <h2 id="import-solves-title" className="font-[var(--font-display)] text-base font-semibold">
                Import solves
              </h2>
              <p className="text-[11px] text-[var(--ot-text-muted)]">
                Supports csTimer JSON/TXT, OctaTimer JSON, CSV, or pasted times.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="ot-thin-scroll mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/55 px-3 text-xs font-semibold text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
            >
              <FileUp className="h-3.5 w-3.5 text-[var(--ot-accent)]" aria-hidden="true" />
              <span>{fileName ? `Replace file (${fileName})` : 'Choose file (.json, .csv, .txt)'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.csv,.txt,application/json,text/csv,text/plain"
              className="hidden"
              data-testid="import-file-input"
              onChange={(e) => {
                void handleFilePick(e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
            {rawText && (
              <button
                type="button"
                onClick={() => {
                  setRawText('');
                  setFileName(null);
                }}
                className="text-xs text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div>
            <label htmlFor="import-raw-text" className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-1.5">
              Or paste solve data directly
            </label>
            <textarea
              id="import-raw-text"
              data-testid="import-textarea"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={5}
              placeholder={"12.34, 11.82+, DNF, 10.95\nor paste csTimer JSON / CSV / session text"}
              className="w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/60 p-3 font-mono text-xs text-[var(--ot-text)] placeholder:text-[var(--ot-text-muted)]/60 focus:outline-none focus:border-[var(--ot-accent)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="import-event-select" className="text-[11px] font-semibold text-[var(--ot-text-muted)]">
                Import into
              </label>
              <select
                id="import-event-select"
                value={targetEvent}
                onChange={(e) => setTargetEvent(e.target.value as PuzzleEvent | 'auto')}
                className="h-8 rounded-md border border-[var(--ot-border)] bg-[var(--ot-bg)] px-2 text-xs text-[var(--ot-text)] cursor-pointer"
              >
                <option value="auto">Auto-detect ({defaultEvent === 'fto' ? 'FTO' : '3x3'} fallback)</option>
                <option value="fto">FTO</option>
                <option value="3x3">3x3 Cube</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--ot-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="h-4 w-4 accent-[var(--ot-accent)] cursor-pointer"
              />
              <span>Skip duplicates</span>
            </label>
          </div>

          {parsed && (
            <div className="rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/40 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ot-text)]">
                  Detected: <span className="text-[var(--ot-accent)]">{formatLabel(parsed.format)}</span>
                </span>
                <span className="text-[var(--ot-text-muted)] font-tabular">
                  {parsed.solves.length} ready
                  {parsed.skippedDuplicates > 0 ? ` · ${parsed.skippedDuplicates} duplicates skipped` : ''}
                  {parsed.skippedInvalid > 0 ? ` · ${parsed.skippedInvalid} invalid skipped` : ''}
                </span>
              </div>

              {parsed.warnings.map((w, idx) => (
                <p key={idx} className="text-[11px] text-[var(--ot-hold)]">
                  {w}
                </p>
              ))}

              {parsed.solves.length > 0 && (
                <>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--ot-text-muted)] font-tabular">
                    <span>FTO {counts.fto}</span>
                    <span aria-hidden="true">·</span>
                    <span>3x3 {counts.cube}</span>
                    {counts.plus2 > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>+2 {counts.plus2}</span>
                      </>
                    )}
                    {counts.dnf > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>DNF {counts.dnf}</span>
                      </>
                    )}
                  </div>
                  <div className="divide-y divide-[var(--ot-border)]/50 border-t border-[var(--ot-border)]/60 pt-1 text-[11px]">
                    {parsed.solves.slice(0, 5).map((s, idx) => (
                      <div key={`${s.id}-${idx}`} className="flex items-center justify-between gap-3 py-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-8 shrink-0 font-semibold text-[var(--ot-accent)]">
                            {s.event === 'fto' ? 'FTO' : '3x3'}
                          </span>
                          <span className="font-mono font-semibold font-tabular shrink-0">
                            {s.penalty === 'dnf'
                              ? 'DNF'
                              : formatTime(effectiveMs(s), decimals, s.penalty)}
                          </span>
                          <span className="font-mono text-[var(--ot-text-muted)] truncate">
                            {s.scramble || 'No scramble'}
                          </span>
                        </div>
                      </div>
                    ))}
                    {parsed.solves.length > 5 && (
                      <p className="pt-1 text-[10px] text-[var(--ot-text-muted)]">
                        + {parsed.solves.length - 5} more solves
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ot-border)] pt-3.5">
          <p className="text-[11px] text-[var(--ot-text-muted)]">
            {isSignedIn
              ? 'Imported solves save locally and sync to your account.'
              : 'Saved locally in your browser.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[var(--ot-border)] px-3 text-xs font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="confirm-import-solves"
              disabled={!parsed || parsed.solves.length === 0}
              onClick={handleImport}
              className="h-9 rounded-lg bg-[var(--ot-accent)] px-4 text-xs font-semibold text-[var(--ot-accent-fg)] hover:opacity-90 disabled:opacity-45 cursor-pointer"
            >
              {parsed && parsed.solves.length > 0
                ? `Import ${parsed.solves.length} ${parsed.solves.length === 1 ? 'solve' : 'solves'}`
                : 'Import solves'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
