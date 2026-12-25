import {useMemo, useState} from 'react';
import {
  MODULATION_COLORS,
  MODULATION_SCHEMES,
} from '../../data/communicationConcepts';
import {
  BANDWIDTH_PRESETS,
  TARGET_BER_PRESETS,
  computeSameBandwidthComparison,
  computeSameEbN0Comparison,
  computeTargetBerComparison,
} from '../../utils/fairComparison';
import {
  formatNumericValue,
  formatScaledBandwidth,
  normalizeRollOff,
} from '../../utils/pulseShaping';
import {formatTheoryRate} from '../../utils/theoretical';

interface FairComparisonSectionProps {
  rollOff: number;
  onChangeRollOff: (value: number) => void;
}

type ComparisonMode = 'same-ebn0' | 'same-bandwidth' | 'target-ber';

export function FairComparisonSection({
  rollOff,
  onChangeRollOff,
}: FairComparisonSectionProps) {
  const [mode, setMode] = useState<ComparisonMode>('same-ebn0');
  const [ebN0Db, setEbN0Db] = useState<number>(6);
  const [bandwidthInput, setBandwidthInput] = useState<string>('10000');
  const [bandwidthHz, setBandwidthHz] = useState<number>(10000);
  const [bandwidthError, setBandwidthError] = useState<string | null>(null);

  const [targetBer, setTargetBer] = useState<number>(1e-3);
  const [targetBerInput, setTargetBerInput] = useState<string>('0.001');
  const [targetBerError, setTargetBerError] = useState<string | null>(null);

  const sameEbN0Rows = useMemo(
    () => computeSameEbN0Comparison(ebN0Db, rollOff),
    [ebN0Db, rollOff],
  );

  const sameBandwidthRows = useMemo(
    () => computeSameBandwidthComparison(bandwidthHz, rollOff, ebN0Db),
    [bandwidthHz, rollOff, ebN0Db],
  );

  const targetBerRows = useMemo(
    () => computeTargetBerComparison(targetBer),
    [targetBer],
  );

  const handleBandwidthChange = (raw: string) => {
    setBandwidthInput(raw);
    if (raw.trim() === '') {
      setBandwidthError('Enter a positive bandwidth in Hz.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setBandwidthError('Bandwidth must be greater than 0 Hz.');
      return;
    }
    if (parsed > 1e9) {
      setBandwidthError('Enter a bandwidth up to 1,000,000,000 Hz (1 GHz).');
      return;
    }
    setBandwidthError(null);
    setBandwidthHz(parsed);
  };

  const handleSelectBandwidthPreset = (value: number) => {
    setBandwidthInput(String(value));
    setBandwidthError(null);
    setBandwidthHz(value);
  };

  const handleTargetBerInput = (raw: string) => {
    setTargetBerInput(raw);
    if (raw.trim() === '') {
      setTargetBerError('Enter a target BER strictly between 0 and 0.5.');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed >= 0.5) {
      setTargetBerError('Target BER must be > 0 and < 0.5 (e.g., 1e-4).');
      return;
    }
    setTargetBerError(null);
    setTargetBer(parsed);
  };

  const handleSelectTargetPreset = (value: number) => {
    setTargetBer(value);
    setTargetBerInput(String(value));
    setTargetBerError(null);
  };

  const modeTabs: {
    id: ComparisonMode;
    label: string;
    subtitle: string;
  }[] = [
    {
      id: 'same-ebn0',
      label: 'Same Eb/N₀',
      subtitle: 'Compare BER & SER at equal bit energy',
    },
    {
      id: 'same-bandwidth',
      label: 'Same Bandwidth',
      subtitle: 'Compare max Rb for fixed B and α',
    },
    {
      id: 'target-ber',
      label: 'Same Target BER',
      subtitle: 'Find required Eb/N₀ via root-finding',
    },
  ];

  // Helper for Mode 1 log bar scaling (10^-7 .. 10^0)
  const berLogWidthPct = (val: number) => {
    if (!Number.isFinite(val) || val <= 0) return 0;
    const minExp = -7;
    const clamped = Math.max(minExp, Math.min(0, Math.log10(val)));
    return ((clamped - minExp) / (0 - minExp)) * 100;
  };

  const maxBitRate = Math.max(
    1,
    ...sameBandwidthRows.map((r) => r.bitRateBps),
  );

  const validTargetDbs = targetBerRows
    .map((r) => r.requiredEbN0Db)
    .filter((v): v is number => v !== null);
  const maxReqDb = Math.max(10, ...validTargetDbs);
  const minReqDb = Math.min(0, ...validTargetDbs);
  const reqDbSpan = Math.max(1, maxReqDb - minReqDb);

  const snrPercent = `${Math.min(100, Math.max(0, ((ebN0Db + 2) / 20) * 100))}%`;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
          Fair Modulation Comparison
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-muted">
          Evaluate BPSK, QPSK, 8-PSK, and 16-QAM under matched engineering
          constraints using theoretical error-rate formulas and the active
          pulse-shaping roll-off factor (<span className="font-mono text-ink">α = {rollOff.toFixed(1)}</span>).
          All values on this page are analytical theoretical results.
        </p>
      </div>

      {/* Three Clearly Separated Comparison Mode Cards / Tabs */}
      <div
        className="grid gap-4 sm:grid-cols-3"
        role="tablist"
        aria-label="Fair modulation comparison modes"
      >
        {modeTabs.map((tab, idx) => {
          const isActive = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setMode(tab.id)}
              className={`rounded-xl border p-5 text-left transition-colors ${
                isActive
                  ? 'border-accent bg-accent-soft/70 ring-1 ring-accent'
                  : 'border-line bg-surface hover:border-slate-300'
              }`}
            >
              <span
                className={`font-mono text-[11px] font-medium ${
                  isActive ? 'text-accent' : 'text-ink-subtle'
                }`}
              >
                Mode {idx + 1}
              </span>
              <span className="mt-1 block font-display text-base font-semibold text-ink">
                {tab.label}
              </span>
              <span className="mt-1 block text-xs text-ink-muted">
                {tab.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* MODE 1: SAME Eb/N0 */}
      {mode === 'same-ebn0' && (
        <section className="space-y-6" role="tabpanel" aria-label="Same Eb/N0 comparison">
          {/* Controls */}
          <div className="rounded-xl border border-line bg-surface p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <label
                  htmlFor="fair-ebn0-slider"
                  className="font-display text-base font-semibold text-ink"
                >
                  Shared Bit Energy-to-Noise Ratio (Eb/N₀)
                </label>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Each scheme receives identical energy per information bit;
                  symbol SNR scales automatically as Es/N₀ = k·Eb/N₀.
                </p>
              </div>
              <span className="font-mono text-3xl font-semibold tabular-nums text-accent">
                {ebN0Db >= 0 ? `+${ebN0Db.toFixed(1)}` : ebN0Db.toFixed(1)}{' '}
                <span className="text-base font-normal text-ink-subtle">dB</span>
              </span>
            </div>

            <div className="mt-6">
              <div className="relative flex items-center">
                <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{width: snrPercent}}
                  />
                </div>
                <input
                  id="fair-ebn0-slider"
                  type="range"
                  min={-2}
                  max={18}
                  step={0.5}
                  value={ebN0Db}
                  onChange={(e) => setEbN0Db(parseFloat(e.target.value))}
                  className="rf-slider relative z-10"
                />
              </div>
              <div className="mt-2 flex justify-between font-mono text-[11px] tabular-nums text-ink-subtle">
                <span>-2 dB</span>
                <span>2 dB</span>
                <span>6 dB</span>
                <span>10 dB</span>
                <span>14 dB</span>
                <span>18 dB</span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <span className="mr-1 text-xs font-medium text-ink-subtle">
                Presets:
              </span>
              {[0, 4, 6, 8, 10, 12].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setEbN0Db(val)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                    Math.abs(ebN0Db - val) < 0.01
                      ? 'border-accent bg-accent-soft font-medium text-accent'
                      : 'border-line bg-surface text-ink-muted hover:bg-canvas'
                  }`}
                >
                  {val} dB
                </button>
              ))}
            </div>
          </div>

          {/* Comparison Chart (Log₁₀ BER & SER Horizontal Bars) */}
          <div className="rounded-xl border border-line bg-surface p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-ink">
                Theoretical BER &amp; SER Comparison at Eb/N₀ = {ebN0Db.toFixed(1)} dB
              </h2>
              <span className="text-xs text-ink-subtle">
                Log₁₀ bar scale (10⁻⁷ to 10⁰ · shorter bar = fewer errors)
              </span>
            </div>

            <div className="mt-5 space-y-5">
              {sameEbN0Rows.map((row) => {
                const color = MODULATION_COLORS[row.scheme];
                return (
                  <div key={`m1-bar-${row.scheme}`} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span
                        className="font-mono font-semibold"
                        style={{color}}
                      >
                        {row.scheme}{' '}
                        <span className="font-normal text-ink-subtle">
                          (k={row.k}, Es/N₀={row.esN0Db.toFixed(2)} dB)
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-ink-muted">
                        BER {formatTheoryRate(row.ber)} · SER{' '}
                        {formatTheoryRate(row.ser)}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-8 font-mono text-[10px] text-ink-subtle">
                          BER
                        </span>
                        <div className="h-3 flex-1 overflow-hidden rounded bg-canvas">
                          <div
                            className="h-full rounded transition-all duration-200"
                            style={{
                              width: `${berLogWidthPct(row.ber)}%`,
                              backgroundColor: color,
                            }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-8 font-mono text-[10px] text-ink-subtle">
                          SER
                        </span>
                        <div className="h-3 flex-1 overflow-hidden rounded bg-canvas">
                          <div
                            className="h-full rounded transition-all duration-200"
                            style={{
                              width: `${berLogWidthPct(row.ser)}%`,
                              backgroundColor: color,
                              opacity: 0.45,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex justify-between pl-10 font-mono text-[10px] tabular-nums text-ink-subtle">
              <span>10⁻⁷</span>
              <span>10⁻⁵</span>
              <span>10⁻³</span>
              <span>10⁻¹</span>
              <span>10⁰</span>
            </div>
          </div>

          {/* Results Table */}
          <div className="rounded-xl border border-line bg-surface p-6">
            <h2 className="font-display text-base font-semibold text-ink">
              Same Eb/N₀ Theoretical Results Table
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                    <th className="py-2.5 pr-4">Modulation</th>
                    <th className="py-2.5 px-3 text-right">k (bits/sym)</th>
                    <th className="py-2.5 px-3 text-right">Es/N₀ (dB)</th>
                    <th className="py-2.5 px-3 text-right">Theoretical BER</th>
                    <th className="py-2.5 px-3 text-right">Theoretical SER</th>
                    <th className="py-2.5 px-3 text-right">η (bps/Hz)</th>
                    <th className="py-2.5 pl-3 text-right">Formula Basis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
                  {sameEbN0Rows.map((row) => (
                    <tr key={`m1-row-${row.scheme}`} className="hover:bg-canvas/70">
                      <td
                        className="py-2.5 pr-4 font-semibold"
                        style={{color: MODULATION_COLORS[row.scheme]}}
                      >
                        {row.scheme}
                      </td>
                      <td className="py-2.5 px-3 text-right">{row.k}</td>
                      <td className="py-2.5 px-3 text-right text-ink-muted">
                        {row.esN0Db.toFixed(2)} dB
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        {formatTheoryRate(row.ber)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatTheoryRate(row.ser)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-ink-muted">
                        {row.spectralEfficiency.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-sans text-xs text-ink-subtle">
                        {row.berExact && row.serExact ? 'Exact' : 'Includes approx.'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Explanation */}
          <article className="rounded-xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-muted">
            <h3 className="font-display text-base font-semibold text-ink">
              Why Error Performance Differs at Equal Eb/N₀
            </h3>
            <p className="mt-2">
              BPSK and Gray-coded QPSK achieve identical theoretical BER at the
              same <span className="font-mono text-ink">Eb/N₀</span> because
              QPSK splits a symbol into two orthogonal BPSK channels (I and Q),
              each carrying half the symbol energy for 1 bit—so bit distance per
              noise standard deviation stays the same. However, QPSK SER is
              nearly twice BPSK SER since an error on either axis corrupts the
              symbol. Packing more bits into the same average bit energy shrinks
              the minimum Euclidean distance between constellation points,
              causing higher BER and SER for 8-PSK and 16-QAM in exchange for
              greater spectral efficiency.
            </p>
          </article>
        </section>
      )}

      {/* MODE 2: SAME BANDWIDTH */}
      {mode === 'same-bandwidth' && (
        <section className="space-y-6" role="tabpanel" aria-label="Same Bandwidth comparison">
          {/* Controls */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-line bg-surface p-6 lg:col-span-6">
              <label
                htmlFor="fair-bw-input"
                className="font-display text-base font-semibold text-ink"
              >
                Available Channel Bandwidth (B)
              </label>
              <p className="mt-1 text-xs text-ink-muted">
                Held fixed for all four schemes. Symbol rate uses{' '}
                <span className="font-mono text-ink">Rs = B / (1 + α)</span>.
              </p>

              <div className="mt-4 flex items-center rounded-lg border border-line bg-surface focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
                <input
                  id="fair-bw-input"
                  type="number"
                  min={1}
                  max={1000000000}
                  step="any"
                  value={bandwidthInput}
                  onChange={(e) => handleBandwidthChange(e.target.value)}
                  className="w-full bg-transparent px-3.5 py-2.5 font-mono text-lg font-semibold tabular-nums text-ink focus:outline-none"
                />
                <span className="border-l border-line px-3 py-2.5 font-mono text-xs text-ink-subtle">
                  Hz
                </span>
              </div>
              {bandwidthError && (
                <p className="mt-2 text-xs text-red-700" role="alert">
                  {bandwidthError}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <span className="mr-1 text-xs font-medium text-ink-subtle">
                  Presets:
                </span>
                {BANDWIDTH_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => handleSelectBandwidthPreset(p.value)}
                    className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                      bandwidthHz === p.value
                        ? 'border-accent bg-accent-soft font-medium text-accent'
                        : 'border-line bg-surface text-ink-muted hover:bg-canvas'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-5 rounded-xl border border-line bg-surface p-6 lg:col-span-6">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="fair-alpha-slider"
                    className="font-display text-sm font-semibold text-ink"
                  >
                    Roll-Off Factor (α)
                  </label>
                  <span className="font-mono text-lg font-semibold tabular-nums text-accent">
                    {rollOff.toFixed(1)}
                  </span>
                </div>
                <div className="relative mt-2 flex items-center">
                  <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{width: `${rollOff * 100}%`}}
                    />
                  </div>
                  <input
                    id="fair-alpha-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.1}
                    value={rollOff}
                    onChange={(e) =>
                      onChangeRollOff(normalizeRollOff(parseFloat(e.target.value)))
                    }
                    className="rf-slider relative z-10"
                  />
                </div>
              </div>

              <div className="border-t border-line pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="fair-bw-ebn0"
                    className="font-display text-sm font-semibold text-ink"
                  >
                    Operating Eb/N₀ (for BER / SER)
                  </label>
                  <span className="font-mono text-lg font-semibold tabular-nums text-ink">
                    {ebN0Db.toFixed(1)} dB
                  </span>
                </div>
                <div className="relative mt-2 flex items-center">
                  <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{width: snrPercent}}
                    />
                  </div>
                  <input
                    id="fair-bw-ebn0"
                    type="range"
                    min={-2}
                    max={18}
                    step={0.5}
                    value={ebN0Db}
                    onChange={(e) => setEbN0Db(parseFloat(e.target.value))}
                    className="rf-slider relative z-10"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Achievable Bit Rate Bar Chart */}
          <div className="rounded-xl border border-line bg-surface p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-ink">
                Achievable Bit Rate (Rb) within {formatScaledBandwidth(bandwidthHz)}
              </h2>
              <span className="font-mono text-xs tabular-nums text-ink-subtle">
                Max Rs = {formatNumericValue(sameBandwidthRows[0]?.symbolRate ?? 0, 2)}{' '}
                sym/s (α = {rollOff.toFixed(1)})
              </span>
            </div>

            <div className="mt-5 space-y-4">
              {sameBandwidthRows.map((row) => {
                const color = MODULATION_COLORS[row.scheme];
                const widthPct = (row.bitRateBps / maxBitRate) * 100;
                return (
                  <div key={`m2-bar-${row.scheme}`} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold" style={{color}}>
                        {row.scheme}{' '}
                        <span className="font-normal text-ink-subtle">
                          (log₂M = {row.k} · {row.rateMultiplierVsBpsk}× BPSK)
                        </span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-ink">
                        {formatNumericValue(row.bitRateBps, 1)} bps (
                        {formatScaledBandwidth(row.bitRateBps).replace('Hz', 'bps')})
                      </span>
                    </div>
                    <div className="h-5 w-full overflow-hidden rounded-md bg-canvas">
                      <div
                        className="h-full rounded-md transition-all duration-200"
                        style={{width: `${widthPct}%`, backgroundColor: color}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Same Bandwidth Results Table */}
          <div className="rounded-xl border border-line bg-surface p-6">
            <h2 className="font-display text-base font-semibold text-ink">
              Same Bandwidth Comparison Table (B = {formatScaledBandwidth(bandwidthHz)}, Eb/N₀ = {ebN0Db.toFixed(1)} dB)
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                    <th className="py-2.5 pr-4">Modulation</th>
                    <th className="py-2.5 px-3 text-right">k</th>
                    <th className="py-2.5 px-3 text-right">Max Rs (sym/s)</th>
                    <th className="py-2.5 px-3 text-right">Achievable Rb (bps)</th>
                    <th className="py-2.5 px-3 text-right">η (bps/Hz)</th>
                    <th className="py-2.5 px-3 text-right">BER (theo)</th>
                    <th className="py-2.5 pl-3 text-right">SER (theo)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
                  {sameBandwidthRows.map((row) => (
                    <tr key={`m2-row-${row.scheme}`} className="hover:bg-canvas/70">
                      <td
                        className="py-2.5 pr-4 font-semibold"
                        style={{color: MODULATION_COLORS[row.scheme]}}
                      >
                        {row.scheme}
                      </td>
                      <td className="py-2.5 px-3 text-right">{row.k}</td>
                      <td className="py-2.5 px-3 text-right text-ink-muted">
                        {formatNumericValue(row.symbolRate, 2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        {formatNumericValue(row.bitRateBps, 2)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-ink-muted">
                        {row.spectralEfficiency.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatTheoryRate(row.ber)}
                      </td>
                      <td className="py-2.5 pl-3 text-right text-ink-muted">
                        {formatTheoryRate(row.ser)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <article className="rounded-xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-muted">
            <h3 className="font-display text-base font-semibold text-ink">
              Throughput Advantage of Higher-Order Modulation
            </h3>
            <p className="mt-2">
              For a fixed channel bandwidth <span className="font-mono text-ink">B</span> and
              pulse-shaping roll-off factor <span className="font-mono text-ink">α</span>,
              every scheme shares the exact same maximum symbol rate{' '}
              <span className="font-mono text-ink">Rs = B / (1 + α)</span>.
              Because higher-order modulation encodes more bits per symbol
              (<span className="font-mono text-ink">log₂M = 1, 2, 3, 4</span>),
              total bit rate scales linearly as{' '}
              <span className="font-mono text-ink">Rb = Rs · log₂M</span>—making
              QPSK 2× faster, 8-PSK 3× faster, and 16-QAM 4× faster than BPSK
              within the same spectrum, at the trade-off of higher error rates
              unless <span className="font-mono text-ink">Eb/N₀</span> is increased.
            </p>
          </article>
        </section>
      )}

      {/* MODE 3: SAME TARGET BER */}
      {mode === 'target-ber' && (
        <section className="space-y-6" role="tabpanel" aria-label="Same Target BER comparison">
          {/* Controls */}
          <div className="rounded-xl border border-line bg-surface p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <label
                  htmlFor="target-ber-input"
                  className="font-display text-base font-semibold text-ink"
                >
                  Target Bit Error Rate (BER)
                </label>
                <p className="mt-1 text-xs text-ink-muted">
                  Solves each scheme&apos;s theoretical BER equation numerically
                  using 80-step bisection to find the minimum required Eb/N₀ (dB).
                </p>
              </div>

              <div className="flex items-center rounded-lg border border-line bg-surface focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
                <input
                  id="target-ber-input"
                  type="text"
                  value={targetBerInput}
                  onChange={(e) => handleTargetBerInput(e.target.value)}
                  className="w-32 bg-transparent px-3 py-2 font-mono text-sm font-semibold tabular-nums text-ink focus:outline-none"
                  placeholder="1e-4"
                />
                <span className="border-l border-line px-2.5 py-2 font-mono text-xs text-ink-subtle">
                  BER
                </span>
              </div>
            </div>

            {targetBerError && (
              <p className="mt-2 text-xs text-red-700" role="alert">
                {targetBerError}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <span className="mr-1 text-xs font-medium text-ink-subtle">
                Target presets:
              </span>
              {TARGET_BER_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => handleSelectTargetPreset(p.value)}
                  className={`rounded-lg border px-3 py-1 font-mono text-xs tabular-nums transition-colors ${
                    Math.abs(targetBer - p.value) < p.value * 1e-6
                      ? 'border-accent bg-accent-soft font-medium text-accent'
                      : 'border-line bg-surface text-ink-muted hover:bg-canvas'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Required Eb/N0 Comparison Chart */}
          <div className="rounded-xl border border-line bg-surface p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-ink">
                Required Eb/N₀ (dB) to Achieve BER = {targetBer.toExponential(1)}
              </h2>
              <span className="text-xs text-ink-subtle">
                Shorter bar = lower transmit bit energy required
              </span>
            </div>

            <div className="mt-5 space-y-4">
              {targetBerRows.map((row) => {
                const color = MODULATION_COLORS[row.scheme];
                const pct =
                  row.requiredEbN0Db !== null
                    ? Math.max(
                        4,
                        ((row.requiredEbN0Db - minReqDb) / reqDbSpan) * 100,
                      )
                    : 0;
                return (
                  <div key={`m3-bar-${row.scheme}`} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold" style={{color}}>
                        {row.scheme}{' '}
                        <span className="font-normal text-ink-subtle">
                          ({row.berExact ? 'exact' : 'approx.'})
                        </span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-ink">
                        {row.requiredEbN0Db !== null ? (
                          <>
                            {row.requiredEbN0Db.toFixed(2)} dB
                            {row.penaltyVsBpskDb !== null &&
                              row.penaltyVsBpskDb > 0.005 && (
                                <span className="ml-1.5 font-normal text-ink-subtle">
                                  (+{row.penaltyVsBpskDb.toFixed(2)} dB vs BPSK)
                                </span>
                              )}
                          </>
                        ) : (
                          'Out of range [-15, 35] dB'
                        )}
                      </span>
                    </div>
                    <div className="h-5 w-full overflow-hidden rounded-md bg-canvas">
                      <div
                        className="h-full rounded-md transition-all duration-200"
                        style={{width: `${pct}%`, backgroundColor: color}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Required Energy Comparison Table */}
          <div className="rounded-xl border border-line bg-surface p-6">
            <h2 className="font-display text-base font-semibold text-ink">
              Required Eb/N₀ &amp; Es/N₀ Summary Table
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                    <th className="py-2.5 pr-4">Modulation</th>
                    <th className="py-2.5 px-3 text-right">k</th>
                    <th className="py-2.5 px-3 text-right">Req. Eb/N₀ (dB)</th>
                    <th className="py-2.5 px-3 text-right">Req. Eb/N₀ (lin)</th>
                    <th className="py-2.5 px-3 text-right">Req. Es/N₀ (dB)</th>
                    <th className="py-2.5 px-3 text-right">Penalty vs BPSK</th>
                    <th className="py-2.5 pl-3 text-right">SER at Req. Eb/N₀</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
                  {targetBerRows.map((row) => (
                    <tr key={`m3-row-${row.scheme}`} className="hover:bg-canvas/70">
                      <td
                        className="py-2.5 pr-4 font-semibold"
                        style={{color: MODULATION_COLORS[row.scheme]}}
                      >
                        {row.scheme}
                      </td>
                      <td className="py-2.5 px-3 text-right">{row.k}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        {row.requiredEbN0Db !== null
                          ? `${row.requiredEbN0Db.toFixed(2)} dB`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-ink-muted">
                        {row.requiredEbN0Linear !== null
                          ? row.requiredEbN0Linear.toFixed(2)
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-ink-muted">
                        {row.requiredEsN0Db !== null
                          ? `${row.requiredEsN0Db.toFixed(2)} dB`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {row.penaltyVsBpskDb !== null
                          ? row.penaltyVsBpskDb < 0.005
                            ? '0.00 dB'
                            : `+${row.penaltyVsBpskDb.toFixed(2)} dB`
                          : '—'}
                      </td>
                      <td className="py-2.5 pl-3 text-right text-ink-muted">
                        {row.correspondingSer !== null
                          ? formatTheoryRate(row.correspondingSer)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-ink-subtle">
              Solved numerically with bisection on the existing theoretical BER
              formulas (exact for BPSK and Gray-coded QPSK; high-SNR
              approximations for 8-PSK and 16-QAM).
            </p>
          </div>
        </section>
      )}

      {/* Scheme selector footer hint */}
      <p className="text-xs text-ink-subtle">
        Active schemes compared: {MODULATION_SCHEMES.join(', ')} · Analytical
        theoretical values only (see Performance Analysis for simulated Monte
        Carlo curves).
      </p>
    </div>
  );
}
