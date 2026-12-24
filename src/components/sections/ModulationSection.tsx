import {ArrowRight, Check} from 'lucide-react';
import {
  MODULATION_COLORS,
  MODULATION_SCHEMES,
  MODULATION_SPECS,
} from '../../data/communicationConcepts';
import type {
  ModulationScheme,
  ModulationSummary,
  SectionId,
} from '../../types/simulator';
import {ConstellationDiagram} from '../common/ConstellationDiagram';
import {ModulationWorkbench} from '../modulation/ModulationWorkbench';

interface ModulationSectionProps {
  modulation: ModulationScheme;
  rollOff: number;
  bitLength: number;
  bits: number[];
  modulationResult: ModulationSummary | null;
  pendingModulation: boolean;
  adjustmentNote: string | null;
  onSelectModulation: (scheme: ModulationScheme) => void;
  onChangeBitLength: (length: number) => void;
  onToggleBit: (index: number) => void;
  onGenerateBits: () => void;
  onModulate: () => void;
  onReset: () => void;
  onNavigate: (section: SectionId) => void;
}

export function ModulationSection({
  modulation,
  rollOff,
  bitLength,
  bits,
  modulationResult,
  pendingModulation,
  adjustmentNote,
  onSelectModulation,
  onChangeBitLength,
  onToggleBit,
  onGenerateBits,
  onModulate,
  onReset,
  onNavigate,
}: ModulationSectionProps) {
  const activeSpec = MODULATION_SPECS[modulation];

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            Modulation Scheme Selection
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Select BPSK, QPSK, 8-PSK, or 16-QAM to update the active mapping
            rules, constellation geometry, and real-time symbol modulator below.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('pulse-shaping')}
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas whitespace-nowrap shrink-0"
        >
          Next: Pulse Shaping
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* BPSK, QPSK, 8-PSK & 16-QAM Selection Cards */}
      <section
        className="grid gap-6 md:grid-cols-2"
        role="radiogroup"
        aria-label="Digital modulation scheme"
      >
        {MODULATION_SCHEMES.map((scheme) => {
          const spec = MODULATION_SPECS[scheme];
          const isSelected = modulation === scheme;
          const bwFactor = (1 + rollOff) / spec.bitsPerSymbol;
          const schemeColor = MODULATION_COLORS[scheme];

          return (
            <button
              key={scheme}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectModulation(scheme)}
              className={`group flex flex-col rounded-xl border bg-surface p-6 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                isSelected ? 'ring-1' : 'border-line hover:border-slate-300'
              }`}
              style={
                isSelected
                  ? {borderColor: schemeColor, boxShadow: `0 0 0 1px ${schemeColor}`}
                  : undefined
              }
            >
              {/* Card Title Row */}
              <div className="flex w-full items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-ink">
                    {spec.shortName}
                  </h2>
                  <p className="mt-0.5 text-sm text-ink-subtle">
                    {spec.fullName}
                  </p>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
                  style={isSelected ? {color: schemeColor} : {color: '#64748b'}}
                >
                  {isSelected && <Check className="h-4 w-4" />}
                  {isSelected ? 'Selected' : 'Select scheme'}
                </span>
              </div>

              {/* Description */}
              <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                {spec.summary}
              </p>

              {/* Constellation centered cleanly */}
              <div className="my-5 flex w-full items-center justify-center rounded-lg bg-canvas py-4">
                <ConstellationDiagram scheme={scheme} active={isSelected} compact />
              </div>

              {/* Key engineering figures */}
              <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-4 text-sm">
                <div>
                  <dt className="text-xs text-ink-subtle">Bits per symbol</dt>
                  <dd className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                    k = {spec.bitsPerSymbol}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">Symbol rate</dt>
                  <dd className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                    {spec.symbolRateFactor}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">Phase states</dt>
                  <dd className="mt-0.5 font-mono text-xs font-medium tabular-nums text-ink">
                    {spec.phaseStates}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">
                    Passband at α = {rollOff.toFixed(2)}
                  </dt>
                  <dd className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                    {bwFactor.toFixed(2)} Rb
                  </dd>
                </div>
              </dl>
            </button>
          );
        })}
      </section>

      {/* Actual Interactive BPSK / QPSK Modulator Workbench */}
      <ModulationWorkbench
        modulation={modulation}
        bitLength={bitLength}
        bits={bits}
        result={modulationResult}
        pendingModulation={pendingModulation}
        adjustmentNote={adjustmentNote}
        onChangeBitLength={onChangeBitLength}
        onToggleBit={onToggleBit}
        onGenerateBits={onGenerateBits}
        onModulate={onModulate}
        onReset={onReset}
      />

      {/* Symbol Mapping Table & Trade-offs for Selected Scheme */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-line bg-surface p-6 lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-ink">
              {activeSpec.shortName} Symbol Mapping Table
            </h2>
            <span className="text-xs text-ink-subtle">
              {modulation === 'BPSK'
                ? 'Antipodal · Unit energy (Es = 1)'
                : modulation === '16-QAM'
                  ? 'Gray-coded I/Q · Scaled by 1/√10 (Es = 1)'
                  : 'Gray-coded · Normalized unit circle (Es = 1)'}
            </span>
          </div>

          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                  <th className="py-2.5 pr-4">Input Bits</th>
                  <th className="py-2.5 pr-4 text-right">In-Phase (I)</th>
                  <th className="py-2.5 pr-4 text-right">Quadrature (Q)</th>
                  <th className="py-2.5 text-right">Carrier Phase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
                {activeSpec.bitMapping.map((row) => (
                  <tr key={row.bits} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-semibold">{row.bits}</td>
                    <td className="py-2.5 pr-4 text-right">{row.inPhase}</td>
                    <td className="py-2.5 pr-4 text-right">{row.quadrature}</td>
                    <td className="py-2.5 text-right text-ink-muted">
                      {row.phaseDeg}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-ink">
            Engineering Trade-Offs
          </h2>
          <div className="mt-4 space-y-4 text-sm">
            <div>
              <h3 className="text-xs font-medium text-ink-subtle">Strengths</h3>
              <ul className="mt-2 space-y-1.5 text-ink-muted">
                {activeSpec.advantages.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-line pt-4">
              <h3 className="text-xs font-medium text-ink-subtle">
                Limitations
              </h3>
              <ul className="mt-2 space-y-1.5 text-ink-muted">
                {activeSpec.tradeoffs.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
