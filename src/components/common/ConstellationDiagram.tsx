import type {ModulationScheme} from '../../types/simulator';
import {MODULATION_SPECS} from '../../data/communicationConcepts';

interface ConstellationDiagramProps {
  scheme: ModulationScheme;
  active?: boolean;
  compact?: boolean;
  symbolCounts?: Record<string, number>;
  highlightedBits?: string | null;
  onSelectPoint?: (bits: string | null) => void;
}

export function ConstellationDiagram({
  scheme,
  active = false,
  compact = false,
  symbolCounts,
  highlightedBits = null,
  onSelectPoint,
}: ConstellationDiagramProps) {
  const spec = MODULATION_SPECS[scheme];
  const size = 240;
  const center = size / 2;
  const radius = 68;
  const hasLiveCounts = Boolean(symbolCounts);

  const primaryColor = scheme === 'QPSK' ? '#0f766e' : '#1d4ed8';
  const inactiveStroke = '#334155';
  const inactivePoint = '#475569';
  const totalSymbols = symbolCounts
    ? Object.values(symbolCounts).reduce((sum, n) => sum + n, 0)
    : 0;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={compact ? 'h-40 w-40' : 'h-56 w-full max-w-[260px]'}
      role="img"
      aria-label={`${spec.fullName} I-Q constellation diagram`}
    >
      {/* Subtle coordinate grid */}
      <g stroke="#e2e6ec" strokeWidth="1">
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
      </g>

      {/* Unit circle */}
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={active ? (scheme === 'QPSK' ? '#99f6e4' : '#bfdbfe') : '#cbd5e1'}
        strokeWidth="1.25"
        strokeDasharray="4 4"
      />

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
        x={size - 12}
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

      {/* Symbol constellation points */}
      {spec.constellationPoints.map((pt) => {
        const cx = center + pt.i * radius;
        const cy = center - pt.q * radius;
        const count = symbolCounts ? (symbolCounts[pt.bits] ?? 0) : 0;
        const isHit = hasLiveCounts && count > 0;
        const isHighlighted = highlightedBits === pt.bits;
        const pointOpacity =
          highlightedBits && !isHighlighted
            ? 0.3
            : hasLiveCounts && totalSymbols > 0 && !isHit
              ? 0.35
              : 1;

        const pointStroke =
          isHighlighted || isHit
            ? primaryColor
            : active
              ? primaryColor
              : inactivePoint;

        const vectorStroke = active || isHighlighted || isHit ? primaryColor : inactiveStroke;

        // Weighted outer ring when live hit counts are displayed
        const outerRingRadius =
          hasLiveCounts && count > 0 && totalSymbols > 0
            ? 11 + Math.min(12, (count / totalSymbols) * 20)
            : 0;

        const labelOffsetX =
          scheme === 'BPSK' ? 0 : pt.i > 0 ? 14 : -14;
        const labelOffsetY =
          scheme === 'BPSK' ? -18 : pt.q > 0 ? -14 : 22;
        const countOffsetY =
          scheme === 'BPSK' ? 28 : pt.q > 0 ? -1 : 35;
        const anchor =
          scheme === 'BPSK' ? 'middle' : pt.i > 0 ? 'start' : 'end';

        return (
          <g
            key={pt.bits}
            opacity={pointOpacity}
            className={onSelectPoint ? 'cursor-pointer transition-opacity duration-150' : ''}
            onMouseEnter={onSelectPoint ? () => onSelectPoint(pt.bits) : undefined}
            onMouseLeave={onSelectPoint ? () => onSelectPoint(null) : undefined}
            onClick={
              onSelectPoint
                ? () =>
                    onSelectPoint(highlightedBits === pt.bits ? null : pt.bits)
                : undefined
            }
          >
            {/* Vector from origin */}
            <line
              x1={center}
              y1={center}
              x2={cx}
              y2={cy}
              stroke={vectorStroke}
              strokeWidth={isHighlighted ? '2' : '1.25'}
              strokeOpacity={isHighlighted ? '0.65' : '0.32'}
            />

            {/* Proportional hit halo for active simulation */}
            {outerRingRadius > 0 && (
              <circle
                cx={cx}
                cy={cy}
                r={outerRingRadius}
                fill={primaryColor}
                fillOpacity={isHighlighted ? 0.22 : 0.12}
              />
            )}

            {/* Symbol marker */}
            <circle
              cx={cx}
              cy={cy}
              r={isHighlighted ? 8.5 : 7}
              fill="#ffffff"
              stroke={pointStroke}
              strokeWidth={isHighlighted ? 3 : 2.5}
            />
            <circle
              cx={cx}
              cy={cy}
              r={isHighlighted ? 3 : 2.5}
              fill={pointStroke}
            />

            {/* Bit label */}
            <text
              x={cx + labelOffsetX}
              y={cy + labelOffsetY}
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
              fill="#0f172a"
              textAnchor={anchor}
            >
              {pt.bits}
            </text>

            {/* Optional hit count label */}
            {hasLiveCounts && totalSymbols > 0 && (
              <text
                x={cx + labelOffsetX}
                y={cy + countOffsetY}
                fontSize="10"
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
