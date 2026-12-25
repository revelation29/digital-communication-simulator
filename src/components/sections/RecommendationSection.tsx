import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Wifi,
  XCircle,
  Zap,
} from 'lucide-react';
import {type CSSProperties, useMemo, useState} from 'react';
import {MODULATION_COLORS} from '../../data/communicationConcepts';
import type {ModulationScheme} from '../../types/simulator';
import {ENERGY_TARGET_BER_PRESETS, formatKhz} from '../../utils/energyCost';
import {normalizeRollOff} from '../../utils/pulseShaping';
import {
  RECOMMENDATION_SCENARIOS,
  type RecommendationScenarioId,
  computeModulationRecommendation,
} from '../../utils/recommendation';
import {formatTheoryRate} from '../../utils/theoretical';

interface RecommendationSectionProps {
  onApplyModulation: (scheme: ModulationScheme) => void;
}

const SCENARIO_ICONS = {
  'low-snr-rural': ShieldCheck,
  'congested-campus-wifi': Wifi,
  'high-throughput-short-range': Zap,
} as const;

export function RecommendationSection({
  onApplyModulation,
}: RecommendationSectionProps) {
  const [scenarioId, setScenarioId] =
    useState<RecommendationScenarioId>('low-snr-rural');

  const initialDefaults = RECOMMENDATION_SCENARIOS[0].defaults;
  const [ebN0Db, setEbN0Db] = useState<number>(initialDefaults.ebN0Db);
  const [targetBer, setTargetBer] = useState<number>(initialDefaults.targetBer);
  const [targetBerInput, setTargetBerInput] = useState<string>(
    String(initialDefaults.targetBer),
  );
  const [targetBerError, setTargetBerError] = useState<string | null>(null);

  const [availableBwKhz, setAvailableBwKhz] = useState<number>(
    initialDefaults.availableBandwidthKhz,
  );
  const [availableBwInput, setAvailableBwInput] = useState<string>(
    String(initialDefaults.availableBandwidthKhz),
  );
  const [availableBwError, setAvailableBwError] = useState<string | null>(null);

  const [rollOff, setRollOff] = useState<number>(initialDefaults.rollOff);

  const [requiredRbKbps, setRequiredRbKbps] = useState<number>(
    initialDefaults.requiredBitRateKbps,
  );
  const [requiredRbInput, setRequiredRbInput] = useState<string>(
    String(initialDefaults.requiredBitRateKbps),
  );
  const [requiredRbError, setRequiredRbError] = useState<string | null>(null);

  const loadScenarioDefaults = (id: RecommendationScenarioId) => {
    const def =
      RECOMMENDATION_SCENARIOS.find((s) => s.id === id) ??
      RECOMMENDATION_SCENARIOS[0];
    setScenarioId(id);
    setEbN0Db(def.defaults.ebN0Db);
    setTargetBer(def.defaults.targetBer);
    setTargetBerInput(String(def.defaults.targetBer));
    setTargetBerError(null);
    setAvailableBwKhz(def.defaults.availableBandwidthKhz);
    setAvailableBwInput(String(def.defaults.availableBandwidthKhz));
    setAvailableBwError(null);
    setRollOff(def.defaults.rollOff);
    setRequiredRbKbps(def.defaults.requiredBitRateKbps);
    setRequiredRbInput(String(def.defaults.requiredBitRateKbps));
    setRequiredRbError(null);
  };

  const result = useMemo(
    () =>
      computeModulationRecommendation(scenarioId, {
        ebN0Db,
        targetBer,
        availableBandwidthKhz: availableBwKhz,
        rollOff,
        requiredBitRateKbps: requiredRbKbps,
      }),
    [scenarioId, ebN0Db, targetBer, availableBwKhz, rollOff, requiredRbKbps],
  );

  const handleBerPreset = (val: number) => {
    setTargetBer(val);
    setTargetBerInput(String(val));
    setTargetBerError(null);
  };

  const handleCustomBerChange = (raw: string) => {
    setTargetBerInput(raw);
    if (raw.trim() === '') {
      setTargetBerError('Enter a target BER strictly between 0 and 0.5.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed >= 0.5) {
      setTargetBerError('Target BER must be > 0 and < 0.5 (e.g. 1e-3).');
      return;
    }
    setTargetBerError(null);
    setTargetBer(parsed);
  };

  const handleBwChange = (raw: string) => {
    setAvailableBwInput(raw);
    if (raw.trim() === '') {
      setAvailableBwError('Enter an available bandwidth in kHz.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setAvailableBwError('Bandwidth must be greater than 0 kHz.');
      return;
    }
    setAvailableBwError(null);
    setAvailableBwKhz(parsed);
  };

  const handleRbChange = (raw: string) => {
    setRequiredRbInput(raw);
    if (raw.trim() === '') {
      setRequiredRbError('Enter a required bit rate in kbps.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setRequiredRbError('Bit rate must be greater than 0 kbps.');
      return;
    }
    setRequiredRbError(null);
    setRequiredRbKbps(parsed);
  };

  const activeBerLabel =
    ENERGY_TARGET_BER_PRESETS.find((p) => Math.abs(p.value - targetBer) < 1e-12)
      ?.label ?? targetBer.toExponential(1);

  const rec = result.recommended;
  const recColor = MODULATION_COLORS[rec.scheme];
  const ebN0Pct = `${Math.min(100, Math.max(0, ((ebN0Db + 2) / 26) * 100))}%`;

  // Log-scale BER chart helper (10^-7 .. 10^0)
  const berMinExp = -7;
  const berToPct = (val: number) => {
    if (!Number.isFinite(val) || val <= 0) return 0;
    const clamped = Math.max(berMinExp, Math.min(0, Math.log10(val)));
    return ((clamped - berMinExp) / (0 - berMinExp)) * 100;
  };
  const targetBerLinePct = berToPct(result.inputs.targetBer);

  const maxSpecEff = Math.max(
    4,
    ...result.allEvaluations.map((e) => e.spectralEfficiency),
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
          Choose the Right Modulation
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-muted">
          Select a real-world communication scenario and tune your link budget.
          The engine evaluates BPSK, QPSK, 8-PSK, and 16-QAM dynamically using
          theoretical BER/SER, bandwidth, and spectral efficiency formulas to
          recommend the best fit.
        </p>
      </div>

      {/* Part 1: Scenario Selector Cards */}
      <section aria-label="Communication scenarios">
        <div className="grid gap-4 md:grid-cols-3">
          {RECOMMENDATION_SCENARIOS.map((sc) => {
            const Icon = SCENARIO_ICONS[sc.id];
            const isSelected = sc.id === scenarioId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => loadScenarioDefaults(sc.id)}
                className={`flex flex-col rounded-xl border p-5 text-left transition-colors ${
                  isSelected
                    ? 'border-accent bg-accent-soft/65 ring-1 ring-accent'
                    : 'border-line bg-surface hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      isSelected
                        ? 'bg-accent text-white'
                        : 'bg-canvas text-ink-muted'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-display text-sm font-semibold text-ink sm:text-[0.95rem]">
                    {sc.title}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                  {sc.description}
                </p>
                <span
                  className={`mt-auto pt-3 font-mono text-[11px] font-medium ${
                    isSelected ? 'text-accent' : 'text-ink-subtle'
                  }`}
                >
                  {sc.priorityLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Part 3: User Inputs Panel */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Link &amp; Channel Requirements
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Recommendations recalculate immediately as you change any input.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadScenarioDefaults(scenarioId)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-slate-300 hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset scenario defaults
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {/* Available Eb/N0 */}
          <div className="rounded-lg border border-line bg-canvas/50 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="rec-ebn0-slider"
                className="text-xs font-medium text-ink"
              >
                Available Eb/N₀
              </label>
              <span className="font-mono text-xl font-semibold tabular-nums text-accent">
                {ebN0Db >= 0 ? `+${ebN0Db.toFixed(1)}` : ebN0Db.toFixed(1)}{' '}
                <span className="text-xs font-normal text-ink-subtle">dB</span>
              </span>
            </div>
            <div className="relative mt-4 flex items-center">
              <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{width: ebN0Pct}}
                />
              </div>
              <input
                id="rec-ebn0-slider"
                type="range"
                min={-2}
                max={24}
                step={0.5}
                value={ebN0Db}
                onChange={(e) => setEbN0Db(parseFloat(e.target.value))}
                className="rf-slider relative z-10"
              />
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-ink-subtle">
              <span>-2 dB</span>
              <span>4 dB</span>
              <span>10 dB</span>
              <span>16 dB</span>
              <span>24 dB</span>
            </div>
          </div>

          {/* Target BER */}
          <div className="rounded-lg border border-line bg-canvas/50 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-ink">Target BER</span>
              <span className="font-mono text-sm font-semibold text-accent">
                ≤ {activeBerLabel}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ENERGY_TARGET_BER_PRESETS.map((p) => {
                const active = Math.abs(targetBer - p.value) < 1e-12;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => handleBerPreset(p.value)}
                    className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-medium transition-colors ${
                      active
                        ? 'border-accent bg-accent text-white'
                        : 'border-line bg-surface text-ink hover:border-slate-300'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
              <input
                type="text"
                inputMode="decimal"
                aria-label="Custom target BER"
                value={targetBerInput}
                onChange={(e) => handleCustomBerChange(e.target.value)}
                placeholder="e.g. 1e-4"
                className={`w-28 rounded-md border bg-surface px-2.5 py-1.5 font-mono text-xs text-ink outline-none focus:border-accent ${
                  targetBerError ? 'border-rose-500' : 'border-line'
                }`}
              />
            </div>
            {targetBerError && (
              <p className="mt-1.5 text-[11px] text-rose-600" role="alert">
                {targetBerError}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {/* Available Bandwidth */}
          <div>
            <label
              htmlFor="rec-bw-input"
              className="block text-xs font-medium text-ink-subtle"
            >
              Available Bandwidth (kHz)
            </label>
            <input
              id="rec-bw-input"
              type="number"
              min={0.1}
              step="any"
              value={availableBwInput}
              onChange={(e) => handleBwChange(e.target.value)}
              className={`mt-1.5 w-full rounded-lg border bg-canvas px-3 py-2 font-mono text-sm text-ink outline-none focus:border-accent ${
                availableBwError ? 'border-rose-500' : 'border-line'
              }`}
            />
            {availableBwError && (
              <p className="mt-1 text-[11px] text-rose-600" role="alert">
                {availableBwError}
              </p>
            )}
          </div>

          {/* Required Bit Rate */}
          <div>
            <label
              htmlFor="rec-rb-input"
              className="block text-xs font-medium text-ink-subtle"
            >
              Required Bit Rate Rb (kbps)
            </label>
            <input
              id="rec-rb-input"
              type="number"
              min={0.1}
              step="any"
              value={requiredRbInput}
              onChange={(e) => handleRbChange(e.target.value)}
              className={`mt-1.5 w-full rounded-lg border bg-canvas px-3 py-2 font-mono text-sm text-ink outline-none focus:border-accent ${
                requiredRbError ? 'border-rose-500' : 'border-line'
              }`}
            />
            {requiredRbError && (
              <p className="mt-1 text-[11px] text-rose-600" role="alert">
                {requiredRbError}
              </p>
            )}
          </div>

          {/* Roll-off Factor */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="rec-rolloff-slider"
                className="text-xs font-medium text-ink-subtle"
              >
                Roll-Off Factor α
              </label>
              <span className="font-mono text-xs font-semibold tabular-nums text-accent">
                {rollOff.toFixed(1)}
              </span>
            </div>
            <input
              id="rec-rolloff-slider"
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={rollOff}
              onChange={(e) =>
                setRollOff(normalizeRollOff(parseFloat(e.target.value)))
              }
              className="rf-slider mt-3"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-subtle">
              <span>0.0</span>
              <span>0.5</span>
              <span>1.0</span>
            </div>
          </div>
        </div>
      </section>

      {/* Part 4: Prominent Recommended Modulation Result */}
      <section
        className="rounded-xl border-2 bg-surface p-6 shadow-xs"
        style={{borderColor: recColor}}
        aria-label="Recommended modulation result"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="font-mono text-xs font-semibold uppercase tracking-wide"
                style={{color: recColor}}
              >
                Recommended Modulation
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium ${
                  rec.meetsTargetBer ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {rec.meetsTargetBer ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Meets target BER
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    Target BER not met
                  </>
                )}
              </span>
              {rec.fitsBandwidth !== null && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    rec.fitsBandwidth ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {rec.fitsBandwidth ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Fits available BW
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Exceeds available BW
                    </>
                  )}
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <h2
                className="font-display text-3xl font-bold tracking-tight sm:text-4xl"
                style={{color: recColor}}
              >
                {rec.scheme}
              </h2>
              <span className="font-display text-base font-medium text-ink">
                {result.headline}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {result.explanation}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink-subtle">
              <strong className="text-ink">Trade-off:</strong>{' '}
              {result.tradeOffNote}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onApplyModulation(rec.scheme)}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
            style={{backgroundColor: recColor}}
          >
            Test {rec.scheme} in Lab
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* 6-stat readout */}
        <div className="mt-6 grid gap-3 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-lg bg-canvas p-3">
            <p className="text-[11px] font-medium text-ink-subtle">
              Theoretical BER
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
              {formatTheoryRate(rec.ber)}
            </p>
            <p className="text-[10px] text-ink-subtle">
              {rec.berExact ? 'Exact formula' : 'Approximation'}
            </p>
          </div>

          <div className="rounded-lg bg-canvas p-3">
            <p className="text-[11px] font-medium text-ink-subtle">
              Theoretical SER
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
              {formatTheoryRate(rec.ser)}
            </p>
            <p className="text-[10px] text-ink-subtle">
              {rec.serExact ? 'Exact formula' : 'Approximation'}
            </p>
          </div>

          <div className="rounded-lg bg-canvas p-3">
            <p className="text-[11px] font-medium text-ink-subtle">
              Bits / Symbol
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
              {rec.bitsPerSymbol}
            </p>
            <p className="text-[10px] text-ink-subtle">k = log₂(M)</p>
          </div>

          <div className="rounded-lg bg-canvas p-3">
            <p className="text-[11px] font-medium text-ink-subtle">
              Est. Bandwidth
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
              {formatKhz(rec.requiredBandwidthKhz)}
            </p>
            <p className="text-[10px] text-ink-subtle">
              Budget: {formatKhz(result.inputs.availableBandwidthKhz)}
            </p>
          </div>

          <div className="rounded-lg bg-canvas p-3">
            <p className="text-[11px] font-medium text-ink-subtle">
              Spectral Efficiency
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
              {rec.spectralEfficiency.toFixed(2)}
            </p>
            <p className="text-[10px] text-ink-subtle">bit/s/Hz</p>
          </div>

          <div className="rounded-lg bg-canvas p-3">
            <p className="text-[11px] font-medium text-ink-subtle">
              Required Eb/N₀
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
              {rec.requiredEbN0Db !== null
                ? `${rec.requiredEbN0Db.toFixed(2)} dB`
                : '—'}
            </p>
            <p
              className={`text-[10px] font-medium ${
                rec.ebN0MarginDb === null
                  ? 'text-ink-subtle'
                  : rec.ebN0MarginDb >= 0
                    ? 'text-emerald-700'
                    : 'text-rose-600'
              }`}
            >
              {rec.ebN0MarginDb !== null
                ? `${rec.ebN0MarginDb >= 0 ? '+' : ''}${rec.ebN0MarginDb.toFixed(2)} dB margin`
                : 'Out of range'}
            </p>
          </div>
        </div>

        {/* Scenario Caveat (e.g., Campus Wi-Fi congestion notice) */}
        {result.scenario.caveat && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/75 p-3.5 text-xs leading-relaxed text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>Real-world limitation:</strong> {result.scenario.caveat}
            </div>
          </div>
        )}
      </section>

      {/* Part 5: Visual Comparison Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Chart 1: Theoretical BER vs Target (log scale) */}
        <section className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-ink">
                Theoretical BER vs. Target ({activeBerLabel})
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                Log scale (10⁻⁷ to 10⁰) at Eb/N₀ = {result.inputs.ebN0Db.toFixed(1)} dB. Shorter bar = lower error rate.
              </p>
            </div>
          </div>

          <div className="relative mt-5 space-y-4">
            {/* Dashed vertical target line */}
            <div
              className="pointer-events-none absolute top-0 bottom-6 z-10 border-l-2 border-dashed border-slate-700"
              style={{left: `${targetBerLinePct}%`}}
            >
              <span className="absolute -top-4 -translate-x-1/2 whitespace-nowrap rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-white">
                Target {activeBerLabel}
              </span>
            </div>

            {result.allEvaluations.map((ev) => {
              const color = MODULATION_COLORS[ev.scheme];
              const pct = Math.max(2, berToPct(ev.ber));
              return (
                <div
                  key={`ber-${ev.scheme}`}
                  className={`rounded-lg p-2 transition-colors ${
                    ev.isRecommended
                      ? 'bg-accent-soft/60 ring-2'
                      : 'bg-transparent'
                  }`}
                  style={
                    ev.isRecommended
                      ? ({'--tw-ring-color': color} as CSSProperties)
                      : undefined
                  }
                >
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold" style={{color}}>
                      {ev.scheme}
                      {ev.isRecommended && (
                        <span className="ml-2 font-sans text-[10px] font-semibold uppercase tracking-wide text-ink">
                          Recommended
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-ink">
                      {formatTheoryRate(ev.ber)}{' '}
                      <span
                        className={
                          ev.meetsTargetBer
                            ? 'text-emerald-700'
                            : 'text-rose-600'
                        }
                      >
                        ({ev.meetsTargetBer ? 'pass' : 'fail'})
                      </span>
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded bg-canvas">
                    <div
                      className="h-full rounded transition-all duration-200"
                      style={{width: `${pct}%`, backgroundColor: color}}
                    />
                  </div>
                </div>
              );
            })}

            <div className="flex justify-between font-mono text-[10px] text-ink-subtle">
              <span>10⁻⁷</span>
              <span>10⁻⁵</span>
              <span>10⁻³</span>
              <span>10⁻¹</span>
              <span>10⁰</span>
            </div>
          </div>
        </section>

        {/* Chart 2: Spectral Efficiency Comparison */}
        <section className="rounded-xl border border-line bg-surface p-6">
          <div>
            <h3 className="font-display text-base font-semibold text-ink">
              Spectral Efficiency &amp; Bandwidth Fit
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              η = k / (1 + α) at α = {result.inputs.rollOff.toFixed(1)}. Higher bar = more bits per Hz of spectrum.
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {result.allEvaluations.map((ev) => {
              const color = MODULATION_COLORS[ev.scheme];
              const pct = Math.max(
                4,
                (ev.spectralEfficiency / maxSpecEff) * 100,
              );
              return (
                <div
                  key={`eff-${ev.scheme}`}
                  className={`rounded-lg p-2 transition-colors ${
                    ev.isRecommended
                      ? 'bg-accent-soft/60 ring-2'
                      : 'bg-transparent'
                  }`}
                  style={
                    ev.isRecommended
                      ? ({'--tw-ring-color': color} as CSSProperties)
                      : undefined
                  }
                >
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold" style={{color}}>
                      {ev.scheme}
                      {ev.isRecommended && (
                        <span className="ml-2 font-sans text-[10px] font-semibold uppercase tracking-wide text-ink">
                          Recommended
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-ink">
                      {ev.spectralEfficiency.toFixed(2)} bit/s/Hz ·{' '}
                      <span
                        className={
                          ev.fitsBandwidth === false
                            ? 'text-amber-700'
                            : 'text-ink-subtle'
                        }
                      >
                        {formatKhz(ev.requiredBandwidthKhz)}
                      </span>
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded bg-canvas">
                    <div
                      className="h-full rounded transition-all duration-200"
                      style={{width: `${pct}%`, backgroundColor: color}}
                    />
                  </div>
                </div>
              );
            })}

            <div className="flex justify-between font-mono text-[10px] text-ink-subtle">
              <span>0</span>
              <span>{(maxSpecEff * 0.25).toFixed(1)}</span>
              <span>{(maxSpecEff * 0.5).toFixed(1)}</span>
              <span>{(maxSpecEff * 0.75).toFixed(1)}</span>
              <span>{maxSpecEff.toFixed(1)} bit/s/Hz</span>
            </div>
          </div>
        </section>
      </div>

      {/* Part 5: Full Comparison Table */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-ink">
            Modulation Evaluation Table
          </h2>
          <span className="text-xs text-ink-subtle">
            Theoretical AWGN values (not simulated Monte Carlo counts)
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                <th className="py-2.5 pr-4">Modulation</th>
                <th className="py-2.5 px-3 text-right">k</th>
                <th className="py-2.5 px-3 text-right">Theoretical BER</th>
                <th className="py-2.5 px-3 text-right">Theoretical SER</th>
                <th className="py-2.5 px-3 text-right">Req. Eb/N₀</th>
                <th className="py-2.5 px-3 text-right">Bandwidth (B)</th>
                <th className="py-2.5 px-3 text-right">Spectral Eff. (η)</th>
                <th className="py-2.5 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
              {result.allEvaluations.map((ev) => {
                const color = MODULATION_COLORS[ev.scheme];
                return (
                  <tr
                    key={`tbl-${ev.scheme}`}
                    className={
                      ev.isRecommended ? 'bg-accent-soft/50' : 'hover:bg-canvas/70'
                    }
                  >
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2 font-semibold" style={{color}}>
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{backgroundColor: color}}
                        />
                        {ev.scheme}
                      </div>
                      {ev.isRecommended && (
                        <div className="mt-0.5 font-sans text-[10px] font-semibold uppercase tracking-wide text-accent">
                          Recommended
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">{ev.bitsPerSymbol}</td>
                    <td className="py-3 px-3 text-right">
                      <div>{formatTheoryRate(ev.ber)}</div>
                      <div className="font-sans text-[10px] text-ink-subtle">
                        {ev.berExact ? 'Exact' : 'Approx.'}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right text-ink-muted">
                      {formatTheoryRate(ev.ser)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div>
                        {ev.requiredEbN0Db !== null
                          ? `${ev.requiredEbN0Db.toFixed(2)} dB`
                          : '—'}
                      </div>
                      {ev.ebN0MarginDb !== null && (
                        <div
                          className={`font-sans text-[10px] ${
                            ev.ebN0MarginDb >= 0
                              ? 'text-emerald-700'
                              : 'text-rose-600'
                          }`}
                        >
                          {ev.ebN0MarginDb >= 0 ? '+' : ''}
                          {ev.ebN0MarginDb.toFixed(2)} dB
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div>{formatKhz(ev.requiredBandwidthKhz)}</div>
                      {ev.fitsBandwidth !== null && (
                        <div
                          className={`font-sans text-[10px] ${
                            ev.fitsBandwidth
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {ev.fitsBandwidth ? 'Fits' : 'Exceeds'}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {ev.spectralEfficiency.toFixed(2)} bit/s/Hz
                    </td>
                    <td className="py-3 pl-3 text-right font-sans text-xs">
                      <span
                        className={
                          ev.meetsTargetBer
                            ? 'font-medium text-emerald-700'
                            : 'font-medium text-rose-600'
                        }
                      >
                        {ev.meetsTargetBer ? 'BER Met' : 'BER Missed'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Alternatives Breakdown */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-ink">
          Why the Other Modulations Were Not Selected
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {result.alternatives.map((alt) => {
            const color = MODULATION_COLORS[alt.scheme];
            return (
              <div
                key={`alt-${alt.scheme}`}
                className="rounded-xl border border-line bg-surface p-5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-base font-semibold" style={{color}}>
                    {alt.scheme}
                  </span>
                  <span className="font-mono text-[11px] text-ink-subtle">
                    {alt.bitsPerSymbol} bit/sym · {alt.spectralEfficiency.toFixed(2)} bit/s/Hz
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
                  {alt.alternativeReason}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Part 6: Scenario Assumptions & Theory vs. Simulation Distinction */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-ink">
            Scenario Assumptions ({result.scenario.shortTitle})
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-ink-muted">
            {result.scenario.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-ink">
            Theoretical vs. Simulated Results
          </h2>
          <p className="mt-3 text-xs leading-relaxed text-ink-muted">
            All BER, SER, required <span className="font-mono text-ink">Eb/N₀</span>,
            and bandwidth values on this page are{' '}
            <strong className="text-ink">analytical theoretical calculations</strong>{' '}
            (exact formulas for BPSK and Gray-coded QPSK; standard high-SNR
            approximations for 8-PSK and 16-QAM).
          </p>
          <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
            To compare these predictions against noisy Monte Carlo bit-level
            experiments, click <strong className="text-ink">Test {rec.scheme} in Lab</strong>{' '}
            above or visit <strong className="text-ink">Performance Analysis</strong>.
          </p>
        </section>
      </div>
    </div>
  );
}
