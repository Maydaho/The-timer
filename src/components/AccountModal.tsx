import { useEffect } from 'react';
import { Cloud, Download, LogOut, RefreshCw, Upload, User as UserIcon, X } from 'lucide-react';
import type { User } from 'firebase/auth';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface AccountModalProps {
  open: boolean;
  authReady: boolean;
  user: User | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: number | null;
  ftoCount: number;
  cubeCount: number;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onOpenImport: () => void;
  onExportBackup: () => void;
}

function formatLastSync(ts: number | null): string {
  if (!ts) return 'Not synced yet';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function AccountModal({
  open,
  authReady,
  user,
  syncStatus,
  syncError,
  lastSyncedAt,
  ftoCount,
  cubeCount,
  onClose,
  onSignIn,
  onSignOut,
  onSyncNow,
  onOpenImport,
  onExportBackup,
}: AccountModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const initials = (user?.displayName || user?.email || 'O')
    .trim()
    .slice(0, 1)
    .toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      data-testid="account-modal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[var(--ot-border)] p-5 sm:p-6 text-[var(--ot-text)] shadow-2xl"
        style={{ backgroundColor: 'var(--ot-surface)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--ot-border)] pb-3.5">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-4 w-4 text-[var(--ot-accent)]" aria-hidden="true" />
            <div>
              <h2 id="account-modal-title" className="font-[var(--font-display)] text-base font-semibold">
                Account &amp; Sync
              </h2>
              <p className="text-[11px] text-[var(--ot-text-muted)]">
                Back up solves and keep FTO &amp; 3x3 settings synced.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {!authReady ? (
            <p className="py-4 text-center text-xs text-[var(--ot-text-muted)]">
              Checking account session…
            </p>
          ) : user ? (
            <>
              <div className="flex items-center gap-3 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/45 p-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded-full object-cover border border-[var(--ot-border)] shrink-0"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ot-accent)] text-sm font-bold text-[var(--ot-accent-fg)]">
                    {initials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">
                    {user.displayName || 'OctaTimer Account'}
                  </div>
                  <div className="text-xs text-[var(--ot-text-muted)] truncate">
                    {user.email}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/35 p-2.5">
                  <div className="text-[10px] text-[var(--ot-text-muted)]">FTO</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold font-tabular">{ftoCount}</div>
                </div>
                <div className="rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/35 p-2.5">
                  <div className="text-[10px] text-[var(--ot-text-muted)]">3x3</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold font-tabular">{cubeCount}</div>
                </div>
                <div className="rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/35 p-2.5">
                  <div className="text-[10px] text-[var(--ot-text-muted)]">Status</div>
                  <div
                    className={`mt-0.5 text-[11px] font-semibold truncate ${
                      syncStatus === 'error'
                        ? 'text-[var(--ot-danger)]'
                        : syncStatus === 'synced'
                          ? 'text-[var(--ot-ready)]'
                          : 'text-[var(--ot-text-muted)]'
                    }`}
                  >
                    {syncStatus === 'syncing'
                      ? 'Syncing…'
                      : syncStatus === 'error'
                        ? 'Issue'
                        : formatLastSync(lastSyncedAt)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncStatus === 'syncing'}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--ot-accent)] px-3 text-xs font-semibold text-[var(--ot-accent-fg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{syncStatus === 'syncing' ? 'Syncing…' : 'Sync now'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--ot-border)] px-3 text-xs font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/35 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <UserIcon className="h-3.5 w-3.5 text-[var(--ot-accent)]" aria-hidden="true" />
                  <span>Currently using local storage</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--ot-text-muted)]">
                  You have <strong className="text-[var(--ot-text)]">{ftoCount}</strong> FTO and{' '}
                  <strong className="text-[var(--ot-text)]">{cubeCount}</strong> 3x3 solves saved in this browser. Sign in with Google to merge and sync them across devices.
                </p>
              </div>

              <button
                type="button"
                data-testid="google-sign-in-button"
                onClick={onSignIn}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--ot-accent)] px-4 text-xs font-semibold text-[var(--ot-accent-fg)] hover:opacity-90 cursor-pointer"
              >
                <span>Sign in with Google</span>
              </button>
            </div>
          )}

          {syncError && (
            <p
              role="alert"
              className="rounded-lg border border-[var(--ot-danger)]/50 bg-[var(--ot-danger)]/10 px-3 py-2 text-[11px] text-[var(--ot-danger)]"
            >
              {syncError}
            </p>
          )}

          <div className="border-t border-[var(--ot-border)] pt-3.5">
            <p className="text-[11px] font-semibold text-[var(--ot-text-muted)] mb-2">
              Backup &amp; transfer
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenImport();
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/45 px-3 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Import solves</span>
              </button>
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/45 px-3 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export JSON</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
