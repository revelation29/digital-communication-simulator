import {
  Activity,
  BarChart3,
  BookOpen,
  Radio,
  Waves,
  X,
  Cpu,
} from 'lucide-react';
import type {ComponentType} from 'react';
import {NAVIGATION_ITEMS} from '../../data/communicationConcepts';
import type {ModulationScheme, SectionId} from '../../types/simulator';

interface SidebarProps {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  modulation: ModulationScheme;
  rollOff: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const SECTION_ICONS: Record<SectionId, ComponentType<{className?: string}>> = {
  overview: BookOpen,
  modulation: Radio,
  'pulse-shaping': Waves,
  channel: Activity,
  receiver: Cpu,
  performance: BarChart3,
};

export function Sidebar({
  activeSection,
  onSelectSection,
  modulation,
  rollOff,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (section: SectionId) => {
    onSelectSection(section);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Simulator navigation"
      >
        {/* Brand header */}
        <div className="flex items-start justify-between border-b border-line px-5 py-5">
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="block font-display text-[15px] font-semibold leading-snug tracking-tight text-ink">
              Digital Communication Simulator
            </span>
            <span className="mt-1 block text-xs text-ink-subtle">
              Group 6 · University Lab
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="ml-2 rounded-md p-1.5 text-ink-subtle hover:bg-canvas hover:text-ink lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-xs font-medium text-ink-subtle">
            Workspace Modules
          </p>
          <ul className="space-y-0.5">
            {NAVIGATION_ITEMS.map((item) => {
              const Icon = SECTION_ICONS[item.id];
              const isActive = activeSection === item.id;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors duration-150 ${
                      isActive
                        ? 'bg-accent-soft font-medium text-accent'
                        : 'font-normal text-ink-muted hover:bg-canvas hover:text-ink'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-accent'
                            : item.available
                              ? 'text-ink-subtle group-hover:text-ink'
                              : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate whitespace-nowrap">
                        {item.label}
                      </span>
                    </span>

                    {!item.available && (
                      <span className="shrink-0 text-[11px] text-slate-400">
                        Later
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Active configuration summary pinned cleanly at sidebar bottom */}
        <div className="border-t border-line px-5 py-4">
          <p className="text-xs font-medium text-ink-subtle">
            Active Configuration
          </p>
          <dl className="mt-2.5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-ink-subtle">Modulation</dt>
              <dd className="font-mono font-medium tabular-nums text-ink">
                {modulation}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-ink-subtle">Roll-off (α)</dt>
              <dd className="font-mono font-medium tabular-nums text-ink">
                {rollOff.toFixed(2)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-ink-subtle">Norm. Passband</dt>
              <dd className="font-mono font-medium tabular-nums text-ink">
                {(modulation === 'BPSK' ? 1 + rollOff : (1 + rollOff) / 2).toFixed(
                  2,
                )}{' '}
                Rb
              </dd>
            </div>
          </dl>
        </div>
      </aside>
    </>
  );
}
