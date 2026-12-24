import {useMemo, useState} from 'react';
import {
  MODULATION_COLORS,
  MODULATION_SCHEMES,
} from '../../data/communicationConcepts';
import type {ModulationScheme} from '../../types/simulator';
import {
  STEP4_ROLL_OFF_VALUES,
  calculateBandwidth,
  calculateSpectralEfficiencyFromBandwidth,
  calculateSymbolRate,
  formatNumericValue,
  formatScaledBandwidth,
  getFrequencyScale,
} from '../../utils/pulseShaping';

interface DataVisualizationPanelProps {
  bitRateBps: number;
  rollOff: number;
  activeModulation: ModulationScheme;
}

const CHART_W = 540;
const CHART_H = 290;
const PAD = {left: 64, right: 24, top: 24, bottom: 52};
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

export function DataVisualizationPanel({
  bitRateBps,
  rollOff,
  activeModulation,
}: DataVisualizationPanelProps) {
  const [selectedAlpha, setSelectedAlpha] = useState<number | null>(null);

  const schemePoints = useMemo(() => {
    const safeBitRate = Math.max(0, Number.isFinite(bitRateBps) ? bitRateBps : 0);
    return STEP4_ROLL_OFF_VALUES.map((alpha) => {
      const bandwidthHz: Record<ModulationScheme, number> = {
        BPSK: 0,
        QPSK: 0,
        '8-PSK': 0,
        '16-QAM': 0,
      };
      const efficiency: Record<ModulationScheme, number> = {
        BPSK: 0,
        QPSK: 0,
        '8-PSK': 0,
        '16-QAM': 0,
      };
      for (const s of MODULATION_SCHEMES) {
        const rs = calculateSymbolRate(safeBitRate, s);
        const bw = calculateBandwidth(rs, alpha);
        bandwidthHz[s] = bw;
        efficiency[s] = calculateSpectralEfficiencyFromBandwidth(safeBitRate, bw);
      }
      return {alpha, bandwidthHz, efficiency};
    });
  }, [bitRateBps]);

  const liveValues = useMemo(() => {
    const safeBitRate = Math.max(0, Number.isFinite(bitRateBps) ? bitRateBps : 0);
    const rs: Record<ModulationScheme, number> = {
      BPSK: 0,
      QPSK: 0,
      '8-PSK': 0,
      '16-QAM': 0,
    };
    const bw: Record<ModulationScheme, number> = {
      BPSK: 0,
      QPSK: 0,
      '8-PSK': 0,
      '16-QAM': 0,
    };
    const eff: Record<ModulationScheme, number> = {
      BPSK: 0,
      QPSK: 0,
      '8-PSK': 0,
      '16-QAM': 0,
    };
    for (const s of MODULATION_SCHEMES) {
      rs[s] = calculateSymbolRate(safeBitRate, s);
      bw[s] = calculateBandwidth(rs[s], rollOff);
      eff[s] = calculateSpectralEfficiencyFromBandwidth(safeBitRate, bw[s]);
    }
    return {rs, bw, eff};
  }, [bitRateBps, rollOff]);

  const bwChart = useMemo(() => {
    const maxBwHz = Math.max(100, ...schemePoints.map((p) => p.bandwidthHz.BPSK));
    const scale = getFrequencyScale(maxBwHz);
    const maxScaled = maxBwHz / scale.divisor;
    const yMaxScaled = maxScaled * 1.12;

    const toX = (alpha: number) => PAD.left + alpha * PLOT_W;
    const toY = (hz: number) =>
      PAD.top + (1 - hz / scale.divisor / yMaxScaled) * PLOT_H;

    const paths: Record<ModulationScheme, string> = {
      BPSK: '',
      QPSK: '',
      '8-PSK': '',
      '16-QAM': '',
    };
    for (const s of MODULATION_SCHEMES) {
      paths[s] = schemePoints
        .map(
          (pt, i) =>
            `${i === 0 ? 'M' : 'L'} ${toX(pt.alpha).toFixed(2)} ${toY(pt.bandwidthHz[s]).toFixed(2)}`,
        )
        .join(' ');
    }

    const yTicks = Array.from({length: 5}, (_, i) => {
      const value = (maxScaled * i) / 4;
      return {
        value,
        y: PAD.top + (1 - value / yMaxScaled) * PLOT_H,
      };
    });

    return {scale, toX, toY, paths, yTicks};
  }, [schemePoints]);

  const effChart = useMemo(() => {
    const safeBitRate = Math.max(0, Number.isFinite(bitRateBps) ? bitRateBps : 0);
    const steps = 60;
    const yMax = 4.3;
    const toX = (alpha: number) => PAD.left + alpha * PLOT_W;
    const toY = (eff: number) => PAD.top + (1 - eff / yMax) * PLOT_H;

    const paths: Record<ModulationScheme, string> = {
      BPSK: '',
      QPSK: '',
      '8-PSK': '',
      '16-QAM': '',
    };
    for (const s of MODULATION_SCHEMES) {
      const rs = calculateSymbolRate(safeBitRate, s);
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const a = i / steps;
        const bw = calculateBandwidth(rs, a);
        const eff = calculateSpectralEfficiencyFromBandwidth(safeBitRate, bw);
        d += `${i === 0 ? 'M' : 'L'} ${toX(a).toFixed(2)} ${toY(eff).toFixed(2)} `;
      }
      paths[s] = d;
    }

    return {paths, toX, toY, yTicks: [0, 1, 2, 3, 4]};
  }, [bitRateBps]);

  const inspected =
    selectedAlpha !== null
      ? schemePoints.find((p) => p.alpha === selectedAlpha) ?? null
      : null;

  const displayAlpha = inspected ? inspected.alpha : rollOff;
  const displayBw = inspected ? inspected.bandwidthHz : liveValues.bw;
  const displayEff = inspected ? inspected.efficiency : liveValues.eff;
  const activeColor = MODULATION_COLORS[activeModulation];

  return (
    <section
      aria-label="Data Visualization"
      className="space-y-6"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            Data Visualization: Bandwidth &amp; Spectral Efficiency
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Computed across discrete roll-off values{' '}
            <span className="font-mono text-ink">0, 0.25, 0.5, 0.75, 1</span>{' '}
            for BPSK, QPSK, 8-PSK, and 16-QAM. Hover or click any point to
            inspect exact values.
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-ink-subtle">
          {activeModulation} · Rs ={' '}
          {formatNumericValue(liveValues.rs[activeModulation], 2)} sym/s · Rb ={' '}
          {formatNumericValue(bitRateBps, 0)} bps
        </span>
      </div>

      {/* Two Interactive Graphs Side-by-Side */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Graph 1: Roll-off Factor (α) vs Bandwidth */}
        <article className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-ink">
                Roll-off Factor (α) vs. Bandwidth
              </h3>
              <p className="mt-0.5 text-xs text-ink-subtle">
                B = (1 + α) × Rs · Highlighting {activeModulation} (
                {formatNumericValue(liveValues.rs[activeModulation], 0)} sym/s)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {MODULATION_SCHEMES.map((s) => (
                <span key={`bw-lg-${s}`} className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span
                    className="inline-block h-0.5 w-3.5 rounded-full"
                    style={{backgroundColor: MODULATION_COLORS[s]}}
                    aria-hidden="true"
                  />
                  <span
                    className={
                      activeModulation === s ? 'font-semibold text-ink' : undefined
                    }
                  >
                    {s}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Readout Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-y border-line py-2 text-xs">
            <span>
              <span className="text-ink-subtle">
                {inspected ? 'Point α: ' : 'Slider α: '}
              </span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                {displayAlpha.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}
              </span>
            </span>
            <span>
              <span className="text-ink-subtle">{activeModulation} B: </span>
              <span
                className="font-mono font-semibold tabular-nums"
                style={{color: activeColor}}
              >
                {formatScaledBandwidth(displayBw[activeModulation])}
              </span>
            </span>
            <span className="font-mono tabular-nums text-ink-subtle">
              ({formatNumericValue(displayBw[activeModulation], 0)} Hz)
            </span>
          </div>

          {/* SVG Graph 1 */}
          <div className="mt-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${CHART_W} ${CHART_H}`}
              className="h-auto w-full min-w-[400px]"
              role="img"
              aria-label={`Roll-off factor versus bandwidth graph at ${bitRateBps} bps`}
              onMouseLeave={() => setSelectedAlpha(null)}
            >
              {bwChart.yTicks.map((tick) => (
                <g key={`bw-y-${tick.value}`}>
                  <line
                    x1={PAD.left}
                    y1={tick.y}
                    x2={CHART_W - PAD.right}
                    y2={tick.y}
                    stroke={tick.value === 0 ? '#94a3b8' : '#e2e6ec'}
                    strokeWidth="1"
                  />
                  <text
                    x={PAD.left - 8}
                    y={tick.y + 4}
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#64748b"
                    textAnchor="end"
                  >
                    {formatNumericValue(tick.value, tick.value >= 100 ? 0 : 1)}
                  </text>
                </g>
              ))}

              {STEP4_ROLL_OFF_VALUES.map((alpha) => (
                <line
                  key={`bw-xg-${alpha}`}
                  x1={bwChart.toX(alpha)}
                  y1={PAD.top}
                  x2={bwChart.toX(alpha)}
                  y2={PAD.top + PLOT_H}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />
              ))}

              <line
                x1={bwChart.toX(rollOff)}
                y1={PAD.top}
                x2={bwChart.toX(rollOff)}
                y2={PAD.top + PLOT_H}
                stroke="#64748b"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />

              {MODULATION_SCHEMES.map((s) => (
                <path
                  key={`bw-path-${s}`}
                  d={bwChart.paths[s]}
                  fill="none"
                  stroke={MODULATION_COLORS[s]}
                  strokeWidth={activeModulation === s ? 3 : 1.6}
                  strokeOpacity={activeModulation === s ? 1 : 0.45}
                  strokeLinecap="round"
                />
              ))}

              <circle
                cx={bwChart.toX(rollOff)}
                cy={bwChart.toY(liveValues.bw[activeModulation])}
                r={4.5}
                fill={activeColor}
                stroke="#ffffff"
                strokeWidth="1.5"
              />

              {schemePoints.map((pt) => {
                const x = bwChart.toX(pt.alpha);
                const isSelected = selectedAlpha === pt.alpha;
                const yActive = bwChart.toY(pt.bandwidthHz[activeModulation]);

                return (
                  <g
                    key={`bw-pt-${pt.alpha}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedAlpha(pt.alpha)}
                    onClick={() =>
                      setSelectedAlpha(isSelected ? null : pt.alpha)
                    }
                  >
                    <rect
                      x={x - PLOT_W / 10}
                      y={PAD.top}
                      width={PLOT_W / 5}
                      height={PLOT_H}
                      fill="transparent"
                    />
                    {MODULATION_SCHEMES.map((s) => (
                      <circle
                        key={`bw-dot-${s}-${pt.alpha}`}
                        cx={x}
                        cy={bwChart.toY(pt.bandwidthHz[s])}
                        r={isSelected ? 5 : activeModulation === s ? 3.8 : 2.8}
                        fill={isSelected ? MODULATION_COLORS[s] : '#ffffff'}
                        stroke={MODULATION_COLORS[s]}
                        strokeWidth={isSelected ? 2 : 1.75}
                        strokeOpacity={
                          activeModulation === s || isSelected ? 1 : 0.5
                        }
                      />
                    ))}
                    {isSelected && (
                      <text
                        x={pt.alpha > 0.75 ? x - 8 : x + 8}
                        y={yActive - 10}
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill={activeColor}
                        textAnchor={pt.alpha > 0.75 ? 'end' : 'start'}
                      >
                        {formatScaledBandwidth(pt.bandwidthHz[activeModulation])}
                      </text>
                    )}
                  </g>
                );
              })}

              {STEP4_ROLL_OFF_VALUES.map((alpha) => (
                <text
                  key={`bw-xl-${alpha}`}
                  x={bwChart.toX(alpha)}
                  y={PAD.top + PLOT_H + 20}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={selectedAlpha === alpha ? '#0f172a' : '#64748b'}
                  fontWeight={selectedAlpha === alpha ? '600' : '400'}
                  textAnchor="middle"
                >
                  {alpha}
                </text>
              ))}

              <text
                x={PAD.left + PLOT_W / 2}
                y={CHART_H - 10}
                fontSize="12"
                fontFamily="DM Sans, sans-serif"
                fontWeight="500"
                fill="#334155"
                textAnchor="middle"
              >
                Roll-off Factor (α)
              </text>
              <text
                transform={`rotate(-90 16 ${PAD.top + PLOT_H / 2})`}
                x={16}
                y={PAD.top + PLOT_H / 2}
                fontSize="12"
                fontFamily="DM Sans, sans-serif"
                fontWeight="500"
                fill="#334155"
                textAnchor="middle"
              >
                Bandwidth ({bwChart.scale.unit})
              </text>
            </svg>
          </div>
        </article>

        {/* Graph 2: Roll-off Factor (α) vs Spectral Efficiency */}
        <article className="rounded-xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-ink">
                Roll-off Factor (α) vs. Spectral Efficiency
              </h3>
              <p className="mt-0.5 text-xs text-ink-subtle">
                η = Bit Rate / Bandwidth · Comparing all 4 modulation schemes
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {MODULATION_SCHEMES.map((s) => (
                <span key={`eff-lg-${s}`} className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span
                    className="inline-block h-0.5 w-3.5 rounded-full"
                    style={{backgroundColor: MODULATION_COLORS[s]}}
                    aria-hidden="true"
                  />
                  <span
                    className={
                      activeModulation === s ? 'font-semibold text-ink' : undefined
                    }
                  >
                    {s}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Readout Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-line py-2 text-xs">
            <span>
              <span className="text-ink-subtle">
                {inspected ? 'α: ' : 'α: '}
              </span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                {displayAlpha.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}
              </span>
            </span>
            {MODULATION_SCHEMES.map((s) => (
              <span key={`eff-rd-${s}`}>
                <span className="text-ink-subtle">{s}: </span>
                <span
                  className="font-mono font-semibold tabular-nums"
                  style={{color: MODULATION_COLORS[s]}}
                >
                  {displayEff[s].toFixed(2)}
                </span>
              </span>
            ))}
          </div>

          {/* SVG Graph 2 */}
          <div className="mt-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${CHART_W} ${CHART_H}`}
              className="h-auto w-full min-w-[400px]"
              role="img"
              aria-label="Roll-off factor versus spectral efficiency comparing BPSK, QPSK, 8-PSK, and 16-QAM"
              onMouseLeave={() => setSelectedAlpha(null)}
            >
              {effChart.yTicks.map((val) => {
                const y = effChart.toY(val);
                return (
                  <g key={`eff-y-${val}`}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={CHART_W - PAD.right}
                      y2={y}
                      stroke={val === 0 ? '#94a3b8' : '#e2e6ec'}
                      strokeWidth="1"
                    />
                    <text
                      x={PAD.left - 8}
                      y={y + 4}
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#64748b"
                      textAnchor="end"
                    >
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {STEP4_ROLL_OFF_VALUES.map((alpha) => (
                <line
                  key={`eff-xg-${alpha}`}
                  x1={effChart.toX(alpha)}
                  y1={PAD.top}
                  x2={effChart.toX(alpha)}
                  y2={PAD.top + PLOT_H}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />
              ))}

              <line
                x1={effChart.toX(rollOff)}
                y1={PAD.top}
                x2={effChart.toX(rollOff)}
                y2={PAD.top + PLOT_H}
                stroke="#64748b"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />

              {MODULATION_SCHEMES.map((s) => (
                <path
                  key={`eff-path-${s}`}
                  d={effChart.paths[s]}
                  fill="none"
                  stroke={MODULATION_COLORS[s]}
                  strokeWidth={activeModulation === s ? 3 : 1.75}
                  strokeOpacity={activeModulation === s ? 1 : 0.72}
                  strokeLinecap="round"
                />
              ))}

              {MODULATION_SCHEMES.map((s) => (
                <circle
                  key={`eff-live-${s}`}
                  cx={effChart.toX(rollOff)}
                  cy={effChart.toY(liveValues.eff[s])}
                  r={activeModulation === s ? 4.5 : 3.2}
                  fill={MODULATION_COLORS[s]}
                  stroke="#ffffff"
                  strokeWidth="1.4"
                />
              ))}

              {schemePoints.map((pt) => {
                const x = effChart.toX(pt.alpha);
                const isSelected = selectedAlpha === pt.alpha;

                return (
                  <g
                    key={`eff-pt-${pt.alpha}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedAlpha(pt.alpha)}
                    onClick={() =>
                      setSelectedAlpha(isSelected ? null : pt.alpha)
                    }
                  >
                    <rect
                      x={x - PLOT_W / 10}
                      y={PAD.top}
                      width={PLOT_W / 5}
                      height={PLOT_H}
                      fill="transparent"
                    />
                    {MODULATION_SCHEMES.map((s) => (
                      <circle
                        key={`eff-dot-${s}-${pt.alpha}`}
                        cx={x}
                        cy={effChart.toY(pt.efficiency[s])}
                        r={isSelected ? 5 : 3.2}
                        fill={isSelected ? MODULATION_COLORS[s] : '#ffffff'}
                        stroke={MODULATION_COLORS[s]}
                        strokeWidth={isSelected ? 2 : 1.6}
                      />
                    ))}
                  </g>
                );
              })}

              {STEP4_ROLL_OFF_VALUES.map((alpha) => (
                <text
                  key={`eff-xl-${alpha}`}
                  x={effChart.toX(alpha)}
                  y={PAD.top + PLOT_H + 20}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={selectedAlpha === alpha ? '#0f172a' : '#64748b'}
                  fontWeight={selectedAlpha === alpha ? '600' : '400'}
                  textAnchor="middle"
                >
                  {alpha}
                </text>
              ))}

              <text
                x={PAD.left + PLOT_W / 2}
                y={CHART_H - 10}
                fontSize="12"
                fontFamily="DM Sans, sans-serif"
                fontWeight="500"
                fill="#334155"
                textAnchor="middle"
              >
                Roll-off Factor (α)
              </text>
              <text
                transform={`rotate(-90 16 ${PAD.top + PLOT_H / 2})`}
                x={16}
                y={PAD.top + PLOT_H / 2}
                fontSize="12"
                fontFamily="DM Sans, sans-serif"
                fontWeight="500"
                fill="#334155"
                textAnchor="middle"
              >
                Spectral Efficiency (bps/Hz)
              </text>
            </svg>
          </div>
        </article>
      </div>

      {/* Synchronized Discrete Data Table for α = 0, 0.25, 0.5, 0.75, 1 */}
      <div className="rounded-xl border border-line bg-surface p-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-ink">
            Calculated Values at Roll-off Factors 0, 0.25, 0.5, 0.75, 1
          </h3>
          <span className="text-xs text-ink-subtle">
            Click a row to highlight that point on both graphs
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                <th className="py-2 pr-3">α</th>
                {MODULATION_SCHEMES.map((s) => (
                  <th key={`th-bw-${s}`} className="py-2 px-2 text-right whitespace-nowrap">
                    {s} BW (Hz)
                  </th>
                ))}
                {MODULATION_SCHEMES.map((s) => (
                  <th key={`th-eff-${s}`} className="py-2 px-2 text-right whitespace-nowrap">
                    {s} η
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
              {schemePoints.map((pt) => {
                const isSelected = selectedAlpha === pt.alpha;
                return (
                  <tr
                    key={`row-${pt.alpha}`}
                    onMouseEnter={() => setSelectedAlpha(pt.alpha)}
                    onMouseLeave={() => setSelectedAlpha(null)}
                    onClick={() =>
                      setSelectedAlpha(isSelected ? null : pt.alpha)
                    }
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-accent-soft/70' : 'hover:bg-canvas/70'
                    }`}
                  >
                    <td className="py-2.5 pr-3 font-semibold">{pt.alpha}</td>
                    {MODULATION_SCHEMES.map((s) => (
                      <td
                        key={`td-bw-${s}`}
                        className="py-2.5 px-2 text-right"
                        style={
                          activeModulation === s
                            ? {color: MODULATION_COLORS[s], fontWeight: 600}
                            : undefined
                        }
                      >
                        {formatNumericValue(pt.bandwidthHz[s], 1)}
                      </td>
                    ))}
                    {MODULATION_SCHEMES.map((s) => (
                      <td
                        key={`td-eff-${s}`}
                        className="py-2.5 px-2 text-right text-ink-muted"
                      >
                        {pt.efficiency[s].toFixed(2)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
