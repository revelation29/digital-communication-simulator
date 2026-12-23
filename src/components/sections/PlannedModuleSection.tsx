import {ArrowLeft} from 'lucide-react';
import type {
  ModulationScheme,
  PlannedModuleSpec,
  SectionId,
} from '../../types/simulator';

interface PlannedModuleSectionProps {
  spec: PlannedModuleSpec;
  modulation: ModulationScheme;
  rollOff: number;
  onNavigate: (section: SectionId) => void;
}

export function PlannedModuleSection({
  spec,
  modulation,
  rollOff,
  onNavigate,
}: PlannedModuleSectionProps) {
  const passbandFactor =
    modulation === 'BPSK' ? 1 + rollOff : (1 + rollOff) / 2;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-xl border border-line bg-surface p-6 sm:p-8">
        <p className="text-xs font-medium text-ink-subtle">
          {spec.stageLabel} · Specification Outline
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
          {spec.title}
        </h1>
        <p className="mt-1.5 text-sm font-medium text-ink-muted">
          {spec.subtitle}
        </p>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-muted">
          {spec.description}
        </p>

        {/* Inherited Stage 1 configuration */}
        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-line pt-5 text-sm">
          <div>
            <span className="text-xs text-ink-subtle">Carried Modulation</span>
            <p className="font-mono font-semibold tabular-nums text-ink">
              {modulation}
            </p>
          </div>
          <div>
            <span className="text-xs text-ink-subtle">Carried Roll-Off (α)</span>
            <p className="font-mono font-semibold tabular-nums text-accent">
              {rollOff.toFixed(2)}
            </p>
          </div>
          <div>
            <span className="text-xs text-ink-subtle">
              Reference Passband Width
            </span>
            <p className="font-mono font-semibold tabular-nums text-ink">
              {passbandFactor.toFixed(2)} Rb
            </p>
          </div>
        </div>
      </div>

      {/* Planned Inputs and Outputs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-ink">
            Planned Parameters &amp; Controls
          </h2>
          <dl className="mt-4 divide-y divide-line">
            {spec.plannedInputs.map((input) => (
              <div key={input.name} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-sm font-medium text-ink">{input.name}</dt>
                  <span className="font-mono text-xs text-ink-subtle">
                    {input.unit}
                  </span>
                </div>
                <dd className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {input.detail}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-ink">
            Planned Plots &amp; Readouts
          </h2>
          <ul className="mt-4 divide-y divide-line">
            {spec.plannedOutputs.map((output) => (
              <li key={output.name} className="py-3.5 first:pt-1 last:pb-1">
                <p className="text-sm font-medium text-ink">{output.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {output.detail}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Governing Reference Equation */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <h2 className="text-xs font-medium text-ink-subtle">
          {spec.keyFormula.label}
        </h2>
        <p className="mt-2 overflow-x-auto font-mono text-base font-medium text-ink sm:text-lg">
          {spec.keyFormula.expression}
        </p>
        <p className="mt-2 max-w-3xl text-sm text-ink-muted">
          {spec.keyFormula.explanation}
        </p>

        <div className="mt-5 flex flex-wrap gap-3 border-t border-line pt-5">
          <button
            type="button"
            onClick={() => onNavigate('modulation')}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Modulation Settings
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pulse-shaping')}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas whitespace-nowrap shrink-0"
          >
            Pulse Shaping Controls
          </button>
        </div>
      </section>
    </div>
  );
}
