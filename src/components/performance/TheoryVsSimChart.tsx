import {useMemo, useState} from 'react';
import {
  MODULATION_COLORS,
  MODULATION_SCHEMES,
} from '../../data/communicationConcepts';
import type {EbN0SweepPoint, ModulationScheme} from '../../types/simulator';
import {
  calculateTheoreticalBer,
  calculateTheoreticalSer,
  formatErrorRateWithBound,
  formatTheoryRate,
} from '../../utils/theoretical';

interface TheoryVsSimChartProps {
  mode: 'ber' | 'ser';
  points: EbN0SweepPoint[];
  bitsPerPoint: number;
  visibleSchemes: Record<ModulationScheme, boolean>;
}

const CHART_W = 720;
const CHART_H = 360;
const PAD = {left: 72, right: 26, top: 26, bottom: 56};
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;
const LOG_MIN = -6;
const LOG_MAX = 0;
const LOG_PLOT_H = PLOT_H - 28; // Reserve bottom track for 0 observed errors
const ZERO_TRACK_Y = PAD.top + PLOT_H - 4;

export function TheoryVsSimChart({
  mode,
  points,
  bitsPerPoint,
  visibleSchemes,
}: TheoryVsSimChartProps) {
  const [hoveredEbN0, setHoveredEbN0] = useState<number | null>(null);

  const minDb = points.length > 0 ? points[0].ebN0Db : 0;
  const maxDb = points.length > 0 ? points[points.length - 1].ebN0Db : 14;
  const dbSpan = Math.max(1, maxDb - minDb);

  const toX = (ebN0Db: number) => PAD.left + ((ebN0Db - minDb) / dbSpan) * PLOT_W;
  const toY = (val: number) => {
    if (val <= 0) {
      return ZERO_TRACK_Y;
    }
    const logVal = Math.max(LOG_MIN, Math.min(LOG_MAX, Math.log10(val)));
    return PAD.top + ((LOG_MAX - logVal) / (LOG_MAX - LOG_MIN)) * LOG_PLOT_H;
  };

  const yTicks = useMemo(
    () =>
      [0, -1, -2, -3, -4, -5, -6].map((exp) => ({
        exp,
        label: `10^${exp}`,
        y: PAD.top + ((LOG_MAX - exp) / (LOG_MAX - LOG_MIN)) * LOG_PLOT_H,
      })),
    [],
  );

  const activeSchemes = MODULATION_SCHEMES.filter((s) => visibleSchemes[s]);

  // Smooth theoretical curves sampled every 0.25 dB
  const theoryPaths = useMemo(() => {
    const paths = {} as Record<ModulationScheme, string>;
    const step = 0.25;
    for (const scheme of MODULATION_SCHEMES) {
      let d = '';
      let penDown = false;
      for (let db = minDb; db <= maxDb + 1e-9; db += step) {
        const value =
          mode === 'ber'
            ? calculateTheoreticalBer(db, scheme).value
            : calculateTheoreticalSer(db, scheme).value;
        if (value <= 0 || value < Math.pow(10, LOG_MIN)) {
          penDown = false;
          continue;
        }
        const x = toX(db).toFixed(2);
        const y = toY(value).toFixed(2);
        d += `${penDown ? 'L' : 'M'} ${x} ${y} `;
        penDown = true;
      }
      paths[scheme] = d.trim();
    }
    return paths;
  }, [mode, minDb, maxDb]);

  // Dashed simulated curves connecting non-zero observed points
  const simPaths = useMemo(() => {
    const paths = {} as Record<ModulationScheme, string>;
    for (const scheme of MODULATION_SCHEMES) {
      let d = '';
      let penDown = false;
      for (const pt of points) {
        const r = pt.results[scheme];
        const val = mode === 'ber' ? r.ber : r.ser;
        const errs = mode === 'ber' ? r.incorrectBits : r.incorrectSymbols;
        if (errs === 0 || val <= 0) {
          penDown = false;
          continue;
        }
        const x = toX(pt.ebN0Db).toFixed(2);
        const y = toY(val).toFixed(2);
        d += `${penDown ? 'L' : 'M'} ${x} ${y} `;
        penDown = true;
      }
      paths[scheme] = d.trim();
    }
    return paths;
  }, [points, mode]);

  const inspected =
    hoveredEbN0 !== null
      ? points.find((p) => p.ebN0Db === hoveredEbN0) ?? null
      : points[0] ?? null;

  const metricLabel = mode === 'ber' ? 'BER' : 'SER';
  const axisTitle =
    mode === 'ber' ? 'Bit Error Rate (BER)' : 'Symbol Error Rate (SER)';

  return (
    <article className="rounded-xl border border-line bg-surface p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-ink">
            {metricLabel} vs. Eb/N₀ (Theoretical &amp; Simulated)
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Log₁₀ scale · {bitsPerPoint.toLocaleString('en-US')} bits / scheme /
            Eb/N₀ point (Es/N₀ = k·Eb/N₀)
          </p>
        </div>

        {/* Line Style Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <svg width="24" height="8" aria-hidden="true">
              <line x1="0" y1="4" x2="24" y2="4" stroke="#334155" strokeWidth="2.2" />
            </svg>
            Theoretical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="24" height="8" aria-hidden="true">
              <line
                x1="0"
                y1="4"
                x2="24"
                y2="4"
                stroke="#334155"
                strokeWidth="1.8"
                strokeDasharray="4 3"
              />
              <circle cx="12" cy="4" r="2.6" fill="#ffffff" stroke="#334155" strokeWidth="1.6" />
            </svg>
            Simulated
          </span>
        </div>
      </div>

      {/* Hover / Default Readout Strip */}
      {inspected && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-line py-2.5 text-xs">
          <span>
            <span className="text-ink-subtle">Eb/N₀: </span>
            <span className="font-mono font-semibold tabular-nums text-ink">
              {inspected.ebN0Db} dB
            </span>
          </span>
          {activeSchemes.length === 0 ? (
            <span className="text-ink-subtle">
              Select at least one modulation scheme above to plot curves.
            </span>
          ) : (
            activeSchemes.map((s) => {
              const r = inspected.results[s];
              const theo = mode === 'ber' ? r.theoreticalBer : r.theoreticalSer;
              const sim = mode === 'ber' ? r.ber : r.ser;
              const err = mode === 'ber' ? r.incorrectBits : r.incorrectSymbols;
              const tot = mode === 'ber' ? r.totalBits : r.totalSymbols;
              return (
                <span key={`rd-${mode}-${s}`} className="inline-flex flex-wrap items-baseline gap-1">
                  <span
                    className="font-mono font-semibold"
                    style={{color: MODULATION_COLORS[s]}}
                  >
                    {s}
                  </span>
                  <span className="font-mono tabular-nums text-ink">
                    T:{formatTheoryRate(theo)}
                  </span>
                  <span className="text-slate-300">/</span>
                  <span className="font-mono tabular-nums text-ink-muted">
                    S:{formatErrorRateWithBound(sim, err, tot)}
                  </span>
                </span>
              );
            })
          )}
        </div>
      )}

      {/* SVG Logarithmic Chart */}
      <div className="mt-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="h-auto w-full min-w-[460px]"
          role="img"
          aria-label={`Logarithmic ${metricLabel} versus Eb/N0 graph comparing theoretical and simulated curves`}
          onMouseLeave={() => setHoveredEbN0(null)}
        >
          {/* Horizontal grid lines */}
          {yTicks.map((tick) => (
            <g key={`yt-${mode}-${tick.exp}`}>
              <line
                x1={PAD.left}
                y1={tick.y}
                x2={CHART_W - PAD.right}
                y2={tick.y}
                stroke={tick.exp === 0 ? '#94a3b8' : '#e2e6ec'}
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

          {/* Explicit bottom track for 0 observed errors (finite sample bound) */}
          <line
            x1={PAD.left}
            y1={ZERO_TRACK_Y}
            x2={CHART_W - PAD.right}
            y2={ZERO_TRACK_Y}
            stroke="#cbd5e1"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          <text
            x={PAD.left - 10}
            y={ZERO_TRACK_Y + 3.5}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fill="#64748b"
            textAnchor="end"
          >
            0 obs.
          </text>

          {/* Vertical grid lines at simulated Eb/N0 points */}
          {points.map((pt) => (
            <line
              key={`xg-${mode}-${pt.ebN0Db}`}
              x1={toX(pt.ebN0Db)}
              y1={PAD.top}
              x2={toX(pt.ebN0Db)}
              y2={PAD.top + PLOT_H}
              stroke={hoveredEbN0 === pt.ebN0Db ? '#cbd5e1' : '#f1f5f9'}
              strokeWidth={hoveredEbN0 === pt.ebN0Db ? 1.5 : 1}
              strokeDasharray={hoveredEbN0 === pt.ebN0Db ? '3 3' : undefined}
            />
          ))}

          {/* Theoretical Solid Curves */}
          {activeSchemes.map((s) =>
            theoryPaths[s] ? (
              <path
                key={`theo-${mode}-${s}`}
                d={theoryPaths[s]}
                fill="none"
                stroke={MODULATION_COLORS[s]}
                strokeWidth="2.3"
                strokeOpacity="0.92"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null,
          )}

          {/* Simulated Dashed Curves */}
          {activeSchemes.map((s) =>
            simPaths[s] ? (
              <path
                key={`sim-${mode}-${s}`}
                d={simPaths[s]}
                fill="none"
                stroke={MODULATION_COLORS[s]}
                strokeWidth="1.65"
                strokeDasharray="5 4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null,
          )}

          {/* Interactive Hit Columns & Simulated Point Markers */}
          {points.map((pt) => {
            const x = toX(pt.ebN0Db);
            const isHovered = hoveredEbN0 === pt.ebN0Db;
            const colWidth = PLOT_W / Math.max(1, points.length);

            return (
              <g
                key={`col-${mode}-${pt.ebN0Db}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredEbN0(pt.ebN0Db)}
                onClick={() => setHoveredEbN0(isHovered ? null : pt.ebN0Db)}
              >
                <rect
                  x={x - colWidth / 2}
                  y={PAD.top}
                  width={colWidth}
                  height={PLOT_H}
                  fill="transparent"
                />

                {activeSchemes.map((s, idx) => {
                  const r = pt.results[s];
                  const val = mode === 'ber' ? r.ber : r.ser;
                  const errs = mode === 'ber' ? r.incorrectBits : r.incorrectSymbols;
                  const color = MODULATION_COLORS[s];

                  if (errs === 0 || val <= 0) {
                    const offset = (idx - (activeSchemes.length - 1) / 2) * 5;
                    return (
                      <polygon
                        key={`z-${mode}-${s}-${pt.ebN0Db}`}
                        points={`${x + offset},${ZERO_TRACK_Y - 4.2} ${x + offset + 4.2},${ZERO_TRACK_Y} ${x + offset},${ZERO_TRACK_Y + 4.2} ${x + offset - 4.2},${ZERO_TRACK_Y}`}
                        fill="#ffffff"
                        stroke={color}
                        strokeWidth={isHovered ? 2.1 : 1.5}
                      />
                    );
                  }

                  const y = toY(val);
                  return (
                    <circle
                      key={`m-${mode}-${s}-${pt.ebN0Db}`}
                      cx={x}
                      cy={y}
                      r={isHovered ? 5 : 3.6}
                      fill={isHovered ? color : '#ffffff'}
                      stroke={color}
                      strokeWidth={isHovered ? 2.2 : 1.9}
                    />
                  );
                })}
              </g>
            );
          })}

          {/* X-axis tick labels */}
          {points.map((pt) => (
            <text
              key={`xl-${mode}-${pt.ebN0Db}`}
              x={toX(pt.ebN0Db)}
              y={PAD.top + PLOT_H + 22}
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fill={hoveredEbN0 === pt.ebN0Db ? '#0f172a' : '#64748b'}
              fontWeight={hoveredEbN0 === pt.ebN0Db ? '600' : '400'}
              textAnchor="middle"
            >
              {pt.ebN0Db}
            </text>
          ))}

          {/* Axis Labels */}
          <text
            x={PAD.left + PLOT_W / 2}
            y={CHART_H - 10}
            fontSize="12"
            fontFamily="DM Sans, sans-serif"
            fontWeight="500"
            fill="#334155"
            textAnchor="middle"
          >
            Eb/N₀ (dB)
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
            {axisTitle}
          </text>
        </svg>
      </div>

      <p className="mt-2 text-xs text-ink-subtle">
        Hollow diamonds on the <span className="font-mono text-ink">0 obs.</span>{' '}
        track indicate zero observed errors within the finite sample size (upper
        bound &lt; 1/N), not a true probability of zero.
      </p>
    </article>
  );
}
