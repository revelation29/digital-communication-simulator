import type {ModulationScheme} from '../../types/simulator';
import {MODULATION_SPECS} from '../../data/communicationConcepts';

interface ConstellationDiagramProps {
  scheme: ModulationScheme;
  active?: boolean;
  compact?: boolean;
}

export function ConstellationDiagram({
  scheme,
  active = false,
  compact = false,
}: ConstellationDiagramProps) {
  const spec = MODULATION_SPECS[scheme];
  const size = 220;
  const center = size / 2;
  const radius = 64;

  const accentStroke =
    scheme === 'QPSK'
      ? active
        ? '#0f766e'
        : '#334155'
      : active
        ? '#1d4ed8'
        : '#334155';

  const pointFill =
    scheme === 'QPSK'
      ? active
        ? '#0f766e'
        : '#475569'
      : active
        ? '#1d4ed8'
        : '#475569';

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={compact ? 'h-40 w-40' : 'h-48 w-full max-w-[220px]'}
      role="img"
      aria-label={`${spec.fullName} I-Q constellation diagram`}
    >
      {/* Subtle coordinate grid */}
      <g stroke="#e2e6ec" strokeWidth="1">
        <line x1={center - radius} y1={24} x2={center - radius} y2={size - 24} strokeDasharray="2 3" />
        <line x1={center + radius} y1={24} x2={center + radius} y2={size - 24} strokeDasharray="2 3" />
        <line x1={24} y1={center - radius} x2={size - 24} y2={center - radius} strokeDasharray="2 3" />
        <line x1={24} y1={center + radius} x2={size - 24} y2={center + radius} strokeDasharray="2 3" />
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
      <line x1={20} y1={center} x2={size - 20} y2={center} stroke="#94a3b8" strokeWidth="1.2" />
      <line x1={center} y1={20} x2={center} y2={size - 20} stroke="#94a3b8" strokeWidth="1.2" />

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
        y={13}
        fontSize="11"
        fontFamily="IBM Plex Mono, monospace"
        fontWeight="600"
        fill="#475569"
        textAnchor="middle"
      >
        Q
      </text>

      {/* Decision boundary indicators for QPSK or BPSK */}
      {spec.constellationPoints.map((pt) => {
        const cx = center + pt.i * radius;
        const cy = center - pt.q * radius;
        const labelOffsetX =
          scheme === 'BPSK' ? 0 : pt.i > 0 ? 12 : -12;
        const labelOffsetY =
          scheme === 'BPSK' ? -15 : pt.q > 0 ? -12 : 20;
        const anchor =
          scheme === 'BPSK' ? 'middle' : pt.i > 0 ? 'start' : 'end';

        return (
          <g key={pt.bits}>
            {/* Vector from origin */}
            <line
              x1={center}
              y1={center}
              x2={cx}
              y2={cy}
              stroke={accentStroke}
              strokeWidth="1.25"
              strokeOpacity="0.35"
            />
            {/* Symbol marker */}
            <circle
              cx={cx}
              cy={cy}
              r="7.5"
              fill="#ffffff"
              stroke={pointFill}
              strokeWidth="2.5"
            />
            <circle cx={cx} cy={cy} r="2.5" fill={pointFill} />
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
          </g>
        );
      })}
    </svg>
  );
}
