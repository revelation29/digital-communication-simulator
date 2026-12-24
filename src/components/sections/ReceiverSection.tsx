import {useState} from 'react';
import {AlertTriangle, Check, Play, RefreshCw, Shuffle} from 'lucide-react';
import {
  MODULATION_COLORS,
  MODULATION_SCHEMES,
} from '../../data/communicationConcepts';
import type {
  AwgnChannelSummary,
  ModulationScheme,
  ReceiverSummary,
} from '../../types/simulator';
import {formatSigned, getSchemeBitsPerSymbol} from '../../utils/modulation';
import {DecisionConstellation} from '../receiver/DecisionConstellation';

interface ReceiverSectionProps {
  modulation: ModulationScheme;
  snrDb: number;
  awgnResult: AwgnChannelSummary | null;
  receiverResult: ReceiverSummary | null;
  receiverStale: boolean;
  onSelectModulation: (scheme: ModulationScheme) => void;
  onChangeSnrDb: (snrDb: number) => void;
  onRegenerateNoise: () => void;
  onGenerateBits: () => void;
  onDemodulate: () => void;
}

export function ReceiverSection({
  modulation,
  snrDb,
  awgnResult,
  receiverResult,
  receiverStale,
  onSelectModulation,
  onChangeSnrDb,
  onRegenerateNoise,
  onGenerateBits,
  onDemodulate,
}: ReceiverSectionProps) {
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);

  const hasChannelSamples = Boolean(
    awgnResult && awgnResult.samples.length > 0,
  );
  const hasReceiverOutput = Boolean(
    receiverResult && receiverResult.symbols.length > 0,
  );
  const snrPercent = `${Math.min(100, Math.max(0, ((snrDb + 5) / 25) * 100))}%`;

  const differingPositions = receiverResult
    ? receiverResult.bitComparisons
        .filter((item) => item.differs)
        .map((item) => item.bitIndex)
    : [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            Receiver &amp; Demodulation
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Demodulate the actual noisy received symbols from the AWGN channel
            using hard decision thresholds and compare the recovered bitstream
            against the original transmitted bits.
          </p>
        </div>

        {/* Modulation switcher */}
        <div
          className="inline-flex flex-wrap items-center rounded-lg border border-line bg-surface p-1"
          role="group"
          aria-label="Select modulation scheme for receiver"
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

      {/* Receiver Controls & SNR Bar */}
      <section className="rounded-xl border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Demodulation Controls
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Adjust channel SNR or generate new noise, then click{' '}
              <strong className="font-semibold text-ink">Demodulate</strong> to
              decode the noisy received signal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setHighlightedIndex(null);
                onDemodulate();
              }}
              disabled={!hasChannelSamples}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-45 ${
                receiverStale || !hasReceiverOutput
                  ? 'bg-accent text-white hover:bg-accent-hover'
                  : 'bg-accent text-white hover:bg-accent-hover'
              }`}
            >
              <Play className="h-4 w-4" />
              Demodulate
            </button>

            <button
              type="button"
              onClick={() => {
                setHighlightedIndex(null);
                onRegenerateNoise();
              }}
              disabled={!hasChannelSamples}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RefreshCw className="h-4 w-4" />
              New Noise
            </button>

            <button
              type="button"
              onClick={() => {
                setHighlightedIndex(null);
                onGenerateBits();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink whitespace-nowrap shrink-0"
            >
              <Shuffle className="h-4 w-4" />
              New Bits
            </button>
          </div>
        </div>

        {/* Synced SNR Slider */}
        <div className="mt-6 border-t border-line pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="receiver-snr-slider"
              className="text-sm font-medium text-ink"
            >
              AWGN Channel SNR
            </label>
            <span className="font-mono text-lg font-semibold tabular-nums text-accent">
              {snrDb >= 0 ? `+${snrDb.toFixed(1)}` : snrDb.toFixed(1)} dB
            </span>
          </div>

          <div className="relative mt-3 flex items-center">
            <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-accent"
                style={{width: snrPercent}}
              />
            </div>
            <input
              id="receiver-snr-slider"
              type="range"
              min={-5}
              max={20}
              step={0.5}
              value={snrDb}
              onChange={(e) => onChangeSnrDb(parseFloat(e.target.value))}
              className="rf-slider relative z-10"
              aria-valuetext={`Channel SNR ${snrDb.toFixed(1)} decibels`}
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

        {/* Stale / Decision Rule Notice */}
        {receiverStale && hasChannelSamples && (
          <p
            className="mt-4 flex items-center gap-2 border-t border-line pt-3.5 text-xs font-medium text-amber-800"
            role="status"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            Channel output changed (SNR, modulation, noise, or bits). Click{' '}
            <strong className="font-semibold">Demodulate</strong> to update the
            recovered sequence.
          </p>
        )}
      </section>

      {/* Active Decision Rule Reference */}
      <section className="rounded-xl border border-line bg-surface px-6 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 text-xs">
          <span className="font-medium text-ink">
            {modulation} Decision Rule:
          </span>
          {modulation === 'BPSK' && (
            <span className="font-mono text-ink-muted">
              rI ≥ 0 → Bit 0 &nbsp;·&nbsp; rI &lt; 0 → Bit 1
            </span>
          )}
          {modulation === 'QPSK' && (
            <span className="font-mono text-ink-muted">
              (+I, +Q) → 00 &nbsp;·&nbsp; (-I, +Q) → 01 &nbsp;·&nbsp; (-I, -Q) →
              11 &nbsp;·&nbsp; (+I, -Q) → 10
            </span>
          )}
          {modulation === '8-PSK' && (
            <span className="font-mono text-ink-muted">
              Nearest constellation point (min Euclidean distance across 8 Gray-coded 45° sectors)
            </span>
          )}
          {modulation === '16-QAM' && (
            <span className="font-mono text-ink-muted">
              Nearest constellation point (min Euclidean distance · ±2/√10 &amp; 0 I/Q thresholds)
            </span>
          )}
        </div>
        {modulation === 'BPSK' && (
          <p className="mt-2 text-xs text-ink-subtle">
            Zero-threshold decision rule aligned with the BPSK modulator (Bit 0
            → +1, Bit 1 → −1) so BER calculations accurately measure AWGN
            channel errors.
          </p>
        )}
      </section>

      {/* Empty State */}
      {!hasChannelSamples ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-12 text-center">
          <h2 className="font-display text-base font-semibold text-ink">
            No Noisy Channel Symbols to Demodulate
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            Generate random binary bits first so the transmitter and AWGN
            channel can feed received symbols to the receiver.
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
          {/* Summary Strip (No BER calculation yet — reserved for Step 8) */}
          <section
            aria-label="Receiver bit counts"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-subtle">
                Demodulated Scheme
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-ink">
                {receiverResult?.scheme ?? modulation}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {hasReceiverOutput
                  ? `At ${receiverResult!.snrDb.toFixed(1)} dB SNR`
                  : 'Awaiting demodulation'}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-subtle">
                Transmitted Bits
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
                {receiverResult?.transmittedBitCount ??
                  awgnResult!.samples.reduce((sum, s) => sum + s.bits.length, 0)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Source input length
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-subtle">
                Recovered Bits
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent">
                {receiverResult?.recoveredBitCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {receiverStale
                  ? 'Click Demodulate to refresh'
                  : 'Decoded from noisy symbols'}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="text-xs font-medium text-ink-subtle">
                Active Input Source
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
                {awgnResult!.samples.length}{' '}
                <span className="text-sm font-normal text-ink-subtle">
                  sym
                </span>
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                AWGN channel output (r = s + n)
              </p>
            </div>
          </section>

          {!hasReceiverOutput || !receiverResult ? (
            <section className="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-10 text-center">
              <p className="text-sm text-ink-muted">
                Click <strong className="font-semibold text-ink">Demodulate</strong>{' '}
                to decode the current noisy received symbols.
              </p>
            </section>
          ) : (
            <>
              {/* Recovered Sequence + Transmitted vs Recovered Comparison */}
              <section className="rounded-xl border border-line bg-surface p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-ink">
                    Transmitted vs. Recovered Bit Sequence
                  </h2>
                  <span className="text-xs text-ink-subtle">
                    Differing positions highlighted in red (≠)
                  </span>
                </div>

                {/* Recovered bitstring readout */}
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-canvas px-4 py-3 text-xs">
                  <span className="font-medium text-ink-subtle">
                    Recovered bitstring:
                  </span>
                  <code className="break-all font-mono text-sm font-semibold text-ink">
                    {receiverResult.scheme !== 'BPSK'
                      ? receiverResult.recoveredBits
                          .join('')
                          .replace(
                            new RegExp(
                              `(.{${getSchemeBitsPerSymbol(receiverResult.scheme)}})`,
                              'g',
                            ),
                            '$1 ',
                          )
                          .trim()
                      : receiverResult.recoveredBits.join(' ')}
                  </code>
                </div>

                {/* Aligned side-by-side bit comparison cells */}
                <div className="mt-5 overflow-x-auto pb-1">
                  <div className="flex min-w-max gap-1.5">
                    {/* Row Labels Column */}
                    <div className="flex flex-col justify-between pr-3 text-xs font-medium text-ink-subtle">
                      <span className="flex h-6 items-center">Index</span>
                      <span className="flex h-8 items-center">Tx Bit</span>
                      <span className="flex h-8 items-center">Rx Bit</span>
                      <span className="flex h-6 items-center">Status</span>
                    </div>

                    {receiverResult.bitComparisons.map((item) => (
                      <div
                        key={item.bitIndex}
                        className={`flex w-9 flex-col items-center gap-1 rounded-md px-0.5 py-0.5 ${
                          item.differs ? 'bg-red-50' : ''
                        }`}
                      >
                        <span className="flex h-6 items-center font-mono text-[10px] tabular-nums text-ink-subtle">
                          {item.bitIndex}
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded border border-line bg-surface font-mono text-sm font-semibold tabular-nums text-ink">
                          {item.transmitted}
                        </span>
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded border font-mono text-sm font-semibold tabular-nums ${
                            item.differs
                              ? 'border-red-400 bg-red-100 text-red-800'
                              : 'border-emerald-300/70 bg-emerald-50 text-emerald-900'
                          }`}
                        >
                          {item.recovered}
                        </span>
                        <span
                          className={`flex h-6 items-center font-mono text-xs font-semibold ${
                            item.differs ? 'text-red-700' : 'text-emerald-700'
                          }`}
                          aria-label={item.differs ? 'Differs' : 'Matches'}
                        >
                          {item.differs ? (
                            '≠'
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="mt-4 border-t border-line pt-3 text-xs text-ink-subtle">
                  {differingPositions.length === 0
                    ? 'All recovered bit positions match the transmitted sequence.'
                    : `Differing bit positions: ${differingPositions.join(', ')}. View full BER metrics in Performance Analysis.`}
                </p>
              </section>

              {/* Symbol Table + Decision Boundary Constellation */}
              <div className="grid gap-6 lg:grid-cols-12">
                <section className="rounded-xl border border-line bg-surface p-6 lg:col-span-7">
                  <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-ink">
                      Demodulated Symbol Decisions
                    </h2>
                    <span className="font-mono text-xs tabular-nums text-ink-subtle">
                      {receiverResult.symbols.length} noisy symbols decoded
                    </span>
                  </div>

                  <div className="max-h-[400px] overflow-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 bg-surface">
                        <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                          <th className="py-2.5 pr-3">#</th>
                          <th className="py-2.5 pr-3 text-right">
                            Noisy (rI, rQ)
                          </th>
                          <th className="py-2.5 pr-3">Region</th>
                          <th className="py-2.5 pr-3 text-center">Tx</th>
                          <th className="py-2.5 pr-3 text-center">Rx</th>
                          <th className="py-2.5 text-right">Match</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
                        {receiverResult.symbols.map((sym) => {
                          const isHighlighted = highlightedIndex === sym.index;
                          return (
                            <tr
                              key={sym.index}
                              onMouseEnter={() =>
                                setHighlightedIndex(sym.index)
                              }
                              onMouseLeave={() => setHighlightedIndex(null)}
                              onClick={() =>
                                setHighlightedIndex(
                                  isHighlighted ? null : sym.index,
                                )
                              }
                              className={`cursor-pointer transition-colors ${
                                sym.hasDifference
                                  ? isHighlighted
                                    ? 'bg-red-100'
                                    : 'bg-red-50/70 hover:bg-red-50'
                                  : isHighlighted
                                    ? 'bg-accent-soft'
                                    : 'hover:bg-canvas/70'
                              }`}
                            >
                              <td className="py-2 pr-3 text-xs text-ink-subtle">
                                S{sym.index}
                              </td>
                              <td className="py-2 pr-3 text-right whitespace-nowrap text-xs">
                                ({formatSigned(sym.rxI, 3)},{' '}
                                {formatSigned(sym.rxQ, 3)})
                              </td>
                              <td className="py-2 pr-3 text-xs text-ink-muted whitespace-nowrap">
                                {sym.decisionRegion}
                              </td>
                              <td className="py-2 pr-3 text-center font-semibold">
                                {sym.transmittedBits}
                              </td>
                              <td
                                className={`py-2 pr-3 text-center font-semibold ${
                                  sym.hasDifference
                                    ? 'text-red-700'
                                    : 'text-emerald-800'
                                }`}
                              >
                                {sym.recoveredBits}
                              </td>
                              <td className="py-2 text-right font-sans text-xs font-medium whitespace-nowrap">
                                {sym.hasDifference ? (
                                  <span className="text-red-700">≠ Differs</span>
                                ) : (
                                  <span className="text-emerald-800">
                                    Match
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <figure className="flex flex-col rounded-xl border border-line bg-surface p-6 lg:col-span-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <figcaption className="font-display text-base font-semibold text-ink">
                      Decision Regions
                    </figcaption>
                    <span className="font-mono text-xs tabular-nums text-ink-subtle">
                      {receiverResult.snrDb.toFixed(1)} dB
                    </span>
                  </div>

                  <div className="flex flex-1 items-center justify-center rounded-lg bg-canvas p-3">
                    <DecisionConstellation
                      scheme={receiverResult.scheme}
                      symbols={receiverResult.symbols}
                      highlightedIndex={highlightedIndex}
                      onHighlightIndex={setHighlightedIndex}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-ink-subtle">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full bg-qpsk"
                        aria-hidden="true"
                      />
                      Matches Tx
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full border-2 border-red-600 bg-white"
                        aria-hidden="true"
                      />
                      Differs from Tx (×)
                    </span>
                  </div>
                </figure>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
