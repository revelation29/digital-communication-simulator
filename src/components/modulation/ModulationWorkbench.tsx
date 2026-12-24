import {useState} from 'react';
import {Play, RotateCcw, Shuffle} from 'lucide-react';
import {
  MODULATION_COLORS,
  MODULATION_SPECS,
} from '../../data/communicationConcepts';
import type {ModulationScheme, ModulationSummary} from '../../types/simulator';
import {formatSigned} from '../../utils/modulation';
import {ConstellationDiagram} from '../common/ConstellationDiagram';

interface ModulationWorkbenchProps {
  modulation: ModulationScheme;
  bitLength: number;
  bits: number[];
  result: ModulationSummary | null;
  pendingModulation: boolean;
  adjustmentNote: string | null;
  onChangeBitLength: (length: number) => void;
  onToggleBit: (index: number) => void;
  onGenerateBits: () => void;
  onModulate: () => void;
  onReset: () => void;
}

// Multiples of 12 divide cleanly by k = 1 (BPSK), 2 (QPSK), 3 (8-PSK), and 4 (16-QAM)
const BIT_LENGTH_OPTIONS = [12, 24, 36, 48];

export function ModulationWorkbench({
  modulation,
  bitLength,
  bits,
  result,
  pendingModulation,
  adjustmentNote,
  onChangeBitLength,
  onToggleBit,
  onGenerateBits,
  onModulate,
  onReset,
}: ModulationWorkbenchProps) {
  const [highlightedBits, setHighlightedBits] = useState<string | null>(null);
  const spec = MODULATION_SPECS[modulation];
  const k = spec.bitsPerSymbol;
  const isMultiBit = k > 1;
  const schemeColor = MODULATION_COLORS[modulation];

  const hasBits = bits.length > 0;
  const hasSymbols = Boolean(result && result.symbols.length > 0);
  const displayBitCount = hasBits ? bits.length : 0;
  const displaySymbolCount = result ? result.symbolCount : 0;
  const incompleteBits = bits.length % k;
  const completeGroupCount = Math.floor(bits.length / k);

  const groupedBitstring = isMultiBit
    ? bits
        .join('')
        .replace(new RegExp(`(.{${k}})`, 'g'), '$1 ')
        .trim()
    : bits.join(' ');

  return (
    <section
      aria-label="Interactive modulation workbench"
      className="space-y-6"
    >
      {/* Controls & Action Bar */}
      <div className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Interactive {spec.shortName} Modulator
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Generate random binary bits, toggle individual bits if desired,
              and compute actual {spec.shortName} baseband symbols.
              {isMultiBit
                ? ` Bit count is aligned to multiples of ${k} for complete ${k}-bit symbol groups.`
                : ''}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onGenerateBits}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <Shuffle className="h-4 w-4" />
              Generate Random Bits
            </button>

            <button
              type="button"
              onClick={onModulate}
              disabled={!hasBits}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-45 ${
                pendingModulation && hasBits
                  ? 'border-accent bg-accent-soft text-accent hover:bg-blue-100'
                  : 'border-line bg-surface text-ink hover:bg-canvas'
              }`}
            >
              <Play className="h-4 w-4" />
              Modulate
            </button>

            <button
              type="button"
              onClick={() => {
                setHighlightedBits(null);
                onReset();
              }}
              disabled={!hasBits && !hasSymbols}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </div>

        {/* Sequence Length Selector */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-ink-subtle">
              Sequence length:
            </span>
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-canvas p-1"
              role="group"
              aria-label="Number of random bits to generate"
            >
              {BIT_LENGTH_OPTIONS.map((count) => {
                const isSelected = bitLength === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onChangeBitLength(count)}
                    className={`rounded-md px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                      isSelected
                        ? 'bg-surface font-semibold text-ink shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {count} bits
                  </button>
                );
              })}
            </div>
          </div>

          {(adjustmentNote || pendingModulation) && (
            <p className="text-xs text-ink-muted" role="status">
              {pendingModulation
                ? 'Bits modified — click Modulate to update symbols.'
                : adjustmentNote}
            </p>
          )}
        </div>
      </div>

      {/* Modulation Information Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-subtle">Modulation Type</p>
          <p
            className="mt-1.5 font-mono text-2xl font-semibold"
            style={{color: schemeColor}}
          >
            {modulation}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {modulation === 'BPSK'
              ? 'Antipodal BPSK'
              : modulation === '16-QAM'
                ? 'Gray 4×4 QAM (Es = 1)'
                : `Gray-coded ${modulation} (Es = 1)`}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-subtle">Bits per Symbol</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {k}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {spec.symbolRateFactor}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-subtle">Generated Bits</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {displayBitCount}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {isMultiBit
              ? incompleteBits === 0
                ? `Divisible by ${k}`
                : `${incompleteBits} trailing bit(s) pending pad`
              : 'Unpaired bits'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-ink-subtle">
            Generated Symbols
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent">
            {displaySymbolCount}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {pendingModulation
              ? 'Update pending'
              : hasSymbols
                ? `${modulation} mapped`
                : 'Awaiting bits'}
          </p>
        </div>
      </div>

      {/* Generated Binary Sequence (+ Symbol Groups for Multi-Bit Schemes) */}
      <div className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-ink">
            Generated Binary Sequence
          </h3>
          {hasBits && (
            <span className="text-xs text-ink-subtle">
              Click any bit to flip 0 ↔ 1
            </span>
          )}
        </div>

        {!hasBits ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-canvas/70 px-4 py-8 text-center">
            <p className="text-sm text-ink-muted">
              No binary data generated yet. Click{' '}
              <strong className="font-semibold text-ink">
                Generate Random Bits
              </strong>{' '}
              to create a fresh sequence.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {/* Individual interactive bits */}
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Binary bit sequence"
            >
              {bits.map((bit, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onToggleBit(idx)}
                  title={`Bit ${idx + 1}: ${bit} (click to flip)`}
                  className={`flex h-8 w-8 items-center justify-center rounded-md border font-mono text-xs font-semibold tabular-nums transition-colors ${
                    bit === 1
                      ? 'border-accent/40 bg-accent-soft text-accent hover:border-accent'
                      : 'border-line bg-canvas text-ink hover:border-slate-400'
                  }`}
                >
                  {bit}
                </button>
              ))}
            </div>

            {/* Binary string readout */}
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs text-ink-subtle">
              <span>Bitstring:</span>
              <code className="break-all font-mono text-xs text-ink">
                {groupedBitstring}
              </code>
            </div>

            {/* Explicit Symbol Bit Groups for QPSK / 8-PSK / 16-QAM */}
            {isMultiBit && (
              <div className="border-t border-line pt-4">
                <div className="mb-2.5 flex items-baseline justify-between gap-2">
                  <h4 className="font-display text-sm font-semibold text-ink">
                    Grouped Symbol Bits ({k} bits / symbol)
                  </h4>
                  <span className="font-mono text-xs tabular-nums text-ink-subtle">
                    {completeGroupCount} groups
                    {incompleteBits > 0 ? ` · ${incompleteBits} incomplete` : ''}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {Array.from({length: completeGroupCount}, (_, groupIndex) => {
                    const group = bits
                      .slice(groupIndex * k, groupIndex * k + k)
                      .join('');
                    const isActive = highlightedBits === group;
                    return (
                      <button
                        key={groupIndex}
                        type="button"
                        onClick={() =>
                          setHighlightedBits(isActive ? null : group)
                        }
                        className="flex items-baseline gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-xs tabular-nums transition-colors"
                        style={
                          isActive
                            ? {
                                borderColor: schemeColor,
                                backgroundColor: `${schemeColor}14`,
                                color: schemeColor,
                              }
                            : undefined
                        }
                      >
                        <span className="text-[11px] text-ink-subtle">
                          #{groupIndex + 1}
                        </span>
                        <span className="text-sm font-semibold text-ink">
                          {group}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Output Split: Modulated Symbols Table + Active Constellation */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Modulated Symbols List / Table */}
        <div className="rounded-xl border border-line bg-surface p-6 lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-ink">
              Modulated Symbols ({modulation})
            </h3>
            {hasSymbols && (
              <span className="font-mono text-xs tabular-nums text-ink-subtle">
                {result?.symbolCount} symbols
              </span>
            )}
          </div>

          {!hasSymbols ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-canvas/70 px-4 py-12 text-center">
              <p className="text-sm text-ink-muted">
                {hasBits
                  ? 'Click Modulate to compute symbols from the current binary sequence.'
                  : 'Generate random bits to view mapped baseband symbols.'}
              </p>
            </div>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-surface">
                  <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                    <th className="py-2.5 pr-3">Symbol #</th>
                    <th className="py-2.5 pr-3">
                      {isMultiBit ? `Bits (${k})` : 'Bit'}
                    </th>
                    <th className="py-2.5 pr-3 text-right">I</th>
                    {isMultiBit && (
                      <th className="py-2.5 pr-3 text-right">Q</th>
                    )}
                    <th className="py-2.5 pr-3 text-right">
                      {isMultiBit ? 'Complex Symbol' : 'Value'}
                    </th>
                    <th className="py-2.5 text-right">Phase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
                  {result?.symbols.map((sym) => {
                    const isHighlighted = highlightedBits === sym.bits;
                    return (
                      <tr
                        key={sym.index}
                        onMouseEnter={() => setHighlightedBits(sym.bits)}
                        onMouseLeave={() => setHighlightedBits(null)}
                        onClick={() =>
                          setHighlightedBits(isHighlighted ? null : sym.bits)
                        }
                        className="cursor-pointer transition-colors hover:bg-canvas/70"
                        style={
                          isHighlighted
                            ? {backgroundColor: `${schemeColor}14`}
                            : undefined
                        }
                      >
                        <td className="py-2 pr-3 text-xs text-ink-subtle">
                          S{sym.index}
                        </td>
                        <td className="py-2 pr-3 font-semibold">{sym.bits}</td>
                        <td className="py-2 pr-3 text-right">
                          {isMultiBit
                            ? formatSigned(sym.i, 3)
                            : sym.i > 0
                              ? '+1'
                              : '-1'}
                        </td>
                        {isMultiBit && (
                          <td className="py-2 pr-3 text-right">
                            {formatSigned(sym.q, 3)}
                          </td>
                        )}
                        <td className="py-2 pr-3 text-right">
                          {isMultiBit ? (
                            <span className="whitespace-nowrap">
                              <span className="mr-1.5 text-xs text-ink-subtle">
                                {sym.exactLabel}
                              </span>
                              <span>{sym.complexLabel}</span>
                            </span>
                          ) : (
                            <span className="font-semibold">
                              {sym.complexLabel}
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-right text-ink-muted">
                          {sym.phaseDeg}°
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Live Constellation Panel */}
        <div className="flex flex-col rounded-xl border border-line bg-surface p-6 lg:col-span-5">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-ink">
              Live Constellation
            </h3>
            <span className="font-mono text-xs tabular-nums text-ink-subtle">
              {highlightedBits
                ? `State ${highlightedBits}`
                : hasSymbols
                  ? `${result?.symbolCount} mapped`
                  : 'Reference'}
            </span>
          </div>

          <div className="flex flex-1 items-center justify-center rounded-lg bg-canvas p-4">
            <ConstellationDiagram
              scheme={modulation}
              active={hasSymbols}
              symbolCounts={hasSymbols ? result?.symbolCounts : undefined}
              highlightedBits={highlightedBits}
              onSelectPoint={setHighlightedBits}
            />
          </div>

          {/* State Distribution Summary */}
          <dl className="mt-4 grid max-h-56 grid-cols-2 gap-x-3 gap-y-1.5 overflow-y-auto border-t border-line pt-4 text-xs">
            {spec.constellationPoints.map((pt) => {
              const count = result?.symbolCounts[pt.bits] ?? 0;
              const pct =
                result && result.symbolCount > 0
                  ? Math.round((count / result.symbolCount) * 100)
                  : 0;
              const isHighlighted = highlightedBits === pt.bits;

              return (
                <button
                  key={pt.bits}
                  type="button"
                  onClick={() =>
                    setHighlightedBits(isHighlighted ? null : pt.bits)
                  }
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-left transition-colors hover:bg-canvas"
                  style={
                    isHighlighted
                      ? {
                          backgroundColor: `${schemeColor}14`,
                          color: schemeColor,
                        }
                      : undefined
                  }
                >
                  <dt className="font-mono font-semibold text-ink">
                    {pt.bits}
                  </dt>
                  <dd className="font-mono tabular-nums text-ink-muted">
                    {hasSymbols ? `${count} (${pct}%)` : pt.phase}
                  </dd>
                </button>
              );
            })}
          </dl>
        </div>
      </div>
    </section>
  );
}
