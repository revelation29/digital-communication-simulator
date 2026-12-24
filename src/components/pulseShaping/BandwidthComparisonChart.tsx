import {useMemo, useState} from 'react';
import type {ModulationScheme} from '../../types/simulator';
import {
  formatNumericValue,
  formatScaledBandwidth,
  generateBandwidthSweep,
  getFrequencyScale,
} from '../../utils/pulseShaping';

interface BandwidthComparisonChartProps {
  bitRateBps: number;
  rollOff: number;
  activeModulation: ModulationScheme;
  onSelectRollOff: (alpha: number) => void;
}

export function BandwidthComparisonChart({
  bitRateBps,
  rollOff,
  activeModulation,
  onSelectRollOff,
}: BandwidthComparisonChartProps) {
  const [hoveredAlpha, setHoveredAlpha] = useState<number | null>(null);

  const sweep = useMemo(
    () => generateBandwidthSweep(bitRateBps, 10),
    [bitRateBps],
  );

  const chart = useMemo(() => {
    const width = 680;
    const height = 285;
    const pad = {left: 68, right: 24, top: 24, bottom: 50};
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxBwHz = Math.max(100, ...sweep.map((p) => p.bpskBandwidthHz));
    const scale = getFrequencyScale(maxBwHz);
    const maxScaled = maxBwHz / scale.divisor;
    // Nice headroom above maximum BPSK bandwidth (at alpha = 1.0)
    const yMaxScaled = maxScaled * 1.1;

    const toX = (alpha: number) => pad.left + alpha * plotW;
    const toY = (hz: number) =>
      pad.top + (1 - hz / scale.divisor / yMaxScaled) * plotH;

    const bpskPath = sweep
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(pt.alpha).toFixed(2)} ${toY(pt.bpskBandwidthHz).toFixed(2)}`,
      )
      .join(' ');

    const qpskPath = sweep
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(pt.alpha).toFixed(2)} ${toY(pt.qpskBandwidthHz).toFixed(2)}`,
      )
      .join(' ');

    const yTickCount = 4;
    const yTicks = Array.from({length: yTickCount + 1}, (_, i) => {
      const value = (maxScaled * i) / yTickCount;
      return {
        value,
        y: pad.top + (1 - value / yMaxScaled) * plotH,
      };
    });

    const xTicks = [0, 0.2, 0.4, 0.6, 0.8, 1.0];

    return {
      width,
      height,
      pad,
      plotW,
      plotH,
      scale,
      toX,
      toY,
      bpskPath,
      qpskPath,
      yTicks,
      xTicks,
    };
  }, [sweep]);

  const inspectAlpha = hoveredAlpha ?? rollOff;
  const activePoint =
    sweep.find((pt) => Math.abs(pt.alpha - inspectAlpha) < 0.001) ?? sweep[0];

  return (
    <div className="rounded-xl border border-line bg-surface p-6">
      {/* Header & Legend */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-ink">
            Bandwidth vs. Roll-Off Factor (α)
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Constant bit rate:{' '}
            <span className="font-mono font-medium tabular-nums text-ink">
              Rb = {formatNumericValue(bitRateBps, 0)} bps
            </span>{' '}
            · Click any point along α to update the slider
          </p>
        </div>

        {/* Crisp curve legend */}
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-0.5 w-5 rounded-full bg-accent"
              aria-hidden="true"
            />
            <span
              className={
                activeModulation === 'BPSK'
                  ? 'font-semibold text-ink'
                  : 'text-ink-muted'
              }
            >
              BPSK (Rs = Rb)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-0.5 w-5 rounded-full bg-qpsk"
              aria-hidden="true"
            />
            <span
              className={
                activeModulation === 'QPSK'
                  ? 'font-semibold text-ink'
                  : 'text-ink-muted'
              }
            >
              QPSK (Rs = Rb / 2)
            </span>
          </div>
        </div>
      </div>

      {/* Live Inspected Readout Strip */}
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-line py-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-ink-subtle">
            {hoveredAlpha !== null ? 'Inspecting α' : 'Active α'}:
          </span>
          <span className="font-mono font-semibold tabular-nums text-ink">
            {activePoint.alpha.toFixed(1)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-ink-subtle">BPSK Bandwidth:</span>
          <span className="font-mono font-semibold tabular-nums text-accent">
            {formatScaledBandwidth(activePoint.bpskBandwidthHz)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-ink-subtle">QPSK Bandwidth:</span>
          <span className="font-mono font-semibold tabular-nums text-qpsk">
            {formatScaledBandwidth(activePoint.qpskBandwidthHz)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-ink-subtle">Difference:</span>
          <span className="font-mono font-medium tabular-nums text-ink">
            {formatScaledBandwidth(
              activePoint.bpskBandwidthHz - activePoint.qpskBandwidthHz,
            )}{' '}
            saved by QPSK
          </span>
        </div>
      </div>

      {/* SVG Plot */}
      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          className="h-auto w-full min-w-[460px]"
          role="img"
          aria-label={`Bandwidth comparison chart for BPSK and QPSK across roll-off factor 0 to 1 at ${bitRateBps} bps`}
          onMouseLeave={() => setHoveredAlpha(null)}
        >
          {/* Horizontal grid lines & Y-axis tick labels */}
          {chart.yTicks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={chart.pad.left}
                y1={tick.y}
                x2={chart.width - chart.pad.right}
                y2={tick.y}
                stroke={tick.value === 0 ? '#94a3b8' : '#e2e6ec'}
                strokeWidth="1"
              />
              <text
                x={chart.pad.left - 10}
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

          {/* Subtle vertical grid lines */}
          {chart.xTicks.map((alpha) => (
            <line
              key={`xg-${alpha}`}
              x1={chart.toX(alpha)}
              y1={chart.pad.top}
              x2={chart.toX(alpha)}
              y2={chart.pad.top + chart.plotH}
              stroke="#f1f5f9"
              strokeWidth="1"
            />
          ))}

          {/* Active roll-off vertical marker */}
          <line
            x1={chart.toX(rollOff)}
            y1={chart.pad.top}
            x2={chart.toX(rollOff)}
            y2={chart.pad.top + chart.plotH}
            stroke="#64748b"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />

          {/* BPSK curve */}
          <path
            d={chart.bpskPath}
            fill="none"
            stroke="#1d4ed8"
            strokeWidth={activeModulation === 'BPSK' ? 3 : 2}
            strokeOpacity={activeModulation === 'BPSK' ? 1 : 0.72}
            strokeLinecap="round"
          />

          {/* QPSK curve */}
          <path
            d={chart.qpskPath}
            fill="none"
            stroke="#0f766e"
            strokeWidth={activeModulation === 'QPSK' ? 3 : 2}
            strokeOpacity={activeModulation === 'QPSK' ? 1 : 0.72}
            strokeLinecap="round"
          />

          {/* Interactive alpha data points (0.0 to 1.0 in 0.1 steps) */}
          {sweep.map((pt) => {
            const x = chart.toX(pt.alpha);
            const yBpsk = chart.toY(pt.bpskBandwidthHz);
            const yQpsk = chart.toY(pt.qpskBandwidthHz);
            const isActive = Math.abs(pt.alpha - rollOff) < 0.001;
            const isHovered =
              hoveredAlpha !== null &&
              Math.abs(pt.alpha - hoveredAlpha) < 0.001;
            const highlight = isActive || isHovered;

            return (
              <g
                key={pt.alpha}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredAlpha(pt.alpha)}
                onClick={() => onSelectRollOff(pt.alpha)}
              >
                {/* Invisible wider hit target strip for effortless hover/click */}
                <rect
                  x={x - chart.plotW / 22}
                  y={chart.pad.top}
                  width={chart.plotW / 11}
                  height={chart.plotH}
                  fill="transparent"
                />

                {/* BPSK dot */}
                <circle
                  cx={x}
                  cy={yBpsk}
                  r={highlight ? 5.5 : 3}
                  fill={highlight ? '#1d4ed8' : '#ffffff'}
                  stroke="#1d4ed8"
                  strokeWidth={highlight ? 2.5 : 1.75}
                />

                {/* QPSK dot */}
                <circle
                  cx={x}
                  cy={yQpsk}
                  r={highlight ? 5.5 : 3}
                  fill={highlight ? '#0f766e' : '#ffffff'}
                  stroke="#0f766e"
                  strokeWidth={highlight ? 2.5 : 1.75}
                />
              </g>
            );
          })}

          {/* X-axis tick labels */}
          {chart.xTicks.map((alpha) => (
            <text
              key={`xl-${alpha}`}
              x={chart.toX(alpha)}
              y={chart.pad.top + chart.plotH + 20}
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fill="#64748b"
              textAnchor="middle"
            >
              {alpha.toFixed(1)}
            </text>
          ))}

          {/* Axis Titles */}
          <text
            x={chart.pad.left + chart.plotW / 2}
            y={chart.height - 8}
            fontSize="12"
            fontFamily="DM Sans, sans-serif"
            fontWeight="500"
            fill="#334155"
            textAnchor="middle"
          >
            Roll-off factor (α)
          </text>

          <text
            transform={`rotate(-90 18 ${chart.pad.top + chart.plotH / 2})`}
            x={18}
            y={chart.pad.top + chart.plotH / 2}
            fontSize="12"
            fontFamily="DM Sans, sans-serif"
            fontWeight="500"
            fill="#334155"
            textAnchor="middle"
          >
            Bandwidth B ({chart.scale.unit})
          </text>
        </svg>
      </div>
    </div>
  );
}
