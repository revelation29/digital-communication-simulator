import {useMemo, useState} from 'react';
import type {ModulationScheme} from '../../types/simulator';
import {
  STEP4_ROLL_OFF_VALUES,
  calculateBandwidth,
  calculateSpectralEfficiencyFromBandwidth,
  calculateSymbolRate,
  formatNumericValue,
  formatScaledBandwidth,
  generateStep4VisualizationData,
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

  const points = useMemo(
    () => generateStep4VisualizationData(bitRateBps, activeModulation),
    [bitRateBps, activeModulation],
  );

  // Live values computed for the user's current slider alpha
  const liveValues = useMemo(() => {
    const bpskRs = calculateSymbolRate(bitRateBps, 'BPSK');
    const qpskRs = calculateSymbolRate(bitRateBps, 'QPSK');
    const activeRs = activeModulation === 'QPSK' ? qpskRs : bpskRs;

    const bpskBw = calculateBandwidth(bpskRs, rollOff);
    const qpskBw = calculateBandwidth(qpskRs, rollOff);
    const activeBw = activeModulation === 'QPSK' ? qpskBw : bpskBw;

    const bpskEff = calculateSpectralEfficiencyFromBandwidth(bitRateBps, bpskBw);
    const qpskEff = calculateSpectralEfficiencyFromBandwidth(bitRateBps, qpskBw);

    return {
      bpskRs,
      qpskRs,
      activeRs,
      bpskBw,
      qpskBw,
      activeBw,
      bpskEff,
      qpskEff,
    };
  }, [bitRateBps, rollOff, activeModulation]);

  // Smooth curve points for Spectral Efficiency = Rb / B (true 1/(1+alpha) curve)
  const efficiencySmoothCurves = useMemo(() => {
    const steps = 60;
    const bpskRs = calculateSymbolRate(bitRateBps, 'BPSK');
    const qpskRs = calculateSymbolRate(bitRateBps, 'QPSK');
    const yMax = 2.2;

    const toX = (alpha: number) => PAD.left + alpha * PLOT_W;
    const toY = (eff: number) => PAD.top + (1 - eff / yMax) * PLOT_H;

    let bpskPath = '';
    let qpskPath = '';
    for (let i = 0; i <= steps; i++) {
      const a = i / steps;
      const bBw = calculateBandwidth(bpskRs, a);
      const qBw = calculateBandwidth(qpskRs, a);
      const bEff = calculateSpectralEfficiencyFromBandwidth(bitRateBps, bBw);
      const qEff = calculateSpectralEfficiencyFromBandwidth(bitRateBps, qBw);
      bpskPath += `${i === 0 ? 'M' : 'L'} ${toX(a).toFixed(2)} ${toY(bEff).toFixed(2)} `;
      qpskPath += `${i === 0 ? 'M' : 'L'} ${toX(a).toFixed(2)} ${toY(qEff).toFixed(2)} `;
    }

    return {bpskPath, qpskPath, yMax, toX, toY};
  }, [bitRateBps]);

  // Bandwidth chart scaling
  const bwChart = useMemo(() => {
    const maxBwHz = Math.max(100, ...points.map((p) => p.bpskBandwidthHz));
    const scale = getFrequencyScale(maxBwHz);
    const maxScaled = maxBwHz / scale.divisor;
    const yMaxScaled = maxScaled * 1.12;

    const toX = (alpha: number) => PAD.left + alpha * PLOT_W;
    const toY = (hz: number) =>
      PAD.top + (1 - hz / scale.divisor / yMaxScaled) * PLOT_H;

    const bpskPath = points
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(pt.alpha).toFixed(2)} ${toY(pt.bpskBandwidthHz).toFixed(2)}`,
      )
      .join(' ');

    const qpskPath = points
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(pt.alpha).toFixed(2)} ${toY(pt.qpskBandwidthHz).toFixed(2)}`,
      )
      .join(' ');

    const yTicks = Array.from({length: 5}, (_, i) => {
      const value = (maxScaled * i) / 4;
      return {
        value,
        y: PAD.top + (1 - value / yMaxScaled) * PLOT_H,
      };
    });

    return {scale, toX, toY, bpskPath, qpskPath, yTicks};
  }, [points]);

  // Determine which point is currently inspected in the readout strips
  const inspectedPoint =
    selectedAlpha !== null
      ? points.find((p) => p.alpha === selectedAlpha) ?? null
      : null;

  const displayAlpha = inspectedPoint ? inspectedPoint.alpha : rollOff;
  const displayBpskBw = inspectedPoint
    ? inspectedPoint.bpskBandwidthHz
    : liveValues.bpskBw;
  const displayQpskBw = inspectedPoint
    ? inspectedPoint.qpskBandwidthHz
    : liveValues.qpskBw;
  const displayActiveBw =
    activeModulation === 'QPSK' ? displayQpskBw : displayBpskBw;
  const displayBpskEff = inspectedPoint
    ? inspectedPoint.bpskSpectralEfficiency
    : liveValues.bpskEff;
  const displayQpskEff = inspectedPoint
    ? inspectedPoint.qpskSpectralEfficiency
    : liveValues.qpskEff;

  const efficiencyYTicks = [0, 0.5, 1.0, 1.5, 2.0];

  return (
    <section
      aria-label="Step 4 Data Visualization"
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
            <span className="font-mono text-ink">0, 0.25, 0.5, 0.75, 1</span>.
            Hover or click any point to inspect exact values in both graphs.
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-ink-subtle">
          {activeModulation} · Rs = {formatNumericValue(liveValues.activeRs, 2)}{' '}
          sym/s · Rb = {formatNumericValue(bitRateBps, 0)} bps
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
                {formatNumericValue(liveValues.activeRs, 0)} sym/s)
              </p>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <span
                  className="inline-block h-0.5 w-4 rounded-full bg-accent"
                  aria-hidden="true"
                />
                <span
                  className={
                    activeModulation === 'BPSK'
                      ? 'font-semibold text-ink'
                      : undefined
                  }
                >
                  BPSK
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <span
                  className="inline-block h-0.5 w-4 rounded-full bg-qpsk"
                  aria-hidden="true"
                />
                <span
                  className={
                    activeModulation === 'QPSK'
                      ? 'font-semibold text-ink'
                      : undefined
                  }
                >
                  QPSK
                </span>
              </span>
            </div>
          </div>

          {/* Readout Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-line py-2 text-xs">
            <span>
              <span className="text-ink-subtle">
                {inspectedPoint ? 'Point α: ' : 'Slider α: '}
              </span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                {displayAlpha.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}
              </span>
            </span>
            <span>
              <span className="text-ink-subtle">{activeModulation} B: </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  activeModulation === 'QPSK' ? 'text-qpsk' : 'text-accent'
                }`}
              >
                {formatScaledBandwidth(displayActiveBw)}
              </span>
            </span>
            <span className="font-mono tabular-nums text-ink-subtle">
              ({formatNumericValue(displayActiveBw, 0)} Hz)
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
              {/* Horizontal Grid + Y Ticks */}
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

              {/* Vertical Grid at exact discrete alpha values */}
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

              {/* Current Slider Roll-off Marker Line */}
              <line
                x1={bwChart.toX(rollOff)}
                y1={PAD.top}
                x2={bwChart.toX(rollOff)}
                y2={PAD.top + PLOT_H}
                stroke="#64748b"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />

              {/* BPSK & QPSK Lines */}
              <path
                d={bwChart.bpskPath}
                fill="none"
                stroke="#1d4ed8"
                strokeWidth={activeModulation === 'BPSK' ? 3 : 1.75}
                strokeOpacity={activeModulation === 'BPSK' ? 1 : 0.45}
                strokeLinecap="round"
              />
              <path
                d={bwChart.qpskPath}
                fill="none"
                stroke="#0f766e"
                strokeWidth={activeModulation === 'QPSK' ? 3 : 1.75}
                strokeOpacity={activeModulation === 'QPSK' ? 1 : 0.45}
                strokeLinecap="round"
              />

              {/* Live slider dot on active curve */}
              <circle
                cx={bwChart.toX(rollOff)}
                cy={bwChart.toY(liveValues.activeBw)}
                r={4.5}
                fill={activeModulation === 'QPSK' ? '#0f766e' : '#1d4ed8'}
                stroke="#ffffff"
                strokeWidth="1.5"
              />

              {/* Interactive Discrete Points (0, 0.25, 0.5, 0.75, 1) */}
              {points.map((pt) => {
                const x = bwChart.toX(pt.alpha);
                const yBpsk = bwChart.toY(pt.bpskBandwidthHz);
                const yQpsk = bwChart.toY(pt.qpskBandwidthHz);
                const isSelected = selectedAlpha === pt.alpha;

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
                    <circle
                      cx={x}
                      cy={yBpsk}
                      r={isSelected ? 6 : 4}
                      fill={isSelected ? '#1d4ed8' : '#ffffff'}
                      stroke="#1d4ed8"
                      strokeWidth={isSelected ? 2.5 : 2}
                      strokeOpacity={
                        activeModulation === 'BPSK' || isSelected ? 1 : 0.5
                      }
                    />
                    <circle
                      cx={x}
                      cy={yQpsk}
                      r={isSelected ? 6 : 4}
                      fill={isSelected ? '#0f766e' : '#ffffff'}
                      stroke="#0f766e"
                      strokeWidth={isSelected ? 2.5 : 2}
                      strokeOpacity={
                        activeModulation === 'QPSK' || isSelected ? 1 : 0.5
                      }
                    />
                    {isSelected && (
                      <text
                        x={pt.alpha > 0.75 ? x - 8 : x + 8}
                        y={
                          (activeModulation === 'QPSK' ? yQpsk : yBpsk) - 10
                        }
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill={
                          activeModulation === 'QPSK' ? '#0f766e' : '#1d4ed8'
                        }
                        textAnchor={pt.alpha > 0.75 ? 'end' : 'start'}
                      >
                        {formatScaledBandwidth(pt.activeBandwidthHz)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* X-axis tick labels */}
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

              {/* Axis Titles */}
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
                η = Bit Rate / Bandwidth · Comparing BPSK and QPSK
              </p>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <span
                  className="inline-block h-0.5 w-4 rounded-full bg-accent"
                  aria-hidden="true"
                />
                BPSK
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <span
                  className="inline-block h-0.5 w-4 rounded-full bg-qpsk"
                  aria-hidden="true"
                />
                QPSK
              </span>
            </div>
          </div>

          {/* Readout Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-line py-2 text-xs">
            <span>
              <span className="text-ink-subtle">
                {inspectedPoint ? 'Point α: ' : 'Slider α: '}
              </span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                {displayAlpha.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}
              </span>
            </span>
            <span>
              <span className="text-ink-subtle">BPSK: </span>
              <span className="font-mono font-semibold tabular-nums text-accent">
                {displayBpskEff.toFixed(3)} bps/Hz
              </span>
            </span>
            <span>
              <span className="text-ink-subtle">QPSK: </span>
              <span className="font-mono font-semibold tabular-nums text-qpsk">
                {displayQpskEff.toFixed(3)} bps/Hz
              </span>
            </span>
          </div>

          {/* SVG Graph 2 */}
          <div className="mt-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${CHART_W} ${CHART_H}`}
              className="h-auto w-full min-w-[400px]"
              role="img"
              aria-label="Roll-off factor versus spectral efficiency comparing BPSK and QPSK"
              onMouseLeave={() => setSelectedAlpha(null)}
            >
              {/* Horizontal Grid + Y Ticks */}
              {efficiencyYTicks.map((val) => {
                const y = efficiencySmoothCurves.toY(val);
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

              {/* Vertical Grid at exact discrete alpha values */}
              {STEP4_ROLL_OFF_VALUES.map((alpha) => (
                <line
                  key={`eff-xg-${alpha}`}
                  x1={efficiencySmoothCurves.toX(alpha)}
                  y1={PAD.top}
                  x2={efficiencySmoothCurves.toX(alpha)}
                  y2={PAD.top + PLOT_H}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />
              ))}

              {/* Current Slider Roll-off Marker Line */}
              <line
                x1={efficiencySmoothCurves.toX(rollOff)}
                y1={PAD.top}
                x2={efficiencySmoothCurves.toX(rollOff)}
                y2={PAD.top + PLOT_H}
                stroke="#64748b"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />

              {/* Smooth BPSK & QPSK Curves */}
              <path
                d={efficiencySmoothCurves.bpskPath}
                fill="none"
                stroke="#1d4ed8"
                strokeWidth={activeModulation === 'BPSK' ? 3 : 2}
                strokeLinecap="round"
              />
              <path
                d={efficiencySmoothCurves.qpskPath}
                fill="none"
                stroke="#0f766e"
                strokeWidth={activeModulation === 'QPSK' ? 3 : 2}
                strokeLinecap="round"
              />

              {/* Live slider dots */}
              <circle
                cx={efficiencySmoothCurves.toX(rollOff)}
                cy={efficiencySmoothCurves.toY(liveValues.bpskEff)}
                r={4}
                fill="#1d4ed8"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <circle
                cx={efficiencySmoothCurves.toX(rollOff)}
                cy={efficiencySmoothCurves.toY(liveValues.qpskEff)}
                r={4}
                fill="#0f766e"
                stroke="#ffffff"
                strokeWidth="1.5"
              />

              {/* Interactive Discrete Points (0, 0.25, 0.5, 0.75, 1) */}
              {points.map((pt) => {
                const x = efficiencySmoothCurves.toX(pt.alpha);
                const yBpsk = efficiencySmoothCurves.toY(
                  pt.bpskSpectralEfficiency,
                );
                const yQpsk = efficiencySmoothCurves.toY(
                  pt.qpskSpectralEfficiency,
                );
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
                    <circle
                      cx={x}
                      cy={yBpsk}
                      r={isSelected ? 6 : 4}
                      fill={isSelected ? '#1d4ed8' : '#ffffff'}
                      stroke="#1d4ed8"
                      strokeWidth={isSelected ? 2.5 : 2}
                    />
                    <circle
                      cx={x}
                      cy={yQpsk}
                      r={isSelected ? 6 : 4}
                      fill={isSelected ? '#0f766e' : '#ffffff'}
                      stroke="#0f766e"
                      strokeWidth={isSelected ? 2.5 : 2}
                    />
                    {isSelected && (
                      <>
                        <text
                          x={pt.alpha > 0.75 ? x - 8 : x + 8}
                          y={yQpsk - 9}
                          fontSize="10"
                          fontFamily="IBM Plex Mono, monospace"
                          fontWeight="600"
                          fill="#0f766e"
                          textAnchor={pt.alpha > 0.75 ? 'end' : 'start'}
                        >
                          {pt.qpskSpectralEfficiency.toFixed(2)}
                        </text>
                        <text
                          x={pt.alpha > 0.75 ? x - 8 : x + 8}
                          y={yBpsk + 16}
                          fontSize="10"
                          fontFamily="IBM Plex Mono, monospace"
                          fontWeight="600"
                          fill="#1d4ed8"
                          textAnchor={pt.alpha > 0.75 ? 'end' : 'start'}
                        >
                          {pt.bpskSpectralEfficiency.toFixed(2)}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {/* X-axis tick labels */}
              {STEP4_ROLL_OFF_VALUES.map((alpha) => (
                <text
                  key={`eff-xl-${alpha}`}
                  x={efficiencySmoothCurves.toX(alpha)}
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

              {/* Axis Titles */}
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
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                <th className="py-2 pr-4">Roll-off (α)</th>
                <th className="py-2 pr-4 text-right">BPSK Bandwidth (Hz)</th>
                <th className="py-2 pr-4 text-right">QPSK Bandwidth (Hz)</th>
                <th className="py-2 pr-4 text-right">
                  BPSK Efficiency (bps/Hz)
                </th>
                <th className="py-2 text-right">QPSK Efficiency (bps/Hz)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono tabular-nums text-ink">
              {points.map((pt) => {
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
                    <td className="py-2.5 pr-4 font-semibold">{pt.alpha}</td>
                    <td
                      className={`py-2.5 pr-4 text-right ${
                        activeModulation === 'BPSK'
                          ? 'font-semibold text-accent'
                          : 'text-ink-muted'
                      }`}
                    >
                      {formatNumericValue(pt.bpskBandwidthHz, 2)}
                    </td>
                    <td
                      className={`py-2.5 pr-4 text-right ${
                        activeModulation === 'QPSK'
                          ? 'font-semibold text-qpsk'
                          : 'text-ink-muted'
                      }`}
                    >
                      {formatNumericValue(pt.qpskBandwidthHz, 2)}
                    </td>
                    <td className="py-2.5 pr-4 text-right">
                      {pt.bpskSpectralEfficiency.toFixed(3)}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-qpsk">
                      {pt.qpskSpectralEfficiency.toFixed(3)}
                    </td>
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
