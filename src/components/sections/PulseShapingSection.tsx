import {useEffect, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {
  BIT_RATE_PRESETS,
  MODULATION_COLORS,
  MODULATION_SCHEMES,
  MODULATION_SPECS,
  ROLL_OFF_PRESETS,
} from '../../data/communicationConcepts';
import type {ModulationScheme} from '../../types/simulator';
import {
  calculateBandwidth,
  calculatePulseShapingMetrics,
  calculateSymbolRate,
  formatNumericValue,
  formatScaledBandwidth,
  getBitsPerSymbol,
  normalizeRollOff,
} from '../../utils/pulseShaping';
import {PulseResponsePreview} from '../common/PulseResponsePreview';
import {DataVisualizationPanel} from '../pulseShaping/DataVisualizationPanel';

interface PulseShapingSectionProps {
  modulation: ModulationScheme;
  rollOff: number;
  bitRateBps: number;
  onChangeRollOff: (value: number) => void;
  onChangeBitRate: (bps: number) => void;
  onSelectModulation: (scheme: ModulationScheme) => void;
}

const DEFAULT_ROLL_OFF = 0.3;
const DEFAULT_BIT_RATE = 10000;

export function PulseShapingSection({
  modulation,
  rollOff,
  bitRateBps,
  onChangeRollOff,
  onChangeBitRate,
  onSelectModulation,
}: PulseShapingSectionProps) {
  const [bitRateInput, setBitRateInput] = useState<string>(String(bitRateBps));
  const [bitRateError, setBitRateError] = useState<string | null>(null);

  useEffect(() => {
    setBitRateInput(String(bitRateBps));
    setBitRateError(null);
  }, [bitRateBps]);

  const metrics = calculatePulseShapingMetrics(
    bitRateBps,
    rollOff,
    modulation,
  );
  const sliderPercent = `${Math.min(100, Math.max(0, metrics.rollOff * 100))}%`;

  const handleBitRateInputChange = (raw: string) => {
    setBitRateInput(raw);
    if (raw.trim() === '') {
      setBitRateError('Enter a positive bit rate in bps.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setBitRateError('Bit rate must be greater than 0 bps.');
      return;
    }
    if (parsed > 1e9) {
      setBitRateError('Enter a value up to 1,000,000,000 bps (1 Gbps).');
      return;
    }
    setBitRateError(null);
    onChangeBitRate(parsed);
  };

  const handlePresetBitRate = (bps: number) => {
    setBitRateInput(String(bps));
    setBitRateError(null);
    onChangeBitRate(bps);
  };

  const handleResetControls = () => {
    onChangeRollOff(DEFAULT_ROLL_OFF);
    handlePresetBitRate(DEFAULT_BIT_RATE);
  };

  const bandCharacter =
    metrics.rollOff === 0
      ? 'Ideal brick-wall Nyquist filter (minimum theoretical bandwidth, slowest pulse decay)'
      : metrics.rollOff <= 0.3
        ? 'Tight spectral roll-off commonly used in satellite and cellular systems'
        : metrics.rollOff <= 0.6
          ? 'Balanced compromise between moderate excess bandwidth and faster side-lobe decay'
          : 'Wide transition band offering strong timing-jitter tolerance and extra occupied bandwidth';

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            Pulse Shaping &amp; Bandwidth Calculation
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Adjust the roll-off factor (α) in 0.1 steps and input bit rate (Rb)
            to calculate symbol rate and estimated transmission bandwidth using{' '}
            <span className="font-mono text-ink">B = (1 + α) × Rs</span>.
          </p>
        </div>

        {/* Quick modulation switcher inline */}
        <div
          className="inline-flex flex-wrap items-center rounded-lg border border-line bg-surface p-1"
          role="group"
          aria-label="Select modulation scheme for bandwidth calculation"
        >
          {MODULATION_SCHEMES.map((scheme) => (
            <button
              key={scheme}
              type="button"
              onClick={() => onSelectModulation(scheme)}
              className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                modulation === scheme
                  ? 'text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
              style={
                modulation === scheme
                  ? {backgroundColor: MODULATION_COLORS[scheme]}
                  : undefined
              }
            >
              {scheme}
            </button>
          ))}
        </div>
      </div>

      {/* Input Controls: Roll-Off Slider + Bit Rate Input */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Roll-Off Factor Slider Panel */}
        <div className="rounded-xl border border-line bg-surface p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <label
                htmlFor="roll-off-slider"
                className="font-display text-base font-semibold text-ink"
              >
                Roll-Off Factor (α)
              </label>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {bandCharacter}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span
                className="font-mono text-3xl font-semibold tabular-nums text-accent"
                aria-live="polite"
              >
                {metrics.rollOff.toFixed(1)}
              </span>
              <button
                type="button"
                onClick={handleResetControls}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink whitespace-nowrap shrink-0"
                title="Reset α to 0.3 and Rb to 10,000 bps"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* Slider track with 0.1 increments */}
          <div className="mt-7">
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
                step={0.1}
                value={metrics.rollOff}
                onChange={(e) =>
                  onChangeRollOff(normalizeRollOff(parseFloat(e.target.value)))
                }
                className="rf-slider relative z-10"
                aria-valuetext={`Roll-off factor ${metrics.rollOff.toFixed(1)}`}
              />
            </div>

            {/* Numeric tick marks aligned to 0.1 increments */}
            <div className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-ink-subtle">
              <span>0.0</span>
              <span>0.2</span>
              <span>0.4</span>
              <span>0.6</span>
              <span>0.8</span>
              <span>1.0</span>
            </div>
          </div>

          {/* Preset buttons */}
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="mr-1 text-xs font-medium text-ink-subtle">
              Presets:
            </span>
            {ROLL_OFF_PRESETS.map((preset) => {
              const isSelected = Math.abs(metrics.rollOff - preset.value) < 0.01;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChangeRollOff(preset.value)}
                  title={preset.description}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'border-accent bg-accent-soft font-medium text-accent'
                      : 'border-line bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bit Rate Input Panel */}
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-6 lg:col-span-5">
          <div>
            <label
              htmlFor="bit-rate-input"
              className="font-display text-base font-semibold text-ink"
            >
              Bit Rate (Rb)
            </label>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Enter the source binary data rate in bits per second (bps). Held
              constant when comparing all modulation schemes.
            </p>

            <div className="mt-5">
              <div className="flex items-center rounded-lg border border-line bg-surface focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
                <input
                  id="bit-rate-input"
                  type="number"
                  min={1}
                  max={1000000000}
                  step="any"
                  value={bitRateInput}
                  onChange={(e) => handleBitRateInputChange(e.target.value)}
                  className="w-full bg-transparent px-3.5 py-2.5 font-mono text-lg font-semibold tabular-nums text-ink focus:outline-none"
                  placeholder="10000"
                  aria-describedby={bitRateError ? 'bit-rate-error' : undefined}
                />
                <span className="border-l border-line px-3 py-2.5 font-mono text-xs font-medium text-ink-subtle whitespace-nowrap">
                  bps
                </span>
              </div>

              {bitRateError ? (
                <p
                  id="bit-rate-error"
                  className="mt-2 text-xs text-red-700"
                  role="alert"
                >
                  {bitRateError}
                </p>
              ) : (
                <p className="mt-2 text-xs text-ink-subtle">
                  Equivalent rate:{' '}
                  <span className="font-mono tabular-nums text-ink-muted">
                    {formatScaledBandwidth(metrics.bitRateBps).replace(
                      'Hz',
                      'bps',
                    )}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="mr-1 text-xs font-medium text-ink-subtle">
              Quick rates:
            </span>
            {BIT_RATE_PRESETS.map((preset) => {
              const isSelected = bitRateBps === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handlePresetBitRate(preset.value)}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'border-accent bg-accent-soft font-medium text-accent'
                      : 'border-line bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Required Calculated Results Grid (6 explicit metrics) */}
      <section aria-label="Pulse-shaping calculation results">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Selected Modulation
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-ink">
              {metrics.modulation}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {MODULATION_SPECS[metrics.modulation].fullName}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Roll-Off Factor (α)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent">
              {metrics.rollOff.toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Excess bandwidth: {metrics.excessBandwidthPercent.toFixed(0)}%
              above Nyquist
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Input Bit Rate (Rb)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {formatNumericValue(metrics.bitRateBps, 0)}{' '}
              <span className="text-sm font-normal text-ink-subtle">bps</span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {formatScaledBandwidth(metrics.bitRateBps).replace('Hz', 'bps')}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Bits per Symbol (k)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {metrics.bitsPerSymbol}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {MODULATION_SPECS[metrics.modulation].symbolRateFactor}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Calculated Symbol Rate (Rs)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {formatNumericValue(metrics.symbolRate, 2)}{' '}
              <span className="text-sm font-normal text-ink-subtle">
                sym/s
              </span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Equal to {formatNumericValue(metrics.bitRateBps, 0)} /{' '}
              {metrics.bitsPerSymbol}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Estimated Bandwidth (B)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent">
              {formatNumericValue(metrics.bandwidthHz, 2)}{' '}
              <span className="text-sm font-normal text-ink-subtle">Hz</span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {formatScaledBandwidth(metrics.bandwidthHz)} · (1 +{' '}
              {metrics.rollOff.toFixed(1)}) ×{' '}
              {formatNumericValue(metrics.symbolRate, 2)}
            </p>
          </div>
        </div>
      </section>

      {/* Dynamic Side-by-Side Comparison Table */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-ink">
            Dynamic Modulation Bandwidth Comparison
          </h2>
          <span className="font-mono text-xs tabular-nums text-ink-subtle">
            Rb = {formatNumericValue(metrics.bitRateBps, 0)} bps · α ={' '}
            {metrics.rollOff.toFixed(1)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                <th className="py-2.5 pr-4">Modulation</th>
                <th className="py-2.5 pr-4 text-right">Bits / Symbol (k)</th>
                <th className="py-2.5 pr-4 text-right">Symbol Rate (Rs)</th>
                <th className="py-2.5 pr-4 text-right">Min BW (α = 0)</th>
                <th className="py-2.5 pr-4 text-right">Est. Bandwidth (B)</th>
                <th className="py-2.5 text-right">Spectral Efficiency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
              {MODULATION_SCHEMES.map((scheme) => {
                const isSelected = modulation === scheme;
                const k = getBitsPerSymbol(scheme);
                const rs = calculateSymbolRate(metrics.bitRateBps, scheme);
                const bw = calculateBandwidth(rs, metrics.rollOff);
                const eta = k / (1 + metrics.rollOff);
                const schemeColor = MODULATION_COLORS[scheme];

                return (
                  <tr
                    key={scheme}
                    onClick={() => onSelectModulation(scheme)}
                    className="cursor-pointer transition-colors hover:bg-canvas/70"
                    style={
                      isSelected
                        ? {backgroundColor: `${schemeColor}12`}
                        : undefined
                    }
                  >
                    <td className="py-3 pr-4 font-display font-sans font-semibold text-ink">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{backgroundColor: schemeColor}}
                          aria-hidden="true"
                        />
                        {scheme}
                      </span>
                      {isSelected && (
                        <span
                          className="ml-2 font-sans text-xs font-normal"
                          style={{color: schemeColor}}
                        >
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right">{k}</td>
                    <td className="py-3 pr-4 text-right">
                      {formatNumericValue(rs, 2)} sym/s
                    </td>
                    <td className="py-3 pr-4 text-right text-ink-muted">
                      {formatNumericValue(rs, 2)} Hz
                    </td>
                    <td className="py-3 pr-4 text-right font-semibold">
                      {formatNumericValue(bw, 2)} Hz
                    </td>
                    <td className="py-3 text-right text-ink-muted">
                      {eta.toFixed(2)} b/s/Hz
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Step 4: Data Visualization (Bandwidth & Spectral Efficiency for α = 0, 0.25, 0.5, 0.75, 1) */}
      <DataVisualizationPanel
        bitRateBps={metrics.bitRateBps}
        rollOff={metrics.rollOff}
        activeModulation={modulation}
      />

      {/* How Increasing α Increases Bandwidth Explanation */}
      <article className="rounded-xl border border-line bg-surface p-6">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <h3 className="font-display text-base font-semibold text-ink">
              How Increasing α Increases Bandwidth
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
              Transmission bandwidth follows the linear relationship{' '}
              <span className="font-mono font-medium text-ink">
                B = (1 + α) × Rs
              </span>
              . At <span className="font-mono text-ink">α = 0</span>, the filter
              uses the theoretical minimum Nyquist bandwidth{' '}
              <span className="font-mono text-ink">B = Rs</span>. As{' '}
              <span className="font-mono text-ink">α</span> rises toward{' '}
              <span className="font-mono text-ink">1.0</span>, the filter
              replaces its abrupt spectral cutoff with a wider cosine transition
              band. Each <span className="font-mono text-ink">+0.1</span> step
              adds <span className="font-mono text-ink">10%</span> excess
              bandwidth—doubling the occupied channel width at{' '}
              <span className="font-mono text-ink">α = 1.0</span>—in exchange
              for faster pulse decay in time and lower sensitivity to symbol
              timing errors.
            </p>
          </div>

          <dl className="grid gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div>
              <dt className="text-xs text-ink-subtle">Excess bandwidth now</dt>
              <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-ink">
                +{formatNumericValue(metrics.excessBandwidthHz, 2)} Hz
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-subtle">
                Bandwidth saved vs. BPSK
              </dt>
              <dd
                className="mt-0.5 font-mono text-base font-semibold tabular-nums"
                style={{color: MODULATION_COLORS[metrics.modulation]}}
              >
                {formatNumericValue(
                  metrics.bpskBandwidthHz - metrics.bandwidthHz,
                  2,
                )}{' '}
                Hz (
                {Math.round(
                  (1 - 1 / metrics.bitsPerSymbol) * 100,
                )}
                %)
              </dd>
            </div>
          </dl>
        </div>
      </article>

      {/* Theoretical Raised-Cosine Curves Preview */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-ink">
            Theoretical Filter Response Preview
          </h2>
          <span className="text-xs text-ink-subtle">
            Analytical Raised-Cosine reference curves across α ∈ [0, 1]
          </span>
        </div>

        <PulseResponsePreview rollOff={metrics.rollOff} />
      </section>
    </div>
  );
}
