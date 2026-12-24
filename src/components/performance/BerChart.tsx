import {useMemo, useState} from 'react';
import type {BerSweepPoint} from '../../types/simulator';
import {formatBerPercent, formatBerValue} from '../../utils/ber';

interface BerChartProps {
  points: BerSweepPoint[];
  bitsPerPoint: number;
}

type ScaleMode = 'log' | 'linear';

const CHART_W = 740;
const CHART_H = 340;
const PAD = {left: 72, right: 28, top: 26, bottom: 56};
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

export function BerChart({points, bitsPerPoint}: BerChartProps) {
  const [scaleMode, setScaleMode] = useState<ScaleMode>('log');
  const [hoveredSnr, setHoveredSnr] = useState<number | null>(null);

  const minSnr = points.length > 0 ? points[0].snrDb : 0;
  const maxSnr = points.length > 0 ? points[points.length - 1].snrDb : 18;
  const snrSpan = Math.max(1, maxSnr - minSnr);

  const geometry = useMemo(() => {
    const toX = (snrDb: number) => PAD.left + ((snrDb - minSnr) / snrSpan) * PLOT_W;

    if (scaleMode === 'log') {
      const logMin = -5;
      const logMax = 0;
      const logPlotH = PLOT_H - 26; // Reserve bottom track for explicit BER = 0 points
      const zeroTrackY = PAD.top + PLOT_H - 4;

      const toY = (ber: number) => {
        if (ber <= 0) {
          return zeroTrackY;
        }
        const logVal = Math.max(logMin, Math.min(logMax, Math.log10(ber)));
        return PAD.top + ((logMax - logVal) / (logMax - logMin)) * logPlotH;
      };

      const yTicks = [0, -1, -2, -3, -4, -5].map((exp) => ({
        value: Math.pow(10, exp),
        label: `10^${exp}`,
        y: PAD.top + ((logMax - exp) / (logMax - logMin)) * logPlotH,
      }));

      return {toX, toY, yTicks, zeroTrackY, hasZeroTrack: true};
    }

    const maxBer = Math.max(
      0.05,
      ...points.map((p) => Math.max(p.bpskBer, p.qpskBer)),
    );
    const yMax = Math.ceil(maxBer * 20) / 20;

    const toY = (ber: number) => PAD.top + (1 - ber / yMax) * PLOT_H;
    const yTicks = Array.from({length: 5}, (_, i) => {
      const v = (yMax * i) / 4;
      return {
        value: v,
        label: v === 0 ? '0' : v.toFixed(3).replace(/0+$/, '').replace(/\.$/, ''),
        y: toY(v),
      };
    });

    return {toX, toY, yTicks, zeroTrackY: toY(0), hasZeroTrack: false};
  }, [points, minSnr, snrSpan, scaleMode]);

  // Build connected path segments skipping BER = 0 points on log scale
  const buildPath = (getter: (pt: BerSweepPoint) => number) => {
    let d = '';
    let penDown = false;
    for (const pt of points) {
      const val = getter(pt);
      if (scaleMode === 'log' && val <= 0) {
        penDown = false;
        continue;
      }
      const x = geometry.toX(pt.snrDb).toFixed(2);
      const y = geometry.toY(val).toFixed(2);
      d += `${penDown ? 'L' : 'M'} ${x} ${y} `;
      penDown = true;
    }
    return d.trim();
  };

  const bpskPath = buildPath((p) => p.bpskBer);
  const qpskPath = buildPath((p) => p.qpskBer);

  const inspected =
    hoveredSnr !== null
      ? points.find((p) => p.snrDb === hoveredSnr) ?? null
      : points[0] ?? null;

  return (
    <div className="rounded-xl border border-line bg-surface p-6">
      {/* Header + Scale Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-ink">
            BER vs. SNR Performance Curve (BPSK &amp; QPSK)
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Measured from {bitsPerPoint.toLocaleString('en-US')} random bits per
            scheme at each channel SNR (Es/N₀) point
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Legend */}
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-ink">
              <span
                className="inline-block h-0.5 w-4 rounded-full bg-accent"
                aria-hidden="true"
              />
              BPSK
            </span>
            <span className="inline-flex items-center gap-1.5 text-ink">
              <span
                className="inline-block h-0.5 w-4 rounded-full bg-qpsk"
                aria-hidden="true"
              />
              QPSK
            </span>
          </div>

          {/* Log / Linear Toggle */}
          <div
            className="inline-flex items-center rounded-lg bg-canvas p-1"
            role="group"
            aria-label="BER Y-axis scale"
          >
            <button
              type="button"
              onClick={() => setScaleMode('log')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                scaleMode === 'log'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Log₁₀
            </button>
            <button
              type="button"
              onClick={() => setScaleMode('linear')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                scaleMode === 'linear'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Linear
            </button>
          </div>
        </div>
      </div>

      {/* Live Inspected Readout Strip */}
      {inspected && (
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1.5 border-y border-line py-2.5 text-xs">
          <span>
            <span className="text-ink-subtle">SNR: </span>
            <span className="font-mono font-semibold tabular-nums text-ink">
              {inspected.snrDb} dB
            </span>
          </span>
          <span>
            <span className="text-ink-subtle">BPSK BER: </span>
            <span className="font-mono font-semibold tabular-nums text-accent">
              {formatBerValue(inspected.bpskBer)} (
              {formatBerPercent(inspected.bpskBerPercent)})
            </span>
            <span className="ml-1 font-mono text-ink-subtle">
              [{inspected.bpskIncorrectBits}/{inspected.bpskTotalBits}]
            </span>
          </span>
          <span>
            <span className="text-ink-subtle">QPSK BER: </span>
            <span className="font-mono font-semibold tabular-nums text-qpsk">
              {formatBerValue(inspected.qpskBer)} (
              {formatBerPercent(inspected.qpskBerPercent)})
            </span>
            <span className="ml-1 font-mono text-ink-subtle">
              [{inspected.qpskIncorrectBits}/{inspected.qpskTotalBits}]
            </span>
          </span>
        </div>
      )}

      {/* SVG Plot */}
      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="h-auto w-full min-w-[480px]"
          role="img"
          aria-label="Simulated BER versus SNR graph comparing BPSK and QPSK"
          onMouseLeave={() => setHoveredSnr(null)}
        >
          {/* Horizontal grid lines & Y tick labels */}
          {geometry.yTicks.map((tick) => (
            <g key={`y-${tick.label}`}>
              <line
                x1={PAD.left}
                y1={tick.y}
                x2={CHART_W - PAD.right}
                y2={tick.y}
                stroke={tick.value === 0 ? '#94a3b8' : '#e2e6ec'}
                strokeWidth="1"
              />
              <text
                x={PAD.left - 10}
                y={tick.y + 4}
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fill="#64748b"
                textAnchor="end"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Explicit BER = 0 baseline track for log mode */}
          {geometry.hasZeroTrack && (
            <g>
              <line
                x1={PAD.left}
                y1={geometry.zeroTrackY}
                x2={CHART_W - PAD.right}
                y2={geometry.zeroTrackY}
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <text
                x={PAD.left - 10}
                y={geometry.zeroTrackY + 3.5}
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#64748b"
                textAnchor="end"
              >
                0 (none)
              </text>
            </g>
          )}

          {/* Vertical grid lines at each SNR point */}
          {points.map((pt) => (
            <line
              key={`xg-${pt.snrDb}`}
              x1={geometry.toX(pt.snrDb)}
              y1={PAD.top}
              x2={geometry.toX(pt.snrDb)}
              y2={PAD.top + PLOT_H}
              stroke={hoveredSnr === pt.snrDb ? '#cbd5e1' : '#f1f5f9'}
              strokeWidth={hoveredSnr === pt.snrDb ? 1.5 : 1}
              strokeDasharray={hoveredSnr === pt.snrDb ? '3 3' : undefined}
            />
          ))}

          {/* Connected curves */}
          {bpskPath && (
            <path
              d={bpskPath}
              fill="none"
              stroke="#1d4ed8"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {qpskPath && (
            <path
              d={qpskPath}
              fill="none"
              stroke="#0f766e"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Interactive Data Markers */}
          {points.map((pt) => {
            const x = geometry.toX(pt.snrDb);
            const yBpsk = geometry.toY(pt.bpskBer);
            const yQpsk = geometry.toY(pt.qpskBer);
            const isHovered = hoveredSnr === pt.snrDb;
            const bpskZero = scaleMode === 'log' && pt.bpskBer === 0;
            const qpskZero = scaleMode === 'log' && pt.qpskBer === 0;

            return (
              <g
                key={`pt-${pt.snrDb}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredSnr(pt.snrDb)}
                onClick={() =>
                  setHoveredSnr(isHovered ? null : pt.snrDb)
                }
              >
                <rect
                  x={x - PLOT_W / (points.length * 2)}
                  y={PAD.top}
                  width={PLOT_W / points.length}
                  height={PLOT_H}
                  fill="transparent"
                />

                {/* BPSK marker (hollow diamond if BER=0 on log track) */}
                {bpskZero ? (
                  <polygon
                    points={`${x},${yBpsk - 5} ${x + 5},${yBpsk} ${x},${yBpsk + 5} ${x - 5},${yBpsk}`}
                    fill="#ffffff"
                    stroke="#1d4ed8"
                    strokeWidth={isHovered ? 2.5 : 1.75}
                  />
                ) : (
                  <circle
                    cx={x}
                    cy={yBpsk}
                    r={isHovered ? 5.5 : 3.75}
                    fill={isHovered ? '#1d4ed8' : '#ffffff'}
                    stroke="#1d4ed8"
                    strokeWidth={isHovered ? 2.5 : 2}
                  />
                )}

                {/* QPSK marker */}
                {qpskZero ? (
                  <polygon
                    points={`${x},${yQpsk - 5} ${x + 5},${yQpsk} ${x},${yQpsk + 5} ${x - 5},${yQpsk}`}
                    fill="#ffffff"
                    stroke="#0f766e"
                    strokeWidth={isHovered ? 2.5 : 1.75}
                  />
                ) : (
                  <circle
                    cx={x}
                    cy={yQpsk}
                    r={isHovered ? 5.5 : 3.75}
                    fill={isHovered ? '#0f766e' : '#ffffff'}
                    stroke="#0f766e"
                    strokeWidth={isHovered ? 2.5 : 2}
                  />
                )}
              </g>
            );
          })}

          {/* X-axis tick labels */}
          {points.map((pt) => (
            <text
              key={`xl-${pt.snrDb}`}
              x={geometry.toX(pt.snrDb)}
              y={PAD.top + PLOT_H + 22}
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fill={hoveredSnr === pt.snrDb ? '#0f172a' : '#64748b'}
              fontWeight={hoveredSnr === pt.snrDb ? '600' : '400'}
              textAnchor="middle"
            >
              {pt.snrDb}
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
            Channel SNR (Es / N₀, dB)
          </text>
          <text
            transform={`rotate(-90 18 ${PAD.top + PLOT_H / 2})`}
            x={18}
            y={PAD.top + PLOT_H / 2}
            fontSize="12"
            fontFamily="DM Sans, sans-serif"
            fontWeight="500"
            fill="#334155"
            textAnchor="middle"
          >
            Bit Error Rate (BER)
          </text>
        </svg>
      </div>

      {geometry.hasZeroTrack && (
        <p className="mt-2 text-xs text-ink-subtle">
          Hollow diamonds on the bottom dashed track indicate measured{' '}
          <span className="font-mono text-ink">BER = 0</span> (zero bit errors
          observed for that finite sample size).
        </p>
      )}
    </div>
  );
}
