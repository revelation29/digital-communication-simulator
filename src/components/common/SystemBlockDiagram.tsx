import {ArrowRight} from 'lucide-react';
import type {ModulationScheme, SectionId} from '../../types/simulator';

interface SystemBlockDiagramProps {
  modulation: ModulationScheme;
  rollOff: number;
  snrDb?: number;
  onNavigate: (section: SectionId) => void;
}

export function SystemBlockDiagram({
  modulation,
  rollOff,
  snrDb = 8,
  onNavigate,
}: SystemBlockDiagramProps) {
  const blocks: {
    id: SectionId;
    title: string;
    detail: string;
    interactive: boolean;
  }[] = [
    {
      id: 'modulation',
      title: 'Modulator',
      detail: `${modulation} mapping`,
      interactive: true,
    },
    {
      id: 'pulse-shaping',
      title: 'Pulse Shaping',
      detail: `Roll-off α = ${rollOff.toFixed(1)}`,
      interactive: true,
    },
    {
      id: 'channel',
      title: 'AWGN Channel',
      detail: `SNR = ${snrDb.toFixed(1)} dB`,
      interactive: true,
    },
    {
      id: 'receiver',
      title: 'Receiver',
      detail: `${modulation} demodulation`,
      interactive: true,
    },
    {
      id: 'performance',
      title: 'Performance',
      detail: 'Planned · Stage 4',
      interactive: false,
    },
  ];

  return (
    <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[680px] grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr] items-center gap-2">
        {blocks.map((block, index) => (
          <div key={block.id} className="contents">
            <button
              type="button"
              onClick={() => onNavigate(block.id)}
              className={`group flex flex-col justify-between rounded-lg border px-4 py-3.5 text-left transition-colors duration-150 ${
                block.interactive
                  ? 'border-accent/30 bg-accent-soft/60 hover:border-accent hover:bg-accent-soft'
                  : 'border-dashed border-slate-300 bg-canvas/70 hover:border-slate-400 hover:bg-surface'
              }`}
            >
              <span
                className={`text-xs font-medium ${
                  block.interactive ? 'text-accent' : 'text-ink-subtle'
                }`}
              >
                0{index + 1}
              </span>
              <span className="mt-1.5 font-display text-sm font-semibold text-ink">
                {block.title}
              </span>
              <span className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                {block.detail}
              </span>
            </button>

            {index < blocks.length - 1 && (
              <ArrowRight
                className="h-4 w-4 shrink-0 text-slate-400"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
