import {MODULATION_SPECS} from '../../data/communicationConcepts';
import type {AwgnSymbolSample, ModulationScheme} from '../../types/simulator';

interface AwgnConstellationPairProps {
  scheme: ModulationScheme;
  samples: AwgnSymbolSample[];
  snrDb: number;
  showVectors: boolean;
  onToggleVectors: (show: boolean) => void;
  highlightedIndex: number | null;
  onHighlightIndex: (index: number | null) => void;
}

const STATE_COLORS: Record<ModulationScheme, Record<string, string>> = {
  BPSK: {
    '0': '#1d4ed8',
    '1': '#b45309',
  },
  QPSK: {
    '00': '#1d4ed8',
    '01': '#0f766e',
    '11': '#b45309',
    '10': '#be123c',
  },
  '8-PSK': {
    '000': '#1d4ed8',
    '001': '#0f766e',
    '011': '#15803d',
    '010': '#ca8a04',
    '110': '#b45309',
    '111': '#be123c',
    '101': '#7e22ce',
    '100': '#0369a1',
  },
  '16-QAM': {
    '0000': '#be123c',
    '0100': '#e11d48',
    '1100': '#9333ea',
    '1000': '#7e22ce',
    '0001': '#b45309',
    '0101': '#d97706',
    '1101': '#0284c7',
    '1001': '#0369a1',
    '0011': '#0f766e',
    '0111': '#14b8a6',
    '1111': '#1d4ed8',
    '1011': '#2563eb',
    '0010': '#15803d',
    '0110': '#16a34a',
    '1110': '#4f46e5',
    '1010': '#4338ca',
  },
};

const SIZE = 320;
const PAD = 32;
const PLOT_SIZE = SIZE - PAD * 2;
const LIMIT = 2.0;

function toSvgX(value: number): number {
  const clamped = Math.max(-LIMIT, Math.min(LIMIT, value));
  return PAD + ((clamped + LIMIT) / (LIMIT * 2)) * PLOT_SIZE;
}

function toSvgY(value: number): number {
  const clamped = Math.max(-LIMIT, Math.min(LIMIT, value));
  return PAD + ((LIMIT - clamped) / (LIMIT * 2)) * PLOT_SIZE;
}

function CoordinateGrid({scheme}: {scheme: ModulationScheme}) {
  const center = toSvgX(0);
  const unitRadius = ((1 / LIMIT) * PLOT_SIZE) / 2;
  const ticks = [-2, -1, 1, 2];

  return (
    <g>
      {/* Background grid lines */}
      {ticks.map((t) => (
        <g key={`grid-${t}`}>
          <line
            x1={toSvgX(t)}
            y1={PAD}
            x2={toSvgX(t)}
            y2={SIZE - PAD}
            stroke="#e2e6ec"
            strokeWidth="1"
            strokeDasharray={Math.abs(t) === 1 ? '3 3' : undefined}
          />
          <line
            x1={PAD}
            y1={toSvgY(t)}
            x2={SIZE - PAD}
            y2={toSvgY(t)}
            stroke="#e2e6ec"
            strokeWidth="1"
            strokeDasharray={Math.abs(t) === 1 ? '3 3' : undefined}
          />
        </g>
      ))}

      {/* Outer plot boundary */}
      <rect
        x={PAD}
        y={PAD}
        width={PLOT_SIZE}
        height={PLOT_SIZE}
        fill="none"
        stroke="#cbd5e1"
        strokeWidth="1"
      />

      {/* Unit circle (Es = 1) */}
      <circle
        cx={center}
        cy={center}
        r={unitRadius}
        fill="none"
        stroke="#94a3b8"
        strokeWidth="1"
        strokeDasharray="4 4"
        strokeOpacity="0.65"
      />

      {/* Primary I & Q Axes */}
      <line
        x1={PAD}
        y1={center}
        x2={SIZE - PAD}
        y2={center}
        stroke="#64748b"
        strokeWidth="1.2"
      />
      <line
        x1={center}
        y1={PAD}
        x2={center}
        y2={SIZE - PAD}
        stroke="#64748b"
        strokeWidth="1.2"
      />

      {/* Tick Labels */}
      {ticks.map((t) => (
        <g key={`tick-${t}`}>
          <text
            x={toSvgX(t)}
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
            y={toSvgY(t) + 3.5}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fill="#64748b"
            textAnchor="end"
          >
            {t > 0 ? `+${t}` : t}
          </text>
        </g>
      ))}

      {/* Axis Names */}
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

      {/* Subtle reference descriptor */}
      <text
        x={PAD + 6}
        y={PAD + 13}
        fontSize="9"
        fontFamily="IBM Plex Mono, monospace"
        fill="#94a3b8"
      >
        {scheme} · ±2.0 scale
      </text>
    </g>
  );
}

export function AwgnConstellationPair({
  scheme,
  samples,
  snrDb,
  showVectors,
  onToggleVectors,
  highlightedIndex,
  onHighlightIndex,
}: AwgnConstellationPairProps) {
  const spec = MODULATION_SPECS[scheme];
  const colorMap = STATE_COLORS[scheme];

  const stateCounts: Record<string, number> = {};
  for (const pt of spec.constellationPoints) {
    stateCounts[pt.bits] = 0;
  }
  for (const s of samples) {
    stateCounts[s.bits] = (stateCounts[s.bits] ?? 0) + 1;
  }

  const clippedCount = samples.filter(
    (s) => Math.abs(s.rxI) > LIMIT || Math.abs(s.rxQ) > LIMIT,
  ).length;

  const highlightedSample =
    highlightedIndex !== null
      ? samples.find((s) => s.index === highlightedIndex) ?? null
      : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Constellation 1: Transmitted Symbols (No Noise) */}
        <figure className="flex flex-col rounded-xl border border-line bg-surface p-6">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <figcaption className="font-display text-base font-semibold text-ink">
              Transmitted Symbols (No Noise)
            </figcaption>
            <span className="font-mono text-xs tabular-nums text-ink-subtle">
              Ideal · {samples.length} symbols
            </span>
          </div>

          <div className="flex flex-1 items-center justify-center rounded-lg bg-canvas p-3">
            <svg
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="h-auto w-full max-w-[320px]"
              role="img"
              aria-label={`Clean transmitted ${scheme} constellation diagram without noise`}
            >
              <CoordinateGrid scheme={scheme} />

              {spec.constellationPoints.map((pt) => {
                const cx = toSvgX(pt.i);
                const cy = toSvgY(pt.q);
                const color = colorMap[pt.bits] ?? '#1d4ed8';
                const count = stateCounts[pt.bits] ?? 0;
                const isSelected = highlightedSample?.bits === pt.bits;
                const isQam = scheme === '16-QAM';
                const isPsk8 = scheme === '8-PSK';

                let labelX = cx;
                let labelY = cy;
                let anchor: 'start' | 'middle' | 'end' = 'middle';

                if (scheme === 'BPSK') {
                  labelX = cx;
                  labelY = cy - 16;
                } else if (scheme === 'QPSK') {
                  labelX = pt.i > 0 ? cx + 12 : cx - 12;
                  labelY = pt.q > 0 ? cy - 12 : cy + 20;
                  anchor = pt.i > 0 ? 'start' : 'end';
                } else if (isPsk8) {
                  labelX = cx + pt.i * 18;
                  labelY = cy - pt.q * 18 + 3;
                  anchor =
                    Math.abs(pt.i) < 0.2 ? 'middle' : pt.i > 0 ? 'start' : 'end';
                  if (Math.abs(pt.q) < 0.2) {
                    labelY = cy - 11;
                  }
                } else {
                  labelX = cx;
                  labelY = cy - 9;
                }

                return (
                  <g
                    key={pt.bits}
                    opacity={
                      highlightedSample && !isSelected ? 0.3 : 1
                    }
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? (isQam ? 8 : 11) : isQam ? 5.5 : 7}
                      fill={color}
                      fillOpacity={isSelected ? 0.22 : 0.12}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? (isQam ? 5.5 : 7.5) : isQam ? 4.2 : 6}
                      fill="#ffffff"
                      stroke={color}
                      strokeWidth={isQam ? 2 : 2.5}
                    />
                    <circle cx={cx} cy={cy} r={isQam ? 1.8 : 2.5} fill={color} />
                    <text
                      x={labelX}
                      y={labelY}
                      fontSize={isQam ? '8.5' : isPsk8 ? '9.5' : '11'}
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="600"
                      fill="#0f172a"
                      textAnchor={anchor}
                    >
                      {pt.bits}
                      {!isQam && !isPsk8 && (
                        <>
                          {' '}
                          <tspan fill="#64748b" fontWeight="400">
                            (×{count})
                          </tspan>
                        </>
                      )}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <p className="mt-3 text-xs text-ink-subtle">
            {scheme === '16-QAM'
              ? 'All 16 Gray-coded symbols are scaled by 1/√10 so average energy Es = 1 before noise is added.'
              : 'All transmitted symbols lie exactly on the unit circle (Es = 1) before channel noise is introduced.'}
          </p>
        </figure>

        {/* Constellation 2: Received Symbols (With AWGN) */}
        <figure className="flex flex-col rounded-xl border border-line bg-surface p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <figcaption className="font-display text-base font-semibold text-ink">
              Received Symbols (With AWGN)
            </figcaption>
            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-muted select-none">
                <input
                  type="checkbox"
                  checked={showVectors}
                  onChange={(e) => onToggleVectors(e.target.checked)}
                  className="h-3.5 w-3.5 accent-accent"
                />
                Noise vectors
              </label>
              <span className="font-mono text-xs tabular-nums text-accent">
                {snrDb.toFixed(1)} dB
              </span>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center rounded-lg bg-canvas p-3">
            <svg
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="h-auto w-full max-w-[320px]"
              role="img"
              aria-label={`Noisy received ${scheme} constellation diagram at ${snrDb.toFixed(1)} dB SNR`}
              onMouseLeave={() => onHighlightIndex(null)}
            >
              <CoordinateGrid scheme={scheme} />

              {/* Ideal reference crosshairs */}
              {spec.constellationPoints.map((pt) => {
                const cx = toSvgX(pt.i);
                const cy = toSvgY(pt.q);
                return (
                  <g key={`ref-${pt.bits}`} opacity="0.65">
                    <line
                      x1={cx - 6}
                      y1={cy}
                      x2={cx + 6}
                      y2={cy}
                      stroke="#475569"
                      strokeWidth="1.2"
                    />
                    <line
                      x1={cx}
                      y1={cy - 6}
                      x2={cx}
                      y2={cy + 6}
                      stroke="#475569"
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}

              {/* Displacement lines s_i -> r_i */}
              {showVectors &&
                samples.map((s) => {
                  const isHighlighted = highlightedIndex === s.index;
                  const dimmed =
                    highlightedIndex !== null && !isHighlighted;
                  const color = colorMap[s.bits] ?? '#1d4ed8';

                  return (
                    <line
                      key={`vec-${s.index}`}
                      x1={toSvgX(s.txI)}
                      y1={toSvgY(s.txQ)}
                      x2={toSvgX(s.rxI)}
                      y2={toSvgY(s.rxQ)}
                      stroke={color}
                      strokeWidth={isHighlighted ? 1.8 : 0.85}
                      strokeOpacity={isHighlighted ? 0.9 : dimmed ? 0.1 : 0.28}
                    />
                  );
                })}

              {/* Noisy Received Symbol Scatter */}
              {samples.map((s) => {
                const rx = toSvgX(s.rxI);
                const ry = toSvgY(s.rxQ);
                const isClipped =
                  Math.abs(s.rxI) > LIMIT || Math.abs(s.rxQ) > LIMIT;
                const isHighlighted = highlightedIndex === s.index;
                const dimmed =
                  highlightedIndex !== null && !isHighlighted;
                const color = colorMap[s.bits] ?? '#1d4ed8';

                return (
                  <g
                    key={`rx-${s.index}`}
                    className="cursor-pointer"
                    opacity={dimmed ? 0.22 : 1}
                    onMouseEnter={() => onHighlightIndex(s.index)}
                    onClick={() =>
                      onHighlightIndex(isHighlighted ? null : s.index)
                    }
                  >
                    {isHighlighted && (
                      <circle
                        cx={rx}
                        cy={ry}
                        r="10"
                        fill={color}
                        fillOpacity="0.18"
                      />
                    )}
                    <circle
                      cx={rx}
                      cy={ry}
                      r={isHighlighted ? 5.5 : 4}
                      fill={isClipped ? '#ffffff' : color}
                      stroke={isClipped ? color : '#ffffff'}
                      strokeWidth={isClipped ? 2 : 1.2}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
            {scheme === '16-QAM' ? (
              <span className="text-ink-muted">
                16 states colored by I/Q symbol · hover any point or table row to isolate
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {spec.constellationPoints.map((pt) => (
                  <span key={`lg-${pt.bits}`} className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{backgroundColor: colorMap[pt.bits]}}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-ink-muted">{pt.bits}</span>
                  </span>
                ))}
              </div>
            )}
            {clippedCount > 0 && (
              <span className="font-mono tabular-nums text-amber-700">
                {clippedCount} clamped at ±2.0
              </span>
            )}
          </div>
        </figure>
      </div>
    </div>
  );
}
