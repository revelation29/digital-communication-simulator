import {useState} from 'react';
import {Check, Play, Shuffle} from 'lucide-react';
import {
  MODULATION_COLORS,
  MODULATION_SCHEMES,
} from '../../data/communicationConcepts';
import type {
  BerMetrics,
  BerSweepSummary,
  EbN0SweepSummary,
  ModulationScheme,
  ReceiverSummary,
} from '../../types/simulator';
import {formatBerPercent, formatBerValue} from '../../utils/ber';
import {
  THEORY_FORMULA_SUMMARY,
  formatErrorRateWithBound,
  formatTheoryRate,
} from '../../utils/theoretical';
import {BerChart} from '../performance/BerChart';
import {TheoryVsSimChart} from '../performance/TheoryVsSimChart';

interface PerformanceSectionProps {
  modulation: ModulationScheme;
  receiverResult: ReceiverSummary | null;
  currentBer: BerMetrics | null;
  receiverStale: boolean;
  bitsPerSweepPoint: number;
  berSweep: BerSweepSummary;
  bitsPerEbN0Point: number;
  ebN0Sweep: EbN0SweepSummary;
  onChangeBitsPerSweepPoint: (count: number) => void;
  onRunBerSimulation: () => void;
  onChangeBitsPerEbN0Point: (count: number) => void;
  onRunEbN0Simulation: () => void;
  onGenerateAndAnalyze: () => void;
}

const SWEEP_BIT_OPTIONS = [2400, 6000, 12000, 24000];

function formatUpperBound(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—';
  if (value >= 1e-6) {
    return value.toFixed(6).replace(/\.?0+$/, '');
  }
  return value.toExponential(2);
}

export function PerformanceSection({
  modulation,
  receiverResult,
  currentBer,
  receiverStale,
  bitsPerSweepPoint,
  berSweep,
  bitsPerEbN0Point,
  ebN0Sweep,
  onChangeBitsPerSweepPoint,
  onRunBerSimulation,
  onChangeBitsPerEbN0Point,
  onRunEbN0Simulation,
  onGenerateAndAnalyze,
}: PerformanceSectionProps) {
  const [visibleSchemes, setVisibleSchemes] = useState<
    Record<ModulationScheme, boolean>
  >({
    BPSK: true,
    QPSK: true,
    '8-PSK': true,
    '16-QAM': true,
  });
  const [comparisonTab, setComparisonTab] = useState<'ber' | 'ser'>('ber');

  const toggleScheme = (scheme: ModulationScheme) => {
    setVisibleSchemes((prev) => ({...prev, [scheme]: !prev[scheme]}));
  };

  const hasCurrentRun = Boolean(
    receiverResult && currentBer && currentBer.totalBits > 0,
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            Performance Analysis &amp; Bit Error Rate (BER)
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Measure actual bit error rate by comparing transmitted and recovered
            bits using{' '}
            <span className="font-mono text-ink">
              BER = Incorrect Bits / Total Transmitted Bits
            </span>
            , then evaluate BPSK, QPSK, 8-PSK, and 16-QAM across SNR values
            from 0 to 18 dB.
          </p>
        </div>
      </div>

      {/* Section A: Single-Run Receiver BER Analysis */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Current Receiver Run BER
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {hasCurrentRun && receiverResult
                ? `${receiverResult.scheme} at ${receiverResult.snrDb.toFixed(1)} dB channel SNR${
                    receiverStale ? ' (channel changed — re-demodulate in Receiver to refresh)' : ''
                  }`
                : 'No receiver output yet.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateAndAnalyze}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-canvas whitespace-nowrap shrink-0"
          >
            <Shuffle className="h-3.5 w-3.5" />
            New Bit Run &amp; Demodulate
          </button>
        </div>

        {!hasCurrentRun || !currentBer || !receiverResult ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-10 text-center">
            <p className="text-sm text-ink-muted">
              Generate bits and demodulate in the Receiver tab—or click{' '}
              <strong className="font-semibold text-ink">
                New Bit Run &amp; Demodulate
              </strong>{' '}
              above—to compute the single-run BER breakdown.
            </p>
          </div>
        ) : (
          <>
            {/* 5 Required BER Metrics */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="text-xs font-medium text-ink-subtle">
                  Total Transmitted Bits
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
                  {currentBer.totalBits}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {receiverResult.scheme} stream
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="text-xs font-medium text-ink-subtle">
                  Correctly Received
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-qpsk">
                  {currentBer.correctBits}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Matching Tx bits
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="text-xs font-medium text-ink-subtle">
                  Incorrectly Received
                </p>
                <p
                  className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
                    currentBer.incorrectBits > 0 ? 'text-red-700' : 'text-ink'
                  }`}
                >
                  {currentBer.incorrectBits}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {currentBer.incorrectBits === 0
                    ? 'Zero errors'
                    : 'Bit mismatches'}
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="text-xs font-medium text-ink-subtle">
                  BER Value
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent">
                  {formatBerValue(currentBer.ber)}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {currentBer.incorrectBits} / {currentBer.totalBits}
                </p>
              </div>

              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="text-xs font-medium text-ink-subtle">
                  BER Percentage
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
                  {formatBerPercent(currentBer.berPercent)}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  BER × 100%
                </p>
              </div>
            </div>

            {/* Highlighted Bit Position Comparison */}
            <div className="rounded-xl border border-line bg-surface p-6">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-ink">
                  Bit-by-Bit Error Highlight ({modulation} ·{' '}
                  {receiverResult.snrDb.toFixed(1)} dB)
                </h3>
                <span className="text-xs text-ink-subtle">
                  {currentBer.errorPositions.length === 0
                    ? 'No bit errors (BER = 0)'
                    : `Incorrect positions: ${currentBer.errorPositions.join(', ')}`}
                </span>
              </div>

              <div className="overflow-x-auto pb-1">
                <div className="flex min-w-max gap-1.5">
                  <div className="flex flex-col justify-between pr-3 text-xs font-medium text-ink-subtle">
                    <span className="flex h-5 items-center">Bit #</span>
                    <span className="flex h-7 items-center">Tx</span>
                    <span className="flex h-7 items-center">Rx</span>
                    <span className="flex h-5 items-center">Result</span>
                  </div>

                  {receiverResult.bitComparisons.map((item) => (
                    <div
                      key={item.bitIndex}
                      className={`flex w-8 flex-col items-center gap-1 rounded px-0.5 py-0.5 ${
                        item.differs ? 'bg-red-50' : ''
                      }`}
                    >
                      <span className="flex h-5 items-center font-mono text-[10px] tabular-nums text-ink-subtle">
                        {item.bitIndex}
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded border border-line bg-surface font-mono text-xs font-semibold tabular-nums text-ink">
                        {item.transmitted}
                      </span>
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded border font-mono text-xs font-semibold tabular-nums ${
                          item.differs
                            ? 'border-red-400 bg-red-100 text-red-800'
                            : 'border-emerald-300/70 bg-emerald-50 text-emerald-900'
                        }`}
                      >
                        {item.recovered}
                      </span>
                      <span
                        className={`flex h-5 items-center font-mono text-[11px] font-semibold ${
                          item.differs ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {item.differs ? '≠' : <Check className="h-3 w-3" />}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* BER Measurement Reliability Subsection */}
            <div className="rounded-xl border border-line bg-surface p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-ink">
                  BER Measurement Reliability
                </h3>
                <span className="font-mono text-xs text-ink-subtle">
                  Measured BER = Number of bit errors / Total transmitted bits
                </span>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-line bg-canvas/70 p-4">
                  <p className="text-xs font-medium text-ink-subtle">
                    Total Transmitted Bits (N)
                  </p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                    {currentBer.totalBits.toLocaleString('en-US')}
                  </p>
                </div>

                <div className="rounded-lg border border-line bg-canvas/70 p-4">
                  <p className="text-xs font-medium text-ink-subtle">
                    Detected Bit Errors
                  </p>
                  <p
                    className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                      currentBer.incorrectBits > 0 ? 'text-red-700' : 'text-ink'
                    }`}
                  >
                    {currentBer.incorrectBits.toLocaleString('en-US')}
                  </p>
                </div>

                <div className="rounded-lg border border-line bg-canvas/70 p-4">
                  <p className="text-xs font-medium text-ink-subtle">
                    Approx. 95% Upper Bound (3/N)
                  </p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-accent">
                    {currentBer.incorrectBits === 0
                      ? formatUpperBound(3 / currentBer.totalBits)
                      : `3/N = ${formatUpperBound(3 / currentBer.totalBits)}`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-subtle">
                    {currentBer.incorrectBits === 0
                      ? `Rule of three: 3 / ${currentBer.totalBits.toLocaleString('en-US')}`
                      : 'Zero-error sensitivity limit for this N'}
                  </p>
                </div>
              </div>

              {currentBer.incorrectBits === 0 ? (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/75 p-4 text-xs leading-relaxed text-amber-900">
                  <p className="font-medium">
                    A measured BER of zero does not mean that the true BER is
                    zero. It means that no errors were observed in the tested
                    sample.
                  </p>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-amber-950">
                    Measured BER = 0 · Approximate 95% upper bound ={' '}
                    {formatUpperBound(3 / currentBer.totalBits)} (3 /{' '}
                    {currentBer.totalBits.toLocaleString('en-US')})
                  </p>
                </div>
              ) : (
                <div className="mt-4 rounded-lg border border-line bg-canvas/60 p-4 text-xs leading-relaxed text-ink-muted">
                  <p>
                    In this tested sample of{' '}
                    <span className="font-mono font-semibold text-ink">
                      N = {currentBer.totalBits.toLocaleString('en-US')}
                    </span>{' '}
                    transmitted bits,{' '}
                    <span className="font-mono font-semibold text-ink">
                      {currentBer.incorrectBits.toLocaleString('en-US')}
                    </span>{' '}
                    bit {currentBer.incorrectBits === 1 ? 'error was' : 'errors were'}{' '}
                    detected, giving{' '}
                    <span className="font-mono font-semibold text-ink">
                      Measured BER = {currentBer.incorrectBits} /{' '}
                      {currentBer.totalBits} = {formatBerValue(currentBer.ber)}
                    </span>
                    . Because finite samples exhibit random fluctuation, larger
                    transmitted bit counts yield more reliable BER estimates.
                  </p>
                </div>
              )}

              <p className="mt-3 text-[11px] leading-relaxed text-ink-subtle">
                Rule of three formula: when 0 errors are observed across N
                independent bits, the approximate 95% upper confidence bound is{' '}
                <span className="font-mono text-ink">BER upper bound ≈ 3/N</span>.
                For example, if <span className="font-mono text-ink">N = 100,000</span>{' '}
                and zero errors are detected: <span className="font-mono text-ink">Measured BER = 0</span>,{' '}
                <span className="font-mono text-ink">Approximate 95% upper bound = 0.00003</span>.
              </p>
            </div>
          </>
        )}
      </section>

      {/* Step 11: Theoretical vs. Simulated BER & SER vs. Eb/N0 */}
      <section className="space-y-6" aria-label="Theoretical versus simulated BER and SER analysis">
        <div className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Theoretical vs. Simulated BER &amp; SER (Eb/N₀)
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                Compares closed-form/approximate theoretical error probabilities
                against real Monte Carlo transmissions where each scheme uses{' '}
                <span className="font-mono text-ink">Es/N₀ = k·Eb/N₀</span> for
                exact AWGN noise scaling.
              </p>
            </div>

            <button
              type="button"
              onClick={onRunEbN0Simulation}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" />
              Run Eb/N₀ Simulation
            </button>
          </div>

          {/* Scheme toggles & bit sample size */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-medium text-ink-subtle">
                Show schemes:
              </span>
              {MODULATION_SCHEMES.map((scheme) => {
                const isOn = visibleSchemes[scheme];
                const color = MODULATION_COLORS[scheme];
                return (
                  <button
                    key={`vis-${scheme}`}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => toggleScheme(scheme)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap"
                    style={
                      isOn
                        ? {
                            borderColor: color,
                            backgroundColor: `${color}14`,
                            color,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{backgroundColor: isOn ? color : '#cbd5e1'}}
                      aria-hidden="true"
                    />
                    {scheme}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-ink-subtle">
                Bits / Eb/N₀ pt:
              </span>
              <div
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-canvas p-1"
                role="group"
                aria-label="Number of simulated bits per Eb/N0 point"
              >
                {SWEEP_BIT_OPTIONS.map((count) => {
                  const isSelected = bitsPerEbN0Point === count;
                  return (
                    <button
                      key={`eb-${count}`}
                      type="button"
                      onClick={() => onChangeBitsPerEbN0Point(count)}
                      className={`rounded-md px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                        isSelected
                          ? 'bg-surface font-semibold text-ink shadow-sm'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {count.toLocaleString('en-US')}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Two Separate Logarithmic Graphs: A. BER vs Eb/N0, B. SER vs Eb/N0 */}
        <div className="grid gap-6 xl:grid-cols-2">
          <TheoryVsSimChart
            mode="ber"
            points={ebN0Sweep.points}
            bitsPerPoint={ebN0Sweep.bitsPerPoint}
            visibleSchemes={visibleSchemes}
          />
          <TheoryVsSimChart
            mode="ser"
            points={ebN0Sweep.points}
            bitsPerPoint={ebN0Sweep.bitsPerPoint}
            visibleSchemes={visibleSchemes}
          />
        </div>

        {/* Theoretical vs Simulated Comparison Table */}
        <div className="rounded-xl border border-line bg-surface p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-ink">
                Theoretical vs. Simulated Values ({comparisonTab.toUpperCase()})
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                Run #{ebN0Sweep.runCount} ·{' '}
                {ebN0Sweep.bitsPerPoint.toLocaleString('en-US')} bits/scheme/point
                · Zero observed errors report the finite-sample upper bound (&lt; 1/N)
              </p>
            </div>

            <div
              className="inline-flex items-center rounded-lg bg-canvas p-1"
              role="group"
              aria-label="Choose BER or SER comparison table"
            >
              <button
                type="button"
                onClick={() => setComparisonTab('ber')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  comparisonTab === 'ber'
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                BER Table
              </button>
              <button
                type="button"
                onClick={() => setComparisonTab('ser')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  comparisonTab === 'ser'
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                SER Table
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line font-medium text-ink-subtle">
                  <th className="sticky left-0 bg-surface py-2.5 pr-3 whitespace-nowrap">
                    Eb/N₀
                  </th>
                  {MODULATION_SCHEMES.map((s) => (
                    <th
                      key={`th-eb-${s}`}
                      colSpan={2}
                      className="border-l border-line px-2 py-2.5 text-center whitespace-nowrap"
                      style={{color: MODULATION_COLORS[s]}}
                    >
                      {s} (Theo / Sim)
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
                {ebN0Sweep.points.map((pt) => (
                  <tr key={`eb-row-${pt.ebN0Db}`} className="hover:bg-canvas/70">
                    <td className="sticky left-0 bg-surface py-2 pr-3 font-semibold whitespace-nowrap">
                      {pt.ebN0Db} dB
                    </td>
                    {MODULATION_SCHEMES.map((s) => {
                      const r = pt.results[s];
                      const theo =
                        comparisonTab === 'ber'
                          ? r.theoreticalBer
                          : r.theoreticalSer;
                      const sim = comparisonTab === 'ber' ? r.ber : r.ser;
                      const err =
                        comparisonTab === 'ber'
                          ? r.incorrectBits
                          : r.incorrectSymbols;
                      const tot =
                        comparisonTab === 'ber'
                          ? r.totalBits
                          : r.totalSymbols;
                      return (
                        <td
                          key={`cell-${s}-${pt.ebN0Db}`}
                          colSpan={2}
                          className="border-l border-line px-2 py-2 text-center whitespace-nowrap"
                        >
                          <span className="font-semibold text-ink">
                            {formatTheoryRate(theo)}
                          </span>
                          <span className="mx-1.5 text-slate-300">/</span>
                          <span
                            className={
                              err === 0 ? 'text-ink-subtle' : 'text-ink-muted'
                            }
                          >
                            {formatErrorRateWithBound(sim, err, tot)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Exact vs Approximation Formula Reference */}
        <div className="rounded-xl border border-line bg-surface p-6">
          <h3 className="font-display text-base font-semibold text-ink">
            Formula Classification: Exact vs. Approximation
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                  <th className="py-2 pr-4">Scheme</th>
                  <th className="py-2 pr-3 text-right">k</th>
                  <th className="py-2 pr-4">BER Formula (Pb)</th>
                  <th className="py-2 pr-4">BER Type</th>
                  <th className="py-2 pr-4">SER Formula (Ps)</th>
                  <th className="py-2">SER Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-ink">
                {THEORY_FORMULA_SUMMARY.map((row) => (
                  <tr key={`fm-${row.scheme}`}>
                    <td
                      className="py-2.5 pr-4 font-mono font-semibold whitespace-nowrap"
                      style={{color: MODULATION_COLORS[row.scheme]}}
                    >
                      {row.scheme}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                      {row.k}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap">
                      {row.berFormula}
                    </td>
                    <td className="py-2.5 pr-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          row.berExact
                            ? 'font-medium text-emerald-700'
                            : 'font-medium text-amber-700'
                        }
                      >
                        {row.berExact ? 'Exact' : 'Approximation'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap">
                      {row.serFormula}
                    </td>
                    <td className="py-2.5 text-xs whitespace-nowrap">
                      <span
                        className={
                          row.serExact
                            ? 'font-medium text-emerald-700'
                            : 'font-medium text-amber-700'
                        }
                      >
                        {row.serExact ? 'Exact' : 'Approximation'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-subtle">
            Q(x) = 0.5·erfc(x/√2). Linear conversion uses γb = 10^(Eb/N₀ / 10)
            and Es/N₀ = k·Eb/N₀. 8-PSK formulas are high-SNR union-bound
            approximations; 16-QAM BER assumes Gray-coded nearest-neighbor bit
            errors (Pb ≈ Ps/4 at high SNR).
          </p>
        </div>
      </section>

      {/* Section B: Multi-SNR BER Sweep Simulation Controls (Existing Es/N0) */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Multi-SNR Simulation Sweep (Es/N₀, 0 to 18 dB)
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Runs separate real BPSK, QPSK, 8-PSK, and 16-QAM transmissions
              through the AWGN channel and receiver across{' '}
              <span className="font-mono text-ink">
                {berSweep.snrValues.join(', ')} dB
              </span>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={onRunBerSimulation}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4" />
            Run BER Simulation
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-ink-subtle">
              Random bits per SNR point:
            </span>
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-canvas p-1"
              role="group"
              aria-label="Number of simulated bits per SNR value"
            >
              {SWEEP_BIT_OPTIONS.map((count) => {
                const isSelected = bitsPerSweepPoint === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onChangeBitsPerSweepPoint(count)}
                    className={`rounded-md px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                      isSelected
                        ? 'bg-surface font-semibold text-ink shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {count.toLocaleString('en-US')}
                  </button>
                );
              })}
            </div>
          </div>

          <span className="font-mono text-xs tabular-nums text-ink-subtle">
            Simulation run #{berSweep.runCount} ·{' '}
            {(berSweep.bitsPerPoint * berSweep.points.length * 4).toLocaleString(
              'en-US',
            )}{' '}
            total bits simulated
          </span>
        </div>
      </section>

      {/* Section C: Combined 4-Scheme BER vs SNR Graph */}
      <BerChart
        points={berSweep.points}
        bitsPerPoint={berSweep.bitsPerPoint}
      />

      {/* Section D: Detailed Multi-SNR Results Table */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-ink">
            Measured BER Results Table
          </h2>
          <span className="font-mono text-xs tabular-nums text-ink-subtle">
            {berSweep.bitsPerPoint.toLocaleString('en-US')} bits / point /
            scheme
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                <th className="sticky left-0 bg-surface py-2.5 pr-3 whitespace-nowrap">
                  SNR (dB)
                </th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">BPSK Err</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">BPSK BER</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">QPSK Err</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">QPSK BER</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">8-PSK Err</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">8-PSK BER</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">16-QAM Err</th>
                <th className="py-2.5 pl-2 text-right whitespace-nowrap">16-QAM BER</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
              {berSweep.points.map((pt) => (
                <tr key={pt.snrDb} className="hover:bg-canvas/70">
                  <td className="sticky left-0 bg-surface py-2.5 pr-3 font-semibold whitespace-nowrap">
                    {pt.snrDb} dB
                  </td>
                  <td className="py-2.5 px-2 text-right text-ink-muted">
                    {pt.bpskIncorrectBits.toLocaleString('en-US')}
                  </td>
                  <td
                    className="py-2.5 px-2 text-right font-semibold"
                    style={{color: MODULATION_COLORS.BPSK}}
                  >
                    {formatBerValue(pt.bpskBer)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-ink-muted">
                    {pt.qpskIncorrectBits.toLocaleString('en-US')}
                  </td>
                  <td
                    className="py-2.5 px-2 text-right font-semibold"
                    style={{color: MODULATION_COLORS.QPSK}}
                  >
                    {formatBerValue(pt.qpskBer)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-ink-muted">
                    {pt.psk8IncorrectBits.toLocaleString('en-US')}
                  </td>
                  <td
                    className="py-2.5 px-2 text-right font-semibold"
                    style={{color: MODULATION_COLORS['8-PSK']}}
                  >
                    {formatBerValue(pt.psk8Ber)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-ink-muted">
                    {pt.qam16IncorrectBits.toLocaleString('en-US')}
                  </td>
                  <td
                    className="py-2.5 pl-2 text-right font-semibold"
                    style={{color: MODULATION_COLORS['16-QAM']}}
                  >
                    {formatBerValue(pt.qam16Ber)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 border-t border-line pt-3 text-xs text-ink-subtle">
          Note: The AWGN channel defines SNR as symbol SNR (Es/N₀ with normalized
          average symbol energy Es = 1). At the same Es/N₀, higher-order schemes
          pack more bits per symbol (k = 1, 2, 3, 4) into smaller decision
          regions, so error rates rank BPSK ≤ QPSK ≤ 8-PSK ≤ 16-QAM.
        </p>
      </section>
    </div>
  );
}
