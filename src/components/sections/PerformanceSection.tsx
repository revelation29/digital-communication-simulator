import {Check, Play, Shuffle} from 'lucide-react';
import {MODULATION_COLORS} from '../../data/communicationConcepts';
import type {
  BerMetrics,
  BerSweepSummary,
  ModulationScheme,
  ReceiverSummary,
} from '../../types/simulator';
import {formatBerPercent, formatBerValue} from '../../utils/ber';
import {BerChart} from '../performance/BerChart';

interface PerformanceSectionProps {
  modulation: ModulationScheme;
  receiverResult: ReceiverSummary | null;
  currentBer: BerMetrics | null;
  receiverStale: boolean;
  bitsPerSweepPoint: number;
  berSweep: BerSweepSummary;
  onChangeBitsPerSweepPoint: (count: number) => void;
  onRunBerSimulation: () => void;
  onGenerateAndAnalyze: () => void;
}

const SWEEP_BIT_OPTIONS = [2400, 6000, 12000, 24000];

export function PerformanceSection({
  modulation,
  receiverResult,
  currentBer,
  receiverStale,
  bitsPerSweepPoint,
  berSweep,
  onChangeBitsPerSweepPoint,
  onRunBerSimulation,
  onGenerateAndAnalyze,
}: PerformanceSectionProps) {
  const hasCurrentRun = Boolean(receiverResult && currentBer && currentBer.totalBits > 0);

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
          </>
        )}
      </section>

      {/* Section B: Multi-SNR BER Sweep Simulation Controls */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Multi-SNR Simulation Sweep (0 to 18 dB)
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
