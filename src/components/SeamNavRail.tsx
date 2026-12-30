import { motion } from 'framer-motion';
import { getOrbitViewsForEvent } from '../core/orbit';
import { AppView, PuzzleEvent } from '../types/app';

export const ORBIT_NAV_ITEMS: ReadonlyArray<{ id: AppView; label: string }> = [
  { id: 'timer', label: 'Timer' },
  { id: 'stats', label: 'Stats' },
  { id: 'trainer', label: 'Trainer' },
  { id: 'settings', label: 'Settings' },
];

export const SEAM_NAV_ITEMS: ReadonlyArray<{ id: AppView; label: string }> = [
  ...ORBIT_NAV_ITEMS,
];

interface SeamNavRailProps {
  activeView: AppView;
  activeEvent: PuzzleEvent;
  onSelectView: (view: AppView) => void;
}

/**
 * Compact bottom navigation rail with architectural underline active state.
 * Shows 4 tabs on FTO (Timer, Stats, Trainer, Settings) and 3 tabs on 3x3 (Trainer is FTO-only).
 */
export function SeamNavRail({
  activeView,
  activeEvent,
  onSelectView,
}: SeamNavRailProps) {
  const allowedViews = getOrbitViewsForEvent(activeEvent);
  const items = ORBIT_NAV_ITEMS.filter((item) => allowedViews.includes(item.id));

  const renderTab = (item: { id: AppView; label: string }) => {
    const isActive = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectView(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`relative min-h-[36px] rounded-md px-3.5 sm:px-4 text-xs font-medium tracking-[0.01em] whitespace-nowrap transition-colors cursor-pointer ${
          isActive
            ? 'text-[var(--ot-text)]'
            : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
        }`}
      >
        <span className="relative z-10">{item.label}</span>
        {isActive && (
          <motion.span
            layoutId="seam-active-indicator"
            transition={{ type: 'spring', stiffness: 480, damping: 36 }}
            aria-hidden="true"
            className="absolute inset-x-2.5 bottom-0.5 h-[2px] rounded-sm bg-[var(--ot-accent)]"
          />
        )}
      </button>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="relative z-30 mx-auto flex w-fit max-w-[96vw] items-center gap-0.5 rounded-lg border border-[var(--ot-border)] px-1.5 py-1 shadow-[0_10px_28px_-14px_rgba(0,0,0,0.65)]"
      style={{
        backgroundColor: 'var(--ot-surface-panel)',
      }}
    >
      {items.map(renderTab)}
    </nav>
  );
}
