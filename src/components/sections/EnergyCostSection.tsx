import {useMemo, useState} from 'react';
import {
  MODULATION_COLORS,
  MODULATION_SCHEMES,
} from '../../data/communicationConcepts';
import {
  DEFAULT_AVAILABLE_BANDWIDTH_KHZ,
  DEFAULT_MONTHLY_COST_ETB_PER_KHZ,
  ENERGY_TARGET_BER_PRESETS,
  computeEnergyCostAnalysis,
  formatBaud,
  formatEtb,
  formatKhz,
} from '../../utils/energyCost';
import {normalizeRollOff} from '../../utils/pulseShaping';

interface EnergyCostSectionProps {
  rollOff: number;
  bitRateBps: number;
  onChangeRollOff: (value: number) => void;
  onChangeBitRate: (bps: number) => void;
}

interface BarDatum {
  key: string;
  label: string;
  sublabel?: string;
  value: number | null;
  displayValue: string;
  color: string;
  dashedOutline?: boolean;
  statusNote?: string;
}

interface VerticalBarChartProps {
  title: string;
  subtitle: string;
  yAxisLabel: string;
  data: BarDatum[];
  formatTick: (val: number) => string;
  referenceLine?: {
    value: number;
    label: string;
    color?: string;
  };
  minOverride?: number;
  legendItems: {label: string; swatch?: string; dashed?: boolean}[];
  emptyMessage?: string;
}

function getNiceMax(rawMax: number): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 10;
  const exp = Math.floor(Math.log10(rawMax));
  const pow = 10 ** exp;
  const frac = rawMax / pow;
  if (frac <= 1.2) return 1.2 * pow;
  if (frac <= 1.5) return 1.5 * pow;
  if (frac <= 2) return 2 * pow;
  if (frac <= 2.5) return 2.5 * pow;
  if (frac <= 3) return 3 * pow;
  if (frac <= 4) return 4 * pow;
  if (frac <= 5) return 5 * pow;
  if (frac <= 6) return 6 * pow;
  if (frac <= 8) return 8 * pow;
  return 10 * pow;
}

function VerticalBarChart({
  title,
  subtitle,
  yAxisLabel,
  data,
  formatTick,
  referenceLine,
  minOverride = 0,
  legendItems,
  emptyMessage = 'No valid data to display for current inputs.',
}: VerticalBarChartProps) {
  const validValues = data
    .map((d) => d.value)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  if (validValues.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface p-6">
        <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
        <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
        <div className="mt-6 flex h-56 items-center justify-center rounded-lg border border-dashed border-line bg-canvas px-4 text-center text-xs text-ink-muted">
          {emptyMessage}
        </div>
      </div>
    );
  }

  const maxData = Math.max(...validValues);
  const rawMax =
    referenceLine && Number.isFinite(referenceLine.value)
      ? Math.max(maxData, referenceLine.value * 1.05)
      : maxData * 1.12;
  const yMin = Math.min(minOverride, ...validValues);
  const yMax = getNiceMax(Math.max(rawMax, yMin + 1e-6));
  const ySpan = Math.max(1e-9, yMax - yMin);

  const width = 520;
  const height = 270;
  const padLeft = 68;
  const padRight = 24;
  const padTop = 26;
  const padBottom = 54;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yToPx = (val: number) =>
    padTop + plotH - ((val - yMin) / ySpan) * plotH;

  const tickCount = 4;
  const ticks = Array.from({length: tickCount + 1}, (_, i) => {
    return yMin + (ySpan * i) / tickCount;
  });

  const slotW = plotW / data.length;
  const barW = Math.min(62, slotW * 0.56);

  return (
    <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-ink">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
        </div>
        <span className="font-mono text-[11px] text-ink-subtle">
          {yAxisLabel}
        </span>
      </div>

      <div className="mt-4 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[320px]"
          role="img"
          aria-label={title}
        >
          {/* Horizontal gridlines & Y ticks */}
          {ticks.map((tick, idx) => {
            const y = yToPx(tick);
            return (
              <g key={`tick-${idx}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={idx === 0 ? '#94a3b8' : '#e2e8f0'}
                  strokeWidth={idx === 0 ? 1.2 : 1}
                  strokeDasharray={idx === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {formatTick(tick)}
                </text>
              </g>
            );
          })}

          {/* Reference line */}
          {referenceLine &&
            referenceLine.value >= yMin &&
            referenceLine.value <= yMax && (
              <g>
                <line
                  x1={padLeft}
                  y1={yToPx(referenceLine.value)}
                  x2={width - padRight}
                  y2={yToPx(referenceLine.value)}
                  stroke={referenceLine.color ?? '#0f172a'}
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                <text
                  x={width - padRight}
                  y={Math.max(12, yToPx(referenceLine.value) - 5)}
                  textAnchor="end"
                  className="fill-slate-700 font-mono text-[10px] font-medium"
                >
                  {referenceLine.label}
                </text>
              </g>
            )}

          {/* Bars */}
          {data.map((item, idx) => {
            const cx = padLeft + slotW * idx + slotW / 2;
            const x = cx - barW / 2;
            const hasVal = item.value !== null && Number.isFinite(item.value);
            const barTop = hasVal ? yToPx(item.value as number) : padTop + plotH;
            const barH = Math.max(0, padTop + plotH - barTop);

            return (
              <g key={item.key}>
                {hasVal ? (
                  <>
                    <rect
                      x={x}
                      y={barTop}
                      width={barW}
                      height={barH}
                      rx={5}
                      fill={item.color}
                      fillOpacity={item.dashedOutline ? 0.8 : 0.92}
                      stroke={item.dashedOutline ? '#0f172a' : 'none'}
                      strokeWidth={item.dashedOutline ? 1.2 : 0}
                      strokeDasharray={item.dashedOutline ? '4 2' : undefined}
                    />
                    <text
                      x={cx}
                      y={Math.max(13, barTop - 6)}
                      textAnchor="middle"
                      className="fill-slate-900 font-mono text-[11px] font-semibold"
                    >
                      {item.displayValue}
                    </text>
                  </>
                ) : (
                  <text
                    x={cx}
                    y={padTop + plotH - 8}
                    textAnchor="middle"
                    className="fill-slate-400 font-mono text-[10px]"
                  >
                    {item.statusNote ?? 'N/A'}
                  </text>
                )}

                <text
                  x={cx}
                  y={padTop + plotH + 18}
                  textAnchor="middle"
                  className="font-mono text-[11px] font-semibold"
                  fill={item.color}
                >
                  {item.label}
                </text>
                {item.sublabel && (
                  <text
                    x={cx}
                    y={padTop + plotH + 33}
                    textAnchor="middle"
                    className="fill-slate-500 font-mono text-[9.5px]"
                  >
                    {item.sublabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[11px] text-ink-muted">
        {legendItems.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            {item.dashed ? (
              <span className="inline-block h-0 w-4 border-t-2 border-dashed border-slate-700" />
            ) : (
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{backgroundColor: item.swatch ?? '#475569'}}
              />
            )}
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const BIT_RATE_KBPS_PRESETS = [1, 10, 100, 1000];
const AVAIL_BW_PRESETS = [10, 25, 100, 500];

export function EnergyCostSection({
  rollOff,
  bitRateBps,
  onChangeRollOff,
  onChangeBitRate,
}: EnergyCostSectionProps) {
  const [targetBer, setTargetBer] = useState<number>(1e-3);
  const [targetBerInput, setTargetBerInput] = useState<string>('0.001');
  const [targetBerError, setTargetBerError] = useState<string | null>(null);

  const [bitRateKbpsInput, setBitRateKbpsInput] = useState<string>(() =>
    String(Math.round((bitRateBps / 1000) * 1000) / 1000),
  );
  const [bitRateError, setBitRateError] = useState<string | null>(null);

  const [availableBwKhz, setAvailableBwKhz] = useState<number>(
    DEFAULT_AVAILABLE_BANDWIDTH_KHZ,
  );
  const [availableBwInput, setAvailableBwInput] = useState<string>(
    String(DEFAULT_AVAILABLE_BANDWIDTH_KHZ),
  );
  const [availableBwError, setAvailableBwError] = useState<string | null>(null);

  const [monthlyCostEtb, setMonthlyCostEtb] = useState<number>(
    DEFAULT_MONTHLY_COST_ETB_PER_KHZ,
  );
  const [monthlyCostInput, setMonthlyCostInput] = useState<string>(
    String(DEFAULT_MONTHLY_COST_ETB_PER_KHZ),
  );
  const [monthlyCostError, setMonthlyCostError] = useState<string | null>(null);

  const analysis = useMemo(
    () =>
      computeEnergyCostAnalysis({
        targetBer,
        bitRateBps,
        rollOff,
        availableBandwidthKhz: availableBwKhz,
        monthlyCostPerKhzEtb: monthlyCostEtb,
      }),
    [targetBer, bitRateBps, rollOff, availableBwKhz, monthlyCostEtb],
  );

  const handleSelectBerPreset = (value: number) => {
    setTargetBer(value);
    setTargetBerInput(value.toString());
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
      setTargetBerError('Target BER must be > 0 and < 0.5 (e.g. 1e-3 or 0.0001).');
      return;
    }
    setTargetBerError(null);
    setTargetBer(parsed);
  };

  const handleBitRateKbpsChange = (raw: string) => {
    setBitRateKbpsInput(raw);
    if (raw.trim() === '') {
      setBitRateError('Enter a positive bit rate in kbps.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setBitRateError('Bit rate Rb must be greater than 0 kbps.');
      return;
    }
    if (parsed > 1_000_000) {
      setBitRateError('Keep Rb ≤ 1,000,000 kbps (1 Gbps).');
      return;
    }
    setBitRateError(null);
    onChangeBitRate(parsed * 1000);
  };

  const handleSelectBitRatePreset = (kbps: number) => {
    setBitRateKbpsInput(String(kbps));
    setBitRateError(null);
    onChangeBitRate(kbps * 1000);
  };

  const handleAvailableBwChange = (raw: string) => {
    setAvailableBwInput(raw);
    if (raw.trim() === '') {
      setAvailableBwError('Enter an available bandwidth in kHz.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setAvailableBwError('Available bandwidth must be greater than 0 kHz.');
      return;
    }
    if (parsed > 1_000_000) {
      setAvailableBwError('Keep available bandwidth ≤ 1,000,000 kHz.');
      return;
    }
    setAvailableBwError(null);
    setAvailableBwKhz(parsed);
  };

  const handleSelectAvailBwPreset = (khz: number) => {
    setAvailableBwKhz(khz);
    setAvailableBwInput(String(khz));
    setAvailableBwError(null);
  };

  const handleMonthlyCostChange = (raw: string) => {
    setMonthlyCostInput(raw);
    if (raw.trim() === '') {
      setMonthlyCostError('Enter a non-negative cost in ETB/kHz/month.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setMonthlyCostError('Spectrum cost cannot be negative.');
      return;
    }
    if (parsed > 1_000_000) {
      setMonthlyCostError('Keep cost ≤ 1,000,000 ETB/kHz/month.');
      return;
    }
    setMonthlyCostError(null);
    setMonthlyCostEtb(parsed);
  };

  const handleResetMonthlyCost = () => {
    setMonthlyCostEtb(DEFAULT_MONTHLY_COST_ETB_PER_KHZ);
    setMonthlyCostInput(String(DEFAULT_MONTHLY_COST_ETB_PER_KHZ));
    setMonthlyCostError(null);
  };

  // Summary metrics
  const lowestEnergyRow = analysis.rows.find(
    (r) => r.scheme === analysis.lowestEnergyScheme,
  );
  const tiedLowestSchemes = analysis.rows
    .filter(
      (r) =>
        r.requiredEbN0Db !== null &&
        analysis.lowestRequiredEbN0Db !== null &&
        Math.abs(r.requiredEbN0Db - analysis.lowestRequiredEbN0Db) < 0.01,
    )
    .map((r) => r.scheme);

  const highestRelEnergyRow = [...analysis.rows]
    .filter((r) => r.relativeEnergy !== null)
    .sort((a, b) => (b.relativeEnergy ?? 0) - (a.relativeEnergy ?? 0))[0];

  const qam16Row = analysis.rows.find((r) => r.scheme === '16-QAM');
  const bpskRow = analysis.rows.find((r) => r.scheme === 'BPSK');

  // Chart datasets
  const ebN0ChartData: BarDatum[] = analysis.rows.map((row) => ({
    key: `ebn0-${row.scheme}`,
    label: row.scheme,
    sublabel: row.berExact ? 'Exact' : 'Approx.',
    value: row.requiredEbN0Db,
    displayValue:
      row.requiredEbN0Db !== null ? `${row.requiredEbN0Db.toFixed(2)} dB` : '—',
    color: MODULATION_COLORS[row.scheme],
    dashedOutline: !row.berExact,
    statusNote:
      row.energyStatus === 'invalid-target' ? 'Invalid BER' : 'Out of range',
  }));

  const relEnergyChartData: BarDatum[] = analysis.rows.map((row) => ({
    key: `rel-${row.scheme}`,
    label: row.scheme,
    sublabel: row.requiredEbN0Db !== null ? `${row.requiredEbN0Db.toFixed(2)} dB` : undefined,
    value: row.relativeEnergy,
    displayValue:
      row.relativeEnergy !== null ? `${row.relativeEnergy.toFixed(2)}×` : '—',
    color: MODULATION_COLORS[row.scheme],
    dashedOutline: !row.berExact,
    statusNote:
      row.energyStatus === 'invalid-target' ? 'Invalid BER' : 'Out of range',
  }));

  const costChartData: BarDatum[] = analysis.rows.map((row) => ({
    key: `cost-${row.scheme}`,
    label: row.scheme,
    sublabel: formatKhz(row.requiredBandwidthKhz),
    value: row.annualSpectrumCostEtb,
    displayValue: formatEtb(row.annualSpectrumCostEtb, 0),
    color: MODULATION_COLORS[row.scheme],
  }));

  const activeBerLabel =
    ENERGY_TARGET_BER_PRESETS.find((p) => Math.abs(p.value - targetBer) < 1e-12)
      ?.label ?? targetBer.toExponential(1);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
          Energy &amp; Cost Analysis
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-muted">
          Compare required bit energy (<span className="font-mono text-ink">Eb/N₀</span>),
          relative linear energy, required transmission bandwidth, and
          illustrative annual spectrum cost across BPSK, QPSK, 8-PSK, and
          16-QAM under matched target BER and bit-rate constraints.
        </p>
      </div>

      {/* Controls Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Part 1: Target BER Control Card */}
        <section className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">
                Target BER Requirement
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Solves theoretical BER equations numerically via bisection over
                [−15, 35] dB.
              </p>
            </div>
            <span className="font-mono text-2xl font-semibold tabular-nums text-accent">
              {activeBerLabel}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {ENERGY_TARGET_BER_PRESETS.map((preset) => {
              const isSelected = Math.abs(targetBer - preset.value) < 1e-12;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleSelectBerPreset(preset.value)}
                  className={`rounded-lg border px-3.5 py-2 font-mono text-xs font-medium transition-colors ${
                    isSelected
                      ? 'border-accent bg-accent text-white'
                      : 'border-line bg-canvas text-ink hover:border-slate-300'
                  }`}
                >
                  BER = {preset.label}
                </button>
              );
            })}
          </div>

          <div className="mt-4 border-t border-line pt-4">
            <label
              htmlFor="energy-custom-ber"
              className="block text-xs font-medium text-ink-subtle"
            >
              Or enter a custom target BER (0 &lt; BER &lt; 0.5)
            </label>
            <div className="mt-1.5 flex items-center gap-3">
              <input
                id="energy-custom-ber"
                type="text"
                inputMode="decimal"
                value={targetBerInput}
                onChange={(e) => handleCustomBerChange(e.target.value)}
                placeholder="e.g. 0.001 or 1e-4"
                className={`w-44 rounded-lg border bg-canvas px-3 py-2 font-mono text-xs text-ink outline-none transition-colors focus:border-accent ${
                  targetBerError ? 'border-rose-500' : 'border-line'
                }`}
              />
              <span className="text-[11px] text-ink-subtle">
                Accepts decimal or scientific notation
              </span>
            </div>
            {targetBerError && (
              <p className="mt-1.5 text-xs text-rose-600" role="alert">
                {targetBerError}
              </p>
            )}
          </div>
        </section>

        {/* Part 3: Spectrum & Cost Parameters Card */}
        <section className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-ink">
              Bandwidth &amp; Spectrum Cost Inputs
            </h2>
            <span className="font-mono text-[11px] font-medium text-amber-700">
              Illustrative rate: {monthlyCostEtb} ETB/kHz/mo
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {/* Common Information Bit Rate Rb */}
            <div>
              <label
                htmlFor="energy-bitrate-input"
                className="block text-xs font-medium text-ink-subtle"
              >
                Information Bit Rate Rb (kbps)
              </label>
              <input
                id="energy-bitrate-input"
                type="number"
                min={0.01}
                step="any"
                value={bitRateKbpsInput}
                onChange={(e) => handleBitRateKbpsChange(e.target.value)}
                className={`mt-1.5 w-full rounded-lg border bg-canvas px-3 py-2 font-mono text-sm text-ink outline-none transition-colors focus:border-accent ${
                  bitRateError ? 'border-rose-500' : 'border-line'
                }`}
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {BIT_RATE_KBPS_PRESETS.map((kbps) => (
                  <button
                    key={kbps}
                    type="button"
                    onClick={() => handleSelectBitRatePreset(kbps)}
                    className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted hover:border-slate-300 hover:text-ink"
                  >
                    {kbps >= 1000 ? `${kbps / 1000} Mbps` : `${kbps} kbps`}
                  </button>
                ))}
              </div>
              {bitRateError && (
                <p className="mt-1 text-[11px] text-rose-600" role="alert">
                  {bitRateError}
                </p>
              )}
            </div>

            {/* Available Bandwidth */}
            <div>
              <label
                htmlFor="energy-avail-bw"
                className="block text-xs font-medium text-ink-subtle"
              >
                Available Bandwidth (kHz)
              </label>
              <input
                id="energy-avail-bw"
                type="number"
                min={0.01}
                step="any"
                value={availableBwInput}
                onChange={(e) => handleAvailableBwChange(e.target.value)}
                className={`mt-1.5 w-full rounded-lg border bg-canvas px-3 py-2 font-mono text-sm text-ink outline-none transition-colors focus:border-accent ${
                  availableBwError ? 'border-rose-500' : 'border-line'
                }`}
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {AVAIL_BW_PRESETS.map((khz) => (
                  <button
                    key={khz}
                    type="button"
                    onClick={() => handleSelectAvailBwPreset(khz)}
                    className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted hover:border-slate-300 hover:text-ink"
                  >
                    {khz} kHz
                  </button>
                ))}
              </div>
              {availableBwError && (
                <p className="mt-1 text-[11px] text-rose-600" role="alert">
                  {availableBwError}
                </p>
              )}
            </div>

            {/* Roll-off factor alpha */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="energy-rolloff-slider"
                  className="text-xs font-medium text-ink-subtle"
                >
                  Roll-Off Factor α
                </label>
                <span className="font-mono text-xs font-semibold tabular-nums text-accent">
                  {rollOff.toFixed(1)}
                </span>
              </div>
              <input
                id="energy-rolloff-slider"
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={rollOff}
                onChange={(e) =>
                  onChangeRollOff(normalizeRollOff(parseFloat(e.target.value)))
                }
                className="rf-slider mt-3"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-subtle">
                <span>0.0</span>
                <span>0.5</span>
                <span>1.0</span>
              </div>
            </div>

            {/* Monthly spectrum cost */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="energy-monthly-cost"
                  className="text-xs font-medium text-ink-subtle"
                >
                  Monthly Cost (ETB/kHz)
                </label>
                {monthlyCostEtb !== DEFAULT_MONTHLY_COST_ETB_PER_KHZ && (
                  <button
                    type="button"
                    onClick={handleResetMonthlyCost}
                    className="text-[10px] font-medium text-accent hover:underline"
                  >
                    Reset 80
                  </button>
                )}
              </div>
              <input
                id="energy-monthly-cost"
                type="number"
                min={0}
                step="any"
                value={monthlyCostInput}
                onChange={(e) => handleMonthlyCostChange(e.target.value)}
                className={`mt-1.5 w-full rounded-lg border bg-canvas px-3 py-2 font-mono text-sm text-ink outline-none transition-colors focus:border-accent ${
                  monthlyCostError ? 'border-rose-500' : 'border-line'
                }`}
              />
              <p className="mt-1 text-[10px] text-ink-subtle">
                Default 80 ETB/kHz/month (illustrative assumption)
              </p>
              {monthlyCostError && (
                <p className="mt-0.5 text-[11px] text-rose-600" role="alert">
                  {monthlyCostError}
                </p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-subtle">
            Lowest Required Eb/N₀
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {lowestEnergyRow?.requiredEbN0Db !== null &&
            lowestEnergyRow?.requiredEbN0Db !== undefined
              ? `${lowestEnergyRow.requiredEbN0Db.toFixed(2)} dB`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {tiedLowestSchemes.length > 0
              ? `${tiedLowestSchemes.join(' & ')} at BER = ${activeBerLabel}`
              : 'No valid solution'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-subtle">
            Peak Relative Energy
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {highestRelEnergyRow?.relativeEnergy !== null &&
            highestRelEnergyRow?.relativeEnergy !== undefined
              ? `${highestRelEnergyRow.relativeEnergy.toFixed(2)}×`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {highestRelEnergyRow
              ? `${highestRelEnergyRow.scheme} vs. lowest Eb/N₀ scheme`
              : 'No valid solution'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-subtle">
            Narrowest Bandwidth
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {qam16Row ? formatKhz(qam16Row.requiredBandwidthKhz) : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            16-QAM vs. {bpskRow ? formatKhz(bpskRow.requiredBandwidthKhz) : '—'}{' '}
            (BPSK)
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-subtle">
            16-QAM Annual Savings
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {qam16Row ? formatEtb(qam16Row.savingsVsBpskEtb, 0) : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            75% less spectrum cost than BPSK (illustrative)
          </p>
        </div>
      </div>

      {/* Part 4: Dynamic Comparison Table */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Energy &amp; Spectrum Cost Comparison Table
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Common bit rate{' '}
              <span className="font-mono text-ink">
                Rb = {(bitRateBps / 1000).toLocaleString('en-US', {maximumFractionDigits: 3})} kbps
              </span>
              , roll-off{' '}
              <span className="font-mono text-ink">α = {rollOff.toFixed(1)}</span>
              , target{' '}
              <span className="font-mono text-ink">BER = {activeBerLabel}</span>
              , available BW{' '}
              <span className="font-mono text-ink">
                {formatKhz(availableBwKhz)}
              </span>{' '}
              ({formatEtb(analysis.availableBandwidthAnnualCostEtb, 0)}/yr
              budget).
            </p>
          </div>
          <span className="text-[11px] text-ink-subtle">
            Cost formula: B(kHz) × {monthlyCostEtb} ETB × 12
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                <th className="py-2.5 pr-4">Modulation</th>
                <th className="py-2.5 px-3 text-right">Bits/Sym (k)</th>
                <th className="py-2.5 px-3 text-right">Req. Eb/N₀ (dB)</th>
                <th className="py-2.5 px-3 text-right">Relative Energy</th>
                <th className="py-2.5 px-3 text-right">Symbol Rate (Rs)</th>
                <th className="py-2.5 px-3 text-right">Req. Bandwidth (B)</th>
                <th className="py-2.5 pl-3 text-right">Est. Annual Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
              {analysis.rows.map((row) => {
                const color = MODULATION_COLORS[row.scheme];
                return (
                  <tr key={row.scheme} className="hover:bg-canvas/70">
                    <td className="py-3 pr-4">
                      <span
                        className="inline-flex items-center gap-2 font-semibold"
                        style={{color}}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{backgroundColor: color}}
                        />
                        {row.scheme}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">{row.bitsPerSymbol}</td>
                    <td className="py-3 px-3 text-right">
                      {row.requiredEbN0Db !== null ? (
                        <div>
                          <span className="font-semibold">
                            {row.requiredEbN0Db.toFixed(2)} dB
                          </span>
                          <div className="font-sans text-[10px] text-ink-subtle">
                            {row.berExact ? 'Exact' : 'Approx.'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-ink-subtle">
                          {row.energyStatus === 'invalid-target'
                            ? 'Invalid'
                            : 'Out of range'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {row.relativeEnergy !== null ? (
                        <div>
                          <span className="font-semibold">
                            {row.relativeEnergy.toFixed(2)}×
                          </span>
                          <div className="font-sans text-[10px] text-ink-subtle">
                            {row.requiredEbN0Linear !== null
                              ? `${row.requiredEbN0Linear.toFixed(2)} lin.`
                              : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="text-ink-subtle">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right text-ink-muted">
                      {formatBaud(row.symbolRateBaud)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="font-semibold">
                        {formatKhz(row.requiredBandwidthKhz)}
                      </div>
                      {row.fitsAvailableBandwidth !== null && (
                        <div
                          className={`font-sans text-[10px] font-medium ${
                            row.fitsAvailableBandwidth
                              ? 'text-emerald-700'
                              : 'text-rose-600'
                          }`}
                        >
                          {row.fitsAvailableBandwidth
                            ? 'Fits available BW'
                            : 'Exceeds available BW'}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="font-semibold">
                        {formatEtb(row.annualSpectrumCostEtb, 0)}/yr
                      </div>
                      <div className="font-sans text-[10px] text-ink-subtle">
                        {formatEtb(row.monthlySpectrumCostEtb, 0)}/mo
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Part 5: Visualizations */}
      <section className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <VerticalBarChart
            title={`Required Eb/N₀ at BER = ${activeBerLabel}`}
            subtitle="Lower bar indicates better energy efficiency per information bit."
            yAxisLabel="dB"
            data={ebN0ChartData}
            formatTick={(v) => `${v.toFixed(1)} dB`}
            legendItems={[
              ...MODULATION_SCHEMES.map((s) => ({
                label: s,
                swatch: MODULATION_COLORS[s],
              })),
              {label: 'Dashed border = approximation', dashed: true},
            ]}
            emptyMessage="Adjust the target BER (0 < BER < 0.5) so numerical root-finding converges within [-15, 35] dB."
          />

          <VerticalBarChart
            title="Relative Energy per Bit (Normalized)"
            subtitle="Linear ratio 10^(Eb/N₀/10) normalized to the lowest-energy scheme (1.00×)."
            yAxisLabel="× min"
            data={relEnergyChartData}
            formatTick={(v) => `${v.toFixed(1)}×`}
            referenceLine={{
              value: 1,
              label: 'Baseline = 1.00×',
              color: '#0f172a',
            }}
            legendItems={[
              ...MODULATION_SCHEMES.map((s) => ({
                label: s,
                swatch: MODULATION_COLORS[s],
              })),
              {label: 'Lowest-energy baseline (1.00×)', dashed: true},
            ]}
            emptyMessage="Relative energy requires valid Eb/N₀ solutions for the selected target BER."
          />
        </div>

        <VerticalBarChart
          title="Estimated Annual Spectrum Cost (Illustrative)"
          subtitle={`Calculated as B(kHz) × ${monthlyCostEtb} ETB/kHz/month × 12 months at fixed Rb = ${(bitRateBps / 1000).toLocaleString('en-US', {maximumFractionDigits: 3})} kbps and α = ${rollOff.toFixed(1)}.`}
          yAxisLabel="ETB / year"
          data={costChartData}
          formatTick={(v) =>
            v >= 1_000_000
              ? `${(v / 1_000_000).toFixed(1)}M`
              : v >= 1_000
                ? `${(v / 1_000).toFixed(1)}k`
                : `${v.toFixed(0)}`
          }
          referenceLine={
            availableBwKhz > 0
              ? {
                  value: analysis.availableBandwidthAnnualCostEtb,
                  label: `Available BW (${formatKhz(availableBwKhz)}): ${formatEtb(analysis.availableBandwidthAnnualCostEtb, 0)}/yr`,
                  color: '#475569',
                }
              : undefined
          }
          legendItems={[
            ...MODULATION_SCHEMES.map((s) => ({
              label: s,
              swatch: MODULATION_COLORS[s],
            })),
            {
              label: `Available BW budget (${formatKhz(availableBwKhz)})`,
              dashed: true,
            },
          ]}
        />
      </section>

      {/* Formula Assumptions & Methodology */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-ink">
            Energy Formulas &amp; Scope Note
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-muted">
            {analysis.rows.map((row) => (
              <li key={`formula-${row.scheme}`} className="flex gap-2">
                <span
                  className="font-mono font-semibold"
                  style={{color: MODULATION_COLORS[row.scheme]}}
                >
                  {row.scheme}:
                </span>
                <span className="font-mono text-ink">{row.berFormulaLabel}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-900">
            <strong>Important distinction:</strong> Relative energy compares
            required theoretical energy per bit (
            <span className="font-mono">10^(Eb/N₀(dB)/10)</span> normalized to
            the lowest scheme). It is <strong>not</strong> a complete
            measurement of real transmitter power consumption, which also
            depends on power-amplifier efficiency (and PAPR backoff for
            16-QAM), RF front-end electronics, baseband processing, and cooling.
          </div>
        </section>

        {/* Part 6: Trade-off Explanation */}
        <section className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-base font-semibold text-ink">
            Energy vs. Spectrum Cost Trade-Offs
          </h2>
          <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-ink-muted">
            <li>
              <strong className="text-ink">More bits per symbol:</strong>{' '}
              Higher-order modulations carry more information bits per symbol (
              <span className="font-mono">k = 1, 2, 3, 4</span> for BPSK, QPSK,
              8-PSK, and 16-QAM).
            </li>
            <li>
              <strong className="text-ink">Lower required bandwidth:</strong>{' '}
              For a fixed bit rate <span className="font-mono">Rb</span>, symbol
              rate drops as <span className="font-mono">Rs = Rb / log₂(M)</span>
              , cutting required bandwidth{' '}
              <span className="font-mono">B = (1 + α)·Rs</span> by up to 75%
              with 16-QAM vs. BPSK.
            </li>
            <li>
              <strong className="text-ink">Higher required Eb/N₀:</strong>{' '}
              Denser constellations pack points closer together, so 8-PSK and
              16-QAM generally require higher{' '}
              <span className="font-mono">Eb/N₀</span> to reach the same BER.
            </li>
            <li>
              <strong className="text-ink">Lower illustrative cost:</strong>{' '}
              Because spectrum pricing scales with occupied bandwidth, tighter
              signals can reduce illustrative annual licensing costs.
            </li>
            <li>
              <strong className="text-ink">Different metrics:</strong> Energy
              efficiency and spectrum efficiency measure distinct engineering
              goals—system design balances transmit energy against scarce
              bandwidth.
            </li>
          </ul>
          <p className="mt-4 border-t border-line pt-3 text-[11px] text-ink-subtle">
            Pricing disclaimer: The default rate of{' '}
            <strong>80 ETB/kHz/month</strong> is an illustrative assumption
            for educational comparison only and does not represent an official
            regulatory tariff.
          </p>
        </section>
      </div>
    </div>
  );
}
