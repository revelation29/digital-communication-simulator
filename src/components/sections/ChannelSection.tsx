import {useState} from 'react';
import {RefreshCw, Shuffle} from 'lucide-react';
import {
  MODULATION_COLORS,
  MODULATION_SCHEMES,
} from '../../data/communicationConcepts';
import type {
  AwgnChannelSummary,
  ModulationScheme,
} from '../../types/simulator';
import {formatSigned} from '../../utils/modulation';
import {AwgnConstellationPair} from '../channel/AwgnConstellationPair';

interface ChannelSectionProps {
  modulation: ModulationScheme;
  snrDb: number;
  bitLength: number;
  awgnResult: AwgnChannelSummary | null;
  onSelectModulation: (scheme: ModulationScheme) => void;
  onChangeSnrDb: (snrDb: number) => void;
  onRegenerateNoise: () => void;
  onChangeBitLength: (length: number) => void;
  onGenerateBits: () => void;
}

const SNR_PRESETS = [-2, 0, 4, 8, 12, 18];
const BATCH_OPTIONS = [12, 24, 48, 72];

export function ChannelSection({
  modulation,
  snrDb,
  bitLength,
  awgnResult,
  onSelectModulation,
  onChangeSnrDb,
  onRegenerateNoise,
  onChangeBitLength,
  onGenerateBits,
}: ChannelSectionProps) {
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);

  const hasSamples = Boolean(awgnResult && awgnResult.samples.length > 0);
  const snrPercent = `${Math.min(100, Math.max(0, ((snrDb + 5) / 25) * 100))}%`;

  const noiseLevelNote =
    snrDb <= 0
      ? 'Severe noise: received symbols scatter widely across constellation boundaries.'
      : snrDb <= 6
        ? 'Moderate-high noise: clear circular Gaussian dispersion around each ideal symbol.'
        : snrDb <= 12
          ? 'Typical operating SNR: noise clouds tighten noticeably around ideal points.'
          : 'High SNR: received symbols cluster closely near transmitted coordinates.';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            AWGN Channel Simulation
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Inject calibrated Additive White Gaussian Noise generated via the
            Box-Muller transform into the transmitted {modulation} symbols and
            observe how Signal-to-Noise Ratio shapes the received constellation.
          </p>
        </div>

        {/* Quick modulation switcher */}
        <div
          className="inline-flex flex-wrap items-center rounded-lg border border-line bg-surface p-1"
          role="group"
          aria-label="Select modulation scheme for AWGN channel"
        >
          {MODULATION_SCHEMES.map((scheme) => (
            <button
              key={scheme}
              type="button"
              onClick={() => {
                setHighlightedIndex(null);
                onSelectModulation(scheme);
              }}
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

      {/* SNR Slider & Channel Controls Panel */}
      <section className="rounded-xl border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <label
              htmlFor="snr-slider"
              className="font-display text-base font-semibold text-ink"
            >
              Signal-to-Noise Ratio (SNR)
            </label>
            <p className="mt-1 text-sm text-ink-muted">{noiseLevelNote}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className="font-mono text-3xl font-semibold tabular-nums text-accent"
              aria-live="polite"
            >
              {snrDb >= 0 ? `+${snrDb.toFixed(1)}` : snrDb.toFixed(1)}{' '}
              <span className="text-base font-normal text-ink-subtle">dB</span>
            </span>

            <button
              type="button"
              onClick={onRegenerateNoise}
              disabled={!hasSamples}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-canvas whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate Noise
            </button>

            <button
              type="button"
              onClick={() => {
                setHighlightedIndex(null);
                onGenerateBits();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <Shuffle className="h-3.5 w-3.5" />
              New Random Bits
            </button>
          </div>
        </div>

        {/* Precision SNR Slider (-5 dB to +20 dB, step 0.5 dB) */}
        <div className="mt-7">
          <div className="relative flex items-center">
            <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-accent"
                style={{width: snrPercent}}
              />
            </div>
            <input
              id="snr-slider"
              type="range"
              min={-5}
              max={20}
              step={0.5}
              value={snrDb}
              onChange={(e) => onChangeSnrDb(parseFloat(e.target.value))}
              className="rf-slider relative z-10"
              aria-valuetext={`SNR ${snrDb.toFixed(1)} decibels`}
            />
          </div>

          <div className="mt-2 flex justify-between font-mono text-xs tabular-nums text-ink-subtle">
            <span>-5 dB</span>
            <span>0 dB</span>
            <span>+5 dB</span>
            <span>+10 dB</span>
            <span>+15 dB</span>
            <span>+20 dB</span>
          </div>
        </div>

        {/* SNR Presets & Symbol Batch Selector */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-medium text-ink-subtle">
              SNR presets:
            </span>
            {SNR_PRESETS.map((preset) => {
              const isSelected = Math.abs(snrDb - preset) < 0.01;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeSnrDb(preset)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'border-accent bg-accent-soft font-medium text-accent'
                      : 'border-line bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
                  }`}
                >
                  {preset > 0 ? `+${preset}` : preset} dB
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-subtle">
              Bit batch:
            </span>
            <div
              className="inline-flex items-center gap-1 rounded-lg bg-canvas p-1"
              role="group"
              aria-label="Number of bits transmitted through AWGN channel"
            >
              {BATCH_OPTIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    setHighlightedIndex(null);
                    onChangeBitLength(count);
                  }}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                    bitLength === count
                      ? 'bg-surface font-semibold text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Empty State if Modulation Bits Were Reset */}
      {!hasSamples || !awgnResult ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-12 text-center">
          <h2 className="font-display text-base font-semibold text-ink">
            No Transmitted Symbols Available
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            Generate a random binary sequence to modulate {modulation} symbols
            and pass them through the AWGN channel.
          </p>
          <button
            type="button"
            onClick={onGenerateBits}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
          >
            <Shuffle className="h-4 w-4" />
            Generate Random Bits
          </button>
        </section>
      ) : (
        <>
          {/* Channel Parameter Metrics Strip */}
          <section
            aria-label="AWGN channel statistics"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-subtle">
                Modulation &amp; Symbols
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
                {awgnResult.samples.length}{' '}
                <span className="text-sm font-normal text-ink-subtle">
                  {modulation}
                </span>
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Normalized unit energy (Es = 1)
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-subtle">
                Linear SNR (Es / N₀)
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent">
                {awgnResult.snrLinear >= 100
                  ? awgnResult.snrLinear.toFixed(1)
                  : awgnResult.snrLinear.toFixed(2)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                10^({awgnResult.snrDb.toFixed(1)} / 10)
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-subtle">
                Noise Variance (N₀)
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
                {awgnResult.noisePowerN0.toFixed(4)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Sample avg |n|² = {awgnResult.measuredMeanNoisePower.toFixed(4)}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-subtle">
                Noise Std. Dev. (σ / axis)
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
                {awgnResult.noiseStdDevPerAxis.toFixed(4)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                σ = √(N₀ / 2) on I and Q
              </p>
            </div>
          </section>

          {/* Side-by-Side Constellation Diagrams */}
          <AwgnConstellationPair
            scheme={modulation}
            samples={awgnResult.samples}
            snrDb={awgnResult.snrDb}
            showVectors={showVectors}
            onToggleVectors={setShowVectors}
            highlightedIndex={highlightedIndex}
            onHighlightIndex={setHighlightedIndex}
          />

          {/* Transmitted vs. Noisy Received Symbols Table */}
          <section className="rounded-xl border border-line bg-surface p-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-ink">
                Transmitted vs. Noisy Received Symbols
              </h2>
              <span className="text-xs text-ink-subtle">
                Hover or click a row to highlight the symbol on the received
                constellation
              </span>
            </div>

            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-surface">
                  <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                    <th className="py-2.5 pr-3">#</th>
                    <th className="py-2.5 pr-3">
                      {modulation === 'BPSK' ? 'Bit' : 'Bits'}
                    </th>
                    <th className="py-2.5 pr-4 text-right">
                      Transmitted s (I, Q)
                    </th>
                    <th className="py-2.5 pr-4 text-right">
                      AWGN Noise n (nI, nQ)
                    </th>
                    <th className="py-2.5 pr-4 text-right">
                      Received r = s + n
                    </th>
                    <th className="py-2.5 text-right">|n|</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
                  {awgnResult.samples.map((sample) => {
                    const isHighlighted = highlightedIndex === sample.index;
                    return (
                      <tr
                        key={sample.index}
                        onMouseEnter={() => setHighlightedIndex(sample.index)}
                        onMouseLeave={() => setHighlightedIndex(null)}
                        onClick={() =>
                          setHighlightedIndex(
                            isHighlighted ? null : sample.index,
                          )
                        }
                        className={`cursor-pointer transition-colors ${
                          isHighlighted
                            ? 'bg-accent-soft'
                            : 'hover:bg-canvas/70'
                        }`}
                      >
                        <td className="py-2 pr-3 text-xs text-ink-subtle">
                          S{sample.index}
                        </td>
                        <td className="py-2 pr-3 font-semibold">
                          {sample.bits}
                        </td>
                        <td className="py-2 pr-4 text-right whitespace-nowrap">
                          ({formatSigned(sample.txI, 3)},{' '}
                          {formatSigned(sample.txQ, 3)})
                        </td>
                        <td className="py-2 pr-4 text-right whitespace-nowrap text-ink-muted">
                          ({formatSigned(sample.noiseI, 3)},{' '}
                          {formatSigned(sample.noiseQ, 3)})
                        </td>
                        <td className="py-2 pr-4 text-right whitespace-nowrap font-semibold text-accent">
                          ({formatSigned(sample.rxI, 3)},{' '}
                          {formatSigned(sample.rxQ, 3)})
                        </td>
                        <td className="py-2 text-right text-ink-muted">
                          {sample.noiseMagnitude.toFixed(3)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Mathematical Model Explanation */}
          <section className="rounded-xl border border-line bg-surface p-6">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <h2 className="font-display text-base font-semibold text-ink">
                  Box-Muller Gaussian Noise Model
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Each symbol receives independent zero-mean Gaussian noise
                  generated from uniform random values{' '}
                  <span className="font-mono text-ink">U₁, U₂ ∈ (0, 1)</span>{' '}
                  using the Box-Muller transform, scaled by per-axis standard
                  deviation{' '}
                  <span className="font-mono text-ink">σ = √(N₀ / 2)</span> so
                  that total complex noise power equals{' '}
                  <span className="font-mono text-ink">N₀ = 1 / 10^(SNR/10)</span>.
                </p>
              </div>
              <div className="space-y-1.5 border-t border-line pt-4 font-mono text-xs text-ink lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <p>zI = √(-2 ln U₁) · cos(2π U₂)</p>
                <p>zQ = √(-2 ln U₁) · sin(2π U₂)</p>
                <p className="pt-1 text-accent">
                  r = (sI + σ·zI) + j(sQ + σ·zQ)
                </p>
              </div>
            </div>
            <p className="mt-4 border-t border-line pt-3 text-xs text-ink-subtle">
              Unit symbol energy (Es = 1) applies uniformly across BPSK, QPSK,
              8-PSK, and 16-QAM so SNR maps identically to noise variance.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
