import type {ModulationScheme} from '../../types/simulator';
import {
  MODULATION_COLORS,
  MODULATION_SPECS,
} from '../../data/communicationConcepts';

interface ConstellationDiagramProps {
  scheme: ModulationScheme;
  active?: boolean;
  compact?: boolean;
  symbolCounts?: Record<string, number>;
  highlightedBits?: string | null;
  onSelectPoint?: (bits: string | null) => void;
}

const QAM_GRID_LEVELS = [-3, -1, 1, 3].map((v) => v / Math.sqrt(10));

export function ConstellationDiagram({
  scheme,
  active = false,
  compact = false,
  symbolCounts,
  highlightedBits = null,
  onSelectPoint,
}: ConstellationDiagramProps) {
  const spec = MODULATION_SPECS[scheme];
  const isDense = scheme === '8-PSK' || scheme === '16-QAM';
  const size = isDense ? 276 : 240;
  const center = size / 2;
  const radius = scheme === '16-QAM' ? 84 : scheme === '8-PSK' ? 76 : 68;
  const hasLiveCounts = Boolean(symbolCounts);

  const primaryColor = MODULATION_COLORS[scheme];
  const inactiveStroke = '#334155';
  const inactivePoint = '#475569';
  const totalSymbols = symbolCounts
    ? Object.values(symbolCounts).reduce((sum, n) => sum + n, 0)
    : 0;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={compact ? 'h-40 w-40' : 'h-60 w-full max-w-[280px]'}
      role="img"
      aria-label={`${spec.fullName} I-Q constellation diagram`}
    >
      {/* Coordinate grid */}
      <g stroke="#e2e6ec" strokeWidth="1">
        {scheme === '16-QAM' ? (
          <>
            {QAM_GRID_LEVELS.map((lvl) => (
              <g key={lvl.toFixed(3)}>
                <line
                  x1={center + lvl * radius}
                  y1={24}
                  x2={center + lvl * radius}
                  y2={size - 24}
                  strokeDasharray="2 3"
                />
                <line
                  x1={24}
                  y1={center - lvl * radius}
                  x2={size - 24}
                  y2={center - lvl * radius}
                  strokeDasharray="2 3"
                />
              </g>
            ))}
          </>
        ) : (
          <>
            <line
              x1={center - radius}
              y1={24}
              x2={center - radius}
              y2={size - 24}
              strokeDasharray="2 3"
            />
            <line
              x1={center + radius}
              y1={24}
              x2={center + radius}
              y2={size - 24}
              strokeDasharray="2 3"
            />
            <line
              x1={24}
              y1={center - radius}
              x2={size - 24}
              y2={center - radius}
              strokeDasharray="2 3"
            />
            <line
              x1={24}
              y1={center + radius}
              x2={size - 24}
              y2={center + radius}
              strokeDasharray="2 3"
            />
          </>
        )}
      </g>

      {/* Unit energy reference circle (shown for PSK schemes) */}
      {scheme !== '16-QAM' && (
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={active ? primaryColor : '#cbd5e1'}
          strokeOpacity={active ? 0.35 : 1}
          strokeWidth="1.25"
          strokeDasharray="4 4"
        />
      )}

      {/* I and Q Axes */}
      <line
        x1={22}
        y1={center}
        x2={size - 22}
        y2={center}
        stroke="#94a3b8"
        strokeWidth="1.2"
      />
      <line
        x1={center}
        y1={22}
        x2={center}
        y2={size - 22}
        stroke="#94a3b8"
        strokeWidth="1.2"
      />

      {/* Axis Labels */}
      <text
        x={size - 11}
        y={center + 4}
        fontSize="11"
        fontFamily="IBM Plex Mono, monospace"
        fontWeight="600"
        fill="#475569"
        textAnchor="middle"
      >
        I
      </text>
      <text
        x={center}
        y={14}
        fontSize="11"
        fontFamily="IBM Plex Mono, monospace"
        fontWeight="600"
        fill="#475569"
        textAnchor="middle"
      >
        Q
      </text>

      {/* Coordinate tick hints */}
      {!isDense && (
        <>
          <text
            x={center + radius}
            y={center + 14}
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fill="#94a3b8"
            textAnchor="middle"
          >
            {scheme === 'BPSK' ? '+1' : '+1/√2'}
          </text>
          <text
            x={center - radius}
            y={center + 14}
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fill="#94a3b8"
            textAnchor="middle"
          >
            {scheme === 'BPSK' ? '-1' : '-1/√2'}
          </text>
        </>
      )}

      {scheme === '16-QAM' && !compact && (
        <>
          <text
            x={center + (3 / Math.sqrt(10)) * radius}
            y={size - 10}
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fill="#94a3b8"
            textAnchor="middle"
          >
            +3/√10
          </text>
          <text
            x={center - (3 / Math.sqrt(10)) * radius}
            y={size - 10}
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fill="#94a3b8"
            textAnchor="middle"
          >
            -3/√10
          </text>
        </>
      )}

      {/* Symbol constellation points */}
      {spec.constellationPoints.map((pt) => {
        const cx = center + pt.i * radius;
        const cy = center - pt.q * radius;
        const count = symbolCounts ? (symbolCounts[pt.bits] ?? 0) : 0;
        const isHit = hasLiveCounts && count > 0;
        const isHighlighted = highlightedBits === pt.bits;
        const pointOpacity =
          highlightedBits && !isHighlighted
            ? 0.25
            : hasLiveCounts && totalSymbols > 0 && !isHit
              ? 0.35
              : 1;

        const pointStroke =
          isHighlighted || isHit
            ? primaryColor
            : active
              ? primaryColor
              : inactivePoint;

        const vectorStroke =
          active || isHighlighted || isHit ? primaryColor : inactiveStroke;

        const outerRingRadius =
          hasLiveCounts && count > 0 && totalSymbols > 0
            ? (scheme === '16-QAM' ? 7 : 10) +
              Math.min(scheme === '16-QAM' ? 8 : 11, (count / totalSymbols) * 20)
            : 0;

        let labelX = cx;
        let labelY = cy;
        let anchor: 'start' | 'middle' | 'end' = 'middle';
        let countY = cy + 28;

        if (scheme === 'BPSK') {
          labelX = cx;
          labelY = cy - 18;
          countY = cy + 28;
          anchor = 'middle';
        } else if (scheme === 'QPSK') {
          labelX = cx + (pt.i > 0 ? 14 : -14);
          labelY = cy + (pt.q > 0 ? -14 : 22);
          countY = cy + (pt.q > 0 ? -1 : 35);
          anchor = pt.i > 0 ? 'start' : 'end';
        } else if (scheme === '8-PSK') {
          const labelR = radius + 24;
          labelX = center + pt.i * labelR;
          labelY = center - pt.q * labelR + 4;
          anchor =
            Math.abs(pt.i) < 0.2 ? 'middle' : pt.i > 0 ? 'start' : 'end';
          if (Math.abs(pt.q) < 0.2) {
            labelX = cx + (pt.i > 0 ? 14 : -14);
            labelY = cy - 11;
          } else if (Math.abs(pt.i) < 0.2) {
            labelX = cx;
            labelY = pt.q > 0 ? cy - 15 : cy + 20;
          }
          countY = labelY + 11;
        } else {
          // 16-QAM clean above-dot labels
          labelX = cx;
          labelY = cy - 10;
          anchor = 'middle';
          countY = cy + 16;
        }

        const markerR =
          scheme === '16-QAM'
            ? isHighlighted
              ? 6.5
              : 5
            : scheme === '8-PSK'
              ? isHighlighted
                ? 7.5
                : 6
              : isHighlighted
                ? 8.5
                : 7;

        const showCountText =
          hasLiveCounts && totalSymbols > 0 && !compact && scheme !== '16-QAM';
        const showLabel = !(compact && scheme === '16-QAM');

        return (
          <g
            key={pt.bits}
            opacity={pointOpacity}
            className={
              onSelectPoint ? 'cursor-pointer transition-opacity duration-150' : ''
            }
            onMouseEnter={onSelectPoint ? () => onSelectPoint(pt.bits) : undefined}
            onMouseLeave={onSelectPoint ? () => onSelectPoint(null) : undefined}
            onClick={
              onSelectPoint
                ? () =>
                    onSelectPoint(highlightedBits === pt.bits ? null : pt.bits)
                : undefined
            }
          >
            {/* Vector from origin (omitted on dense 16-QAM for clarity) */}
            {scheme !== '16-QAM' && (
              <line
                x1={center}
                y1={center}
                x2={cx}
                y2={cy}
                stroke={vectorStroke}
                strokeWidth={isHighlighted ? '2' : '1.15'}
                strokeOpacity={isHighlighted ? '0.65' : '0.28'}
              />
            )}

            {/* Proportional hit halo for active simulation */}
            {outerRingRadius > 0 && (
              <circle
                cx={cx}
                cy={cy}
                r={outerRingRadius}
                fill={primaryColor}
                fillOpacity={isHighlighted ? 0.25 : 0.14}
              />
            )}

            {/* Symbol marker */}
            <circle
              cx={cx}
              cy={cy}
              r={markerR}
              fill="#ffffff"
              stroke={pointStroke}
              strokeWidth={isHighlighted ? 2.8 : scheme === '16-QAM' ? 2 : 2.4}
            />
            <circle
              cx={cx}
              cy={cy}
              r={scheme === '16-QAM' ? (isHighlighted ? 2.5 : 1.8) : isHighlighted ? 3 : 2.3}
              fill={pointStroke}
            />

            {/* Bit label */}
            {showLabel && (
              <text
                x={labelX}
                y={labelY}
                fontSize={
                  scheme === '16-QAM' ? '9.5' : scheme === '8-PSK' ? '10.5' : '12'
                }
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill="#0f172a"
                textAnchor={anchor}
              >
                {pt.bits}
              </text>
            )}

            {/* Optional hit count label */}
            {showCountText && (
              <text
                x={labelX}
                y={countY}
                fontSize={scheme === '8-PSK' ? '9' : '10'}
                fontFamily="IBM Plex Mono, monospace"
                fill={isHit ? primaryColor : '#64748b'}
                textAnchor={anchor}
              >
                ×{count}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
