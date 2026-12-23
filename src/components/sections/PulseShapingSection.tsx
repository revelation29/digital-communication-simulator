import {RotateCcw} from 'lucide-react';
import {
  MODULATION_SPECS,
  ROLL_OFF_PRESETS,
} from '../../data/communicationConcepts';
import type {ModulationScheme} from '../../types/simulator';
import {PulseResponsePreview} from '../common/PulseResponsePreview';

interface PulseShapingSectionProps {
  modulation: ModulationScheme;
  rollOff: number;
  onChangeRollOff: (value: number) => void;
  onSelectModulation: (scheme: ModulationScheme) => void;
}

export function PulseShapingSection({
  modulation,
  rollOff,
  onChangeRollOff,
  onSelectModulation,
}: PulseShapingSectionProps) {
  const bpskBw = 1 + rollOff;
  const qpskBw = (1 + rollOff) / 2;
  const activeBw = modulation === 'BPSK' ? bpskBw : qpskBw;
  const activeEfficiency = modulation === 'BPSK' ? 1 / (1 + rollOff) : 2 / (1 + rollOff);

  const sliderPercent = `${Math.min(100, Math.max(0, rollOff * 100))}%`;

  const bandCharacter =
    rollOff === 0
      ? 'Ideal brick-wall Nyquist filter (minimum theoretical bandwidth, infinite pulse tails)'
      : rollOff <= 0.35
        ? 'Tight spectral roll-off commonly used in satellite and cellular systems'
        : rollOff <= 0.65
          ? 'Balanced compromise between moderate excess bandwidth and fast side-lobe decay'
          : 'Wide transition band offering strong timing-jitter tolerance and rapid pulse damping';

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            Pulse Shaping &amp; Roll-Off Factor
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Adjust the roll-off factor (α) between 0 and 1 to examine how
            Raised-Cosine shaping trades occupied channel bandwidth against
            time-domain pulse decay.
          </p>
        </div>

        {/* Quick modulation switcher inline */}
        <div
          className="inline-flex items-center rounded-lg border border-line bg-surface p-1"
          role="group"
          aria-label="Compare modulation bandwidth"
        >
          {(['BPSK', 'QPSK'] as ModulationScheme[]).map((scheme) => (
            <button
              key={scheme}
              type="button"
              onClick={() => onSelectModulation(scheme)}
              className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                modulation === scheme
                  ? 'bg-accent text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {scheme}
            </button>
          ))}
        </div>
      </div>

      {/* Main Roll-Off Slider Control Panel */}
      <section className="rounded-xl border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <label
              htmlFor="roll-off-slider"
              className="font-display text-base font-semibold text-ink"
            >
              Roll-Off Factor (α)
            </label>
            <p className="mt-1 text-sm text-ink-muted">{bandCharacter}</p>
          </div>

          <div className="flex items-center gap-4">
            <span
              className="font-mono text-4xl font-semibold tabular-nums text-accent"
              aria-live="polite"
            >
              {rollOff.toFixed(2)}
            </span>
            <button
              type="button"
              onClick={() => onChangeRollOff(0.35)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink whitespace-nowrap shrink-0"
              title="Reset to default 0.35"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Precision slider track with dynamic fill */}
        <div className="mt-8">
          <div className="relative flex items-center">
            <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-accent"
                style={{width: sliderPercent}}
              />
            </div>
            <input
              id="roll-off-slider"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={rollOff}
              onChange={(e) => onChangeRollOff(parseFloat(e.target.value))}
              className="rf-slider relative z-10"
              aria-valuetext={`Roll-off factor ${rollOff.toFixed(2)}`}
            />
          </div>

          {/* Numeric tick marks */}
          <div className="mt-2 flex justify-between font-mono text-xs tabular-nums text-ink-subtle">
            <span>0.00</span>
            <span>0.25</span>
            <span>0.50</span>
            <span>0.75</span>
            <span>1.00</span>
          </div>
        </div>

        {/* Preset buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
          <span className="mr-1 text-xs font-medium text-ink-subtle">
            Standard presets:
          </span>
          {ROLL_OFF_PRESETS.map((preset) => {
            const isSelected = Math.abs(rollOff - preset.value) < 0.005;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeRollOff(preset.value)}
                className={`rounded-lg border px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'border-accent bg-accent-soft font-medium text-accent'
                    : 'border-line bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
                }`}
              >
                <span className="font-mono tabular-nums">{preset.label}</span>
                <span className="ml-1.5 hidden text-ink-subtle sm:inline">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Theoretical Bandwidth Comparison Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-subtle">
            Active Scheme Bandwidth
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {activeBw.toFixed(2)}{' '}
            <span className="text-sm font-normal text-ink-subtle">Rb</span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {modulation} ({MODULATION_SPECS[modulation].symbolRateFactor})
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-subtle">
            Excess Bandwidth
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent">
            {(rollOff * 100).toFixed(0)}%
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Above Nyquist minimum (α × 100%)
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-subtle">
            Spectral Efficiency ({modulation})
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {activeEfficiency.toFixed(2)}{' '}
            <span className="text-sm font-normal text-ink-subtle">b/s/Hz</span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            η = k / (1 + α)
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-subtle">
            BPSK vs QPSK Bandwidth
          </p>
          <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">
            {bpskBw.toFixed(2)} vs {qpskBw.toFixed(2)}{' '}
            <span className="text-xs font-normal text-ink-subtle">Rb</span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            QPSK saves 50% passband width
          </p>
        </div>
      </section>

      {/* Theoretical Raised-Cosine Curves Preview */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-ink">
            Theoretical Filter Response Preview
          </h2>
          <span className="text-xs text-ink-subtle">
            Analytical Raised-Cosine reference · Full TX/RX waveform simulation
            planned for later stages
          </span>
        </div>

        <PulseResponsePreview rollOff={rollOff} />
      </section>
    </div>
  );
}
