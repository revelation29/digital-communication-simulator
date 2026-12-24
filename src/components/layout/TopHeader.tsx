import {Menu} from 'lucide-react';
import {NAVIGATION_ITEMS} from '../../data/communicationConcepts';
import type {ModulationScheme, SectionId} from '../../types/simulator';

interface TopHeaderProps {
  activeSection: SectionId;
  modulation: ModulationScheme;
  rollOff: number;
  onOpenMobileMenu: () => void;
  onNavigate: (section: SectionId) => void;
}

export function TopHeader({
  activeSection,
  modulation,
  rollOff,
  onOpenMobileMenu,
  onNavigate,
}: TopHeaderProps) {
  const currentItem = NAVIGATION_ITEMS.find((item) => item.id === activeSection);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/95 px-4 backdrop-blur-sm sm:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-muted hover:bg-canvas hover:text-ink lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-ink-subtle sm:inline whitespace-nowrap shrink-0">
            Group 6
          </span>
          <span
            className="hidden text-slate-300 sm:inline shrink-0"
            aria-hidden="true"
          >
            /
          </span>
          <span className="truncate font-display text-[15px] font-semibold text-ink">
            {currentItem?.label ?? 'Overview'}
          </span>
        </div>
      </div>

      {/* Live selected modulation and roll-off factor readout */}
      <div className="flex items-center gap-3 text-xs sm:gap-5 sm:text-sm shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('modulation')}
          className="group flex items-center gap-1.5 whitespace-nowrap shrink-0 text-ink-muted transition-colors hover:text-accent"
          title="Change modulation scheme"
        >
          <span className="text-ink-subtle">Modulation</span>
          <span className="font-mono font-semibold tabular-nums text-ink group-hover:text-accent">
            {modulation}
          </span>
        </button>

        <span className="h-4 w-px bg-line shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onNavigate('pulse-shaping')}
          className="group flex items-center gap-1.5 whitespace-nowrap shrink-0 text-ink-muted transition-colors hover:text-accent"
          title="Adjust roll-off factor"
        >
          <span className="text-ink-subtle">Roll-off α</span>
          <span className="font-mono font-semibold tabular-nums text-accent">
            {rollOff.toFixed(1)}
          </span>
        </button>
      </div>
    </header>
  );
}
