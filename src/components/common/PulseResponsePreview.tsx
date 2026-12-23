import {useMemo} from 'react';

interface PulseResponsePreviewProps {
  rollOff: number;
}

function raisedCosineMagnitude(fNorm: number, alpha: number): number {
  const af = Math.abs(fNorm);
  if (af <= (1 - alpha) / 2) {
    return 1;
  }
  if (alpha > 0 && af <= (1 + alpha) / 2) {
    return 0.5 * (1 + Math.cos((Math.PI / alpha) * (af - (1 - alpha) / 2)));
  }
  return 0;
}

function raisedCosineImpulse(tNorm: number, alpha: number): number {
  if (Math.abs(tNorm) < 1e-6) {
    return 1;
  }
  const denom = 1 - Math.pow(2 * alpha * tNorm, 2);
  if (alpha > 0 && Math.abs(denom) < 1e-5) {
    const arg = 1 / (2 * alpha);
    const sincArg = Math.sin(Math.PI * arg) / (Math.PI * arg);
    return (Math.PI / 4) * sincArg;
  }
  const sinc = Math.sin(Math.PI * tNorm) / (Math.PI * tNorm);
  return (sinc * Math.cos(Math.PI * alpha * tNorm)) / denom;
}

export function PulseResponsePreview({rollOff}: PulseResponsePreviewProps) {
  const freqData = useMemo(() => {
    const width = 460;
    const height = 210;
    const pad = {left: 42, right: 18, top: 20, bottom: 34};
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const fMin = -1.2;
    const fMax = 1.2;
    const steps = 220;

    const toX = (f: number) => pad.left + ((f - fMin) / (fMax - fMin)) * plotW;
    const toY = (v: number) => pad.top + (1 - v) * plotH;

    let linePath = '';
    for (let i = 0; i <= steps; i++) {
      const f = fMin + (i / steps) * (fMax - fMin);
      const y = raisedCosineMagnitude(f, rollOff);
      linePath += `${i === 0 ? 'M' : 'L'} ${toX(f).toFixed(2)} ${toY(y).toFixed(2)} `;
    }

    const baseLine = toY(0);
    const areaPath = `${linePath} L ${toX(fMax).toFixed(2)} ${baseLine.toFixed(2)} L ${toX(fMin).toFixed(2)} ${baseLine.toFixed(2)} Z`;

    return {width, height, pad, plotW, plotH, toX, toY, linePath, areaPath};
  }, [rollOff]);

  const timeData = useMemo(() => {
    const width = 460;
    const height = 210;
    const pad = {left: 42, right: 18, top: 20, bottom: 34};
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const tMin = -4;
    const tMax = 4;
    const yMin = -0.35;
    const yMax = 1.1;
    const steps = 240;

    const toX = (t: number) => pad.left + ((t - tMin) / (tMax - tMin)) * plotW;
    const toY = (v: number) =>
      pad.top + ((yMax - v) / (yMax - yMin)) * plotH;

    let linePath = '';
    for (let i = 0; i <= steps; i++) {
      const t = tMin + (i / steps) * (tMax - tMin);
      const y = raisedCosineImpulse(t, rollOff);
      linePath += `${i === 0 ? 'M' : 'L'} ${toX(t).toFixed(2)} ${toY(y).toFixed(2)} `;
    }

    const sampleInstants = [-3, -2, -1, 0, 1, 2, 3].map((n) => ({
      n,
      x: toX(n),
      y: toY(n === 0 ? 1 : 0),
    }));

    return {width, height, pad, toX, toY, linePath, sampleInstants};
  }, [rollOff]);

  const fEdge = (1 + rollOff) / 2;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Frequency-domain preview */}
      <figure className="rounded-xl border border-line bg-surface p-5">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <figcaption className="font-display text-sm font-semibold text-ink">
            Frequency Response |H(f)|
          </figcaption>
          <span className="font-mono text-xs tabular-nums text-ink-subtle">
            Edge ±{fEdge.toFixed(2)} Rs
          </span>
        </div>

        <svg
          viewBox={`0 0 ${freqData.width} ${freqData.height}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Raised cosine frequency response for roll-off factor ${rollOff.toFixed(2)}`}
        >
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <line
                x1={freqData.pad.left}
                y1={freqData.toY(v)}
                x2={freqData.width - freqData.pad.right}
                y2={freqData.toY(v)}
                stroke="#e2e6ec"
                strokeWidth="1"
              />
              <text
                x={freqData.pad.left - 8}
                y={freqData.toY(v) + 4}
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#64748b"
                textAnchor="end"
              >
                {v.toFixed(1)}
              </text>
            </g>
          ))}

          {/* Nyquist reference markers at ±0.5 Rs */}
          {[-0.5, 0.5].map((f) => (
            <line
              key={f}
              x1={freqData.toX(f)}
              y1={freqData.pad.top}
              x2={freqData.toX(f)}
              y2={freqData.toY(0)}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}

          {/* Active band edges at ±(1 + alpha)/2 */}
          {[-fEdge, fEdge].map((f) => (
            <line
              key={`edge-${f}`}
              x1={freqData.toX(f)}
              y1={freqData.pad.top}
              x2={freqData.toX(f)}
              y2={freqData.toY(0)}
              stroke="#1d4ed8"
              strokeWidth="1"
              strokeOpacity="0.4"
              strokeDasharray="2 2"
            />
          ))}

          {/* Shaded area & curve */}
          <path d={freqData.areaPath} fill="#1d4ed8" fillOpacity="0.09" />
          <path
            d={freqData.linePath}
            fill="none"
            stroke="#1d4ed8"
            strokeWidth="2.25"
            strokeLinejoin="round"
          />

          {/* X-axis ticks */}
          {[-1, -0.5, 0, 0.5, 1].map((f) => (
            <text
              key={`tx-${f}`}
              x={freqData.toX(f)}
              y={freqData.height - 12}
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
              fill="#64748b"
              textAnchor="middle"
            >
              {f === 0 ? '0' : `${f > 0 ? '+' : ''}${f.toFixed(1)}`}
            </text>
          ))}
          <text
            x={freqData.width - freqData.pad.right}
            y={freqData.height - 12}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fill="#475569"
            textAnchor="end"
          >
            f / Rs
          </text>
        </svg>

        <p className="mt-2 text-xs text-ink-subtle">
          Dashed gray lines indicate ideal Nyquist edges (±0.5 Rs). Increasing α
          widens the transition band to smooth spectral roll-off.
        </p>
      </figure>

      {/* Time-domain impulse response preview */}
      <figure className="rounded-xl border border-line bg-surface p-5">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <figcaption className="font-display text-sm font-semibold text-ink">
            Impulse Response h(t)
          </figcaption>
          <span className="font-mono text-xs tabular-nums text-ink-subtle">
            Zero-ISI at nTs
          </span>
        </div>

        <svg
          viewBox={`0 0 ${timeData.width} ${timeData.height}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Raised cosine impulse response for roll-off factor ${rollOff.toFixed(2)}`}
        >
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <line
                x1={timeData.pad.left}
                y1={timeData.toY(v)}
                x2={timeData.width - timeData.pad.right}
                y2={timeData.toY(v)}
                stroke={v === 0 ? '#94a3b8' : '#e2e6ec'}
                strokeWidth="1"
              />
              <text
                x={timeData.pad.left - 8}
                y={timeData.toY(v) + 4}
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#64748b"
                textAnchor="end"
              >
                {v.toFixed(1)}
              </text>
            </g>
          ))}

          {/* Impulse curve */}
          <path
            d={timeData.linePath}
            fill="none"
            stroke="#0f766e"
            strokeWidth="2.25"
            strokeLinejoin="round"
          />

          {/* Zero-ISI symbol sampling markers */}
          {timeData.sampleInstants.map((pt) => (
            <circle
              key={pt.n}
              cx={pt.x}
              cy={pt.y}
              r={pt.n === 0 ? 4.5 : 3}
              fill="#ffffff"
              stroke="#0f766e"
              strokeWidth="2"
            />
          ))}

          {/* X-axis ticks */}
          {[-4, -2, 0, 2, 4].map((t) => (
            <text
              key={`tt-${t}`}
              x={timeData.toX(t)}
              y={timeData.height - 12}
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
              fill="#64748b"
              textAnchor="middle"
            >
              {t === 0 ? '0' : `${t > 0 ? '+' : ''}${t}`}
            </text>
          ))}
          <text
            x={timeData.width - timeData.pad.right}
            y={timeData.height - 12}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fill="#475569"
            textAnchor="end"
          >
            t / Ts
          </text>
        </svg>

        <p className="mt-2 text-xs text-ink-subtle">
          Higher α accelerates side-lobe decay in time, reducing sensitivity to
          symbol timing jitter at the cost of extra bandwidth.
        </p>
      </figure>
    </div>
  );
}
