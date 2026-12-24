import type {DemodulatedSymbol, ModulationScheme} from '../../types/simulator';

interface DecisionConstellationProps {
  scheme: ModulationScheme;
  symbols: DemodulatedSymbol[];
  highlightedIndex: number | null;
  onHighlightIndex: (index: number | null) => void;
}

const SIZE = 320;
const PAD = 32;
const PLOT_SIZE = SIZE - PAD * 2;
const LIMIT = 2.0;

function toX(v: number): number {
  const c = Math.max(-LIMIT, Math.min(LIMIT, v));
  return PAD + ((c + LIMIT) / (LIMIT * 2)) * PLOT_SIZE;
}

function toY(v: number): number {
  const c = Math.max(-LIMIT, Math.min(LIMIT, v));
  return PAD + ((LIMIT - c) / (LIMIT * 2)) * PLOT_SIZE;
}

export function DecisionConstellation({
  scheme,
  symbols,
  highlightedIndex,
  onHighlightIndex,
}: DecisionConstellationProps) {
  const center = toX(0);
  const ticks = [-2, -1, 1, 2];

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="h-auto w-full max-w-[320px]"
      role="img"
      aria-label={`${scheme} receiver decision regions with noisy received symbols`}
      onMouseLeave={() => onHighlightIndex(null)}
    >
      {/* Subtle shaded decision region backgrounds */}
      {scheme === 'BPSK' ? (
        <>
          <rect
            x={PAD}
            y={PAD}
            width={PLOT_SIZE / 2}
            height={PLOT_SIZE}
            fill="#f8fafc"
          />
          <rect
            x={center}
            y={PAD}
            width={PLOT_SIZE / 2}
            height={PLOT_SIZE}
            fill="#eff6ff"
            fillOpacity="0.45"
          />
        </>
      ) : (
        <>
          <rect x={center} y={PAD} width={PLOT_SIZE / 2} height={PLOT_SIZE / 2} fill="#eff6ff" fillOpacity="0.45" />
          <rect x={PAD} y={PAD} width={PLOT_SIZE / 2} height={PLOT_SIZE / 2} fill="#f0fdfa" fillOpacity="0.55" />
          <rect x={PAD} y={center} width={PLOT_SIZE / 2} height={PLOT_SIZE / 2} fill="#fffbeb" fillOpacity="0.55" />
          <rect x={center} y={center} width={PLOT_SIZE / 2} height={PLOT_SIZE / 2} fill="#fff1f2" fillOpacity="0.5" />
        </>
      )}

      {/* Plot border */}
      <rect
        x={PAD}
        y={PAD}
        width={PLOT_SIZE}
        height={PLOT_SIZE}
        fill="none"
        stroke="#cbd5e1"
        strokeWidth="1"
      />

      {/* Decision boundary thresholds */}
      <line
        x1={center}
        y1={PAD}
        x2={center}
        y2={SIZE - PAD}
        stroke="#1d4ed8"
        strokeWidth="1.75"
        strokeDasharray="5 4"
      />
      <line
        x1={PAD}
        y1={center}
        x2={SIZE - PAD}
        y2={center}
        stroke={scheme === 'QPSK' ? '#1d4ed8' : '#94a3b8'}
        strokeWidth={scheme === 'QPSK' ? '1.75' : '1'}
        strokeDasharray={scheme === 'QPSK' ? '5 4' : undefined}
      />

      {/* Tick labels */}
      {ticks.map((t) => (
        <g key={`d-tick-${t}`}>
          <text
            x={toX(t)}
            y={SIZE - PAD + 14}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fill="#64748b"
            textAnchor="middle"
          >
            {t > 0 ? `+${t}` : t}
          </text>
          <text
            x={PAD - 8}
            y={toY(t) + 3.5}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fill="#64748b"
            textAnchor="end"
          >
            {t > 0 ? `+${t}` : t}
          </text>
        </g>
      ))}

      {/* Axis Labels */}
      <text
        x={SIZE - 10}
        y={center + 3.5}
        fontSize="11"
        fontFamily="IBM Plex Mono, monospace"
        fontWeight="600"
        fill="#334155"
        textAnchor="middle"
      >
        I
      </text>
      <text
        x={center}
        y={18}
        fontSize="11"
        fontFamily="IBM Plex Mono, monospace"
        fontWeight="600"
        fill="#334155"
        textAnchor="middle"
      >
        Q
      </text>

      {/* Region Labels */}
      {scheme === 'BPSK' ? (
        <>
          <text
            x={PAD + 8}
            y={PAD + 16}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#475569"
          >
            I &lt; 0 → Bit 0
          </text>
          <text
            x={SIZE - PAD - 8}
            y={PAD + 16}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#1d4ed8"
            textAnchor="end"
          >
            I ≥ 0 → Bit 1
          </text>
        </>
      ) : (
        <>
          <text x={SIZE - PAD - 8} y={PAD + 16} fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#1d4ed8" textAnchor="end">
            00
          </text>
          <text x={PAD + 8} y={PAD + 16} fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#0f766e">
            01
          </text>
          <text x={PAD + 8} y={SIZE - PAD - 8} fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#b45309">
            11
          </text>
          <text x={SIZE - PAD - 8} y={SIZE - PAD - 8} fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#be123c" textAnchor="end">
            10
          </text>
        </>
      )}

      {/* Plotted Noisy Received Symbols */}
      {symbols.map((sym) => {
        const cx = toX(sym.rxI);
        const cy = toY(sym.rxQ);
        const isHighlighted = highlightedIndex === sym.index;
        const dimmed = highlightedIndex !== null && !isHighlighted;

        return (
          <g
            key={sym.index}
            className="cursor-pointer"
            opacity={dimmed ? 0.2 : 1}
            onMouseEnter={() => onHighlightIndex(sym.index)}
            onClick={() => onHighlightIndex(isHighlighted ? null : sym.index)}
          >
            {isHighlighted && (
              <circle
                cx={cx}
                cy={cy}
                r="10"
                fill={sym.hasDifference ? '#dc2626' : '#0f766e'}
                fillOpacity="0.18"
              />
            )}

            {sym.hasDifference ? (
              <g>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHighlighted ? 5.5 : 4.5}
                  fill="#ffffff"
                  stroke="#dc2626"
                  strokeWidth="2"
                />
                <line
                  x1={cx - 2.4}
                  y1={cy - 2.4}
                  x2={cx + 2.4}
                  y2={cy + 2.4}
                  stroke="#dc2626"
                  strokeWidth="1.5"
                />
                <line
                  x1={cx + 2.4}
                  y1={cy - 2.4}
                  x2={cx - 2.4}
                  y2={cy + 2.4}
                  stroke="#dc2626"
                  strokeWidth="1.5"
                />
              </g>
            ) : (
              <circle
                cx={cx}
                cy={cy}
                r={isHighlighted ? 5.5 : 4}
                fill="#0f766e"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
