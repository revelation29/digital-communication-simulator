import {
  Activity,
  ArrowRight,
  BarChart3,
  Menu,
  Radio,
  Waves,
  X,
} from 'lucide-react';
import {useState} from 'react';
import {
  MODULATION_SPECS,
  NAVIGATION_ITEMS,
} from '../../data/communicationConcepts';
import type {ModulationScheme, SectionId} from '../../types/simulator';

interface LandingPageProps {
  onStartSimulation: (section?: SectionId, scheme?: ModulationScheme) => void;
}

interface SchemeCardTheme {
  scheme: ModulationScheme;
  accentHex: string;
  glowHex: string;
  shortDesc: string;
  borderHover: string;
  iconBg: string;
  labelColor: string;
}

const SCHEME_CARDS: SchemeCardTheme[] = [
  {
    scheme: 'BPSK',
    accentHex: '#60a5fa',
    glowHex: 'rgba(59, 130, 246, 0.28)',
    shortDesc:
      'Two antipodal phases carry 1 bit per symbol for maximum noise immunity on low-SNR channels.',
    borderHover: 'hover:border-blue-400/50',
    iconBg: 'bg-blue-500/10',
    labelColor: 'text-blue-400',
  },
  {
    scheme: 'QPSK',
    accentHex: '#22d3ee',
    glowHex: 'rgba(6, 182, 212, 0.28)',
    shortDesc:
      'Four Gray-coded phases over I and Q axes double bandwidth efficiency at 2 bits per symbol.',
    borderHover: 'hover:border-cyan-400/50',
    iconBg: 'bg-cyan-500/10',
    labelColor: 'text-cyan-400',
  },
  {
    scheme: '8-PSK',
    accentHex: '#fbbf24',
    glowHex: 'rgba(245, 158, 11, 0.26)',
    shortDesc:
      'Eight equally spaced phases on the unit circle pack 3 bits per symbol with constant envelope.',
    borderHover: 'hover:border-amber-400/50',
    iconBg: 'bg-amber-500/10',
    labelColor: 'text-amber-400',
  },
  {
    scheme: '16-QAM',
    accentHex: '#c084fc',
    glowHex: 'rgba(168, 85, 247, 0.3)',
    shortDesc:
      'A normalized 4×4 Gray-coded I/Q grid achieves 4 bits per symbol for high spectral efficiency.',
    borderHover: 'hover:border-purple-400/50',
    iconBg: 'bg-purple-500/10',
    labelColor: 'text-purple-400',
  },
];

const FEATURE_CARDS: {
  title: string;
  description: string;
  section: SectionId;
  icon: typeof Radio;
  gradientClass: string;
  iconColor: string;
  borderHover: string;
}[] = [
  {
    title: 'Digital Modulation',
    description:
      'Generate binary sequences, flip individual bits, and inspect live I/Q constellations across BPSK, QPSK, 8-PSK, and 16-QAM.',
    section: 'modulation',
    icon: Radio,
    gradientClass: 'from-blue-500/20 to-indigo-500/5',
    iconColor: 'text-blue-400',
    borderHover: 'hover:border-blue-400/45',
  },
  {
    title: 'AWGN Channel Simulation',
    description:
      'Inject Box-Muller Gaussian noise across adjustable SNR levels and compare clean versus noisy received constellations.',
    section: 'channel',
    icon: Activity,
    gradientClass: 'from-cyan-500/20 to-teal-500/5',
    iconColor: 'text-cyan-400',
    borderHover: 'hover:border-cyan-400/45',
  },
  {
    title: 'BER and SER Analysis',
    description:
      'Recover bits with hard decision boundaries and plot measured error-rate performance across SNR sweeps from 0 to 18 dB.',
    section: 'performance',
    icon: BarChart3,
    gradientClass: 'from-purple-500/20 to-fuchsia-500/5',
    iconColor: 'text-purple-400',
    borderHover: 'hover:border-purple-400/45',
  },
  {
    title: 'Pulse Shaping and Bandwidth Analysis',
    description:
      'Tune the roll-off factor (α) and bit rate to visualize occupied bandwidth, excess bandwidth, and spectral efficiency.',
    section: 'pulse-shaping',
    icon: Waves,
    gradientClass: 'from-indigo-500/20 to-blue-500/5',
    iconColor: 'text-indigo-300',
    borderHover: 'hover:border-indigo-400/45',
  },
];

function MiniConstellation({
  scheme,
  color,
  glow,
}: {
  scheme: ModulationScheme;
  color: string;
  glow: string;
}) {
  const spec = MODULATION_SPECS[scheme];
  const size = 112;
  const center = size / 2;
  const radius = scheme === '16-QAM' ? 37 : 34;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-28 w-28"
      aria-hidden="true"
    >
      {/* Subtle cross axes */}
      <line
        x1={10}
        y1={center}
        x2={size - 10}
        y2={center}
        stroke="rgba(148, 163, 184, 0.22)"
        strokeWidth="1"
      />
      <line
        x1={center}
        y1={10}
        x2={center}
        y2={size - 10}
        stroke="rgba(148, 163, 184, 0.22)"
        strokeWidth="1"
      />

      {/* Reference ring (PSK) or grid (16-QAM) */}
      {scheme !== '16-QAM' ? (
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      ) : (
        [-3, -1, 1, 3].map((lvl) => {
          const pos = (lvl / Math.sqrt(10)) * radius;
          return (
            <g key={lvl} stroke="rgba(192, 132, 252, 0.16)" strokeWidth="0.9">
              <line
                x1={center + pos}
                y1={14}
                x2={center + pos}
                y2={size - 14}
              />
              <line
                x1={14}
                y1={center - pos}
                x2={size - 14}
                y2={center - pos}
              />
            </g>
          );
        })
      )}

      {/* Constellation points */}
      {spec.constellationPoints.map((pt) => {
        const cx = center + pt.i * radius;
        const cy = center - pt.q * radius;
        return (
          <g key={pt.bits}>
            <circle
              cx={cx}
              cy={cy}
              r={scheme === '16-QAM' ? 6.5 : 8.5}
              fill={glow}
            />
            <circle
              cx={cx}
              cy={cy}
              r={scheme === '16-QAM' ? 3 : 4}
              fill={color}
            />
          </g>
        );
      })}
    </svg>
  );
}

function HeroSignalVisual() {
  const qamPoints = MODULATION_SPECS['16-QAM'].constellationPoints;
  const cx = 190;
  const cy = 148;
  const r = 82;

  return (
    <div className="relative mx-auto w-full max-w-[440px] rounded-2xl border border-white/10 bg-[#0d1630]/80 p-5 shadow-2xl shadow-blue-950/50 backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-white/10 pb-3 text-xs">
        <span className="font-mono text-slate-300">I-Q Signal Plane</span>
        <span className="font-mono text-cyan-400">Es = 1 · Gray-coded</span>
      </div>

      <svg
        viewBox="0 0 380 280"
        className="mt-2 h-auto w-full"
        role="img"
        aria-label="Stylized digital modulation constellation and modulated signal wave illustration"
      >
        <defs>
          <linearGradient id="heroWave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="50%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
          <radialGradient id="heroGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
            <stop offset="60%" stopColor="#6366f1" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#060b1a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft central glow */}
        <circle cx={cx} cy={cy} r="118" fill="url(#heroGlow)" />

        {/* Concentric rings */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(148,163,184,0.18)"
          strokeDasharray="4 4"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.56}
          fill="none"
          stroke="rgba(148,163,184,0.14)"
        />

        {/* I / Q Axes */}
        <line
          x1="34"
          y1={cy}
          x2="346"
          y2={cy}
          stroke="rgba(148,163,184,0.32)"
          strokeWidth="1.2"
        />
        <line
          x1={cx}
          y1="24"
          x2={cx}
          y2="256"
          stroke="rgba(148,163,184,0.32)"
          strokeWidth="1.2"
        />

        <text
          x="355"
          y={cy + 4}
          fill="#94a3b8"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
        >
          I
        </text>
        <text
          x={cx}
          y="16"
          fill="#94a3b8"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
          textAnchor="middle"
        >
          Q
        </text>

        {/* Stylized Raised-Cosine carrier wave running across plane */}
        <path
          d="M 28 148 Q 52 148 72 134 T 114 148 T 152 96 T 190 148 T 228 200 T 266 148 T 308 162 T 352 148"
          fill="none"
          stroke="url(#heroWave)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeOpacity="0.88"
        />

        {/* Subtle outer 8-PSK ring dots */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x = cx + Math.cos(rad) * r;
          const y = cy - Math.sin(rad) * r;
          return (
            <circle
              key={`ring-${deg}`}
              cx={x}
              cy={y}
              r="3"
              fill="#22d3ee"
              fillOpacity="0.65"
            />
          );
        })}

        {/* 16-QAM constellation grid nodes */}
        {qamPoints.map((pt, idx) => {
          const x = cx + pt.i * r * 0.86;
          const y = cy - pt.q * r * 0.86;
          const nodeColor =
            idx % 3 === 0 ? '#60a5fa' : idx % 3 === 1 ? '#22d3ee' : '#c084fc';
          return (
            <g key={`hero-pt-${pt.bits}`}>
              <circle cx={x} cy={y} r="7.5" fill={nodeColor} fillOpacity="0.16" />
              <circle cx={x} cy={y} r="3.4" fill={nodeColor} />
            </g>
          );
        })}
      </svg>

      <div className="mt-2 grid grid-cols-3 gap-3 border-t border-white/10 pt-3 text-center font-mono text-[11px]">
        <div>
          <span className="block text-slate-400">Schemes</span>
          <span className="font-semibold text-white">4 Active</span>
        </div>
        <div className="border-x border-white/10">
          <span className="block text-slate-400">Channel</span>
          <span className="font-semibold text-cyan-300">AWGN</span>
        </div>
        <div>
          <span className="block text-slate-400">SNR Sweep</span>
          <span className="font-semibold text-purple-300">0–18 dB</span>
        </div>
      </div>
    </div>
  );
}

export function LandingPage({onStartSimulation}: LandingPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#060b1a] text-slate-100">
      {/* Ambient gradient glows & subtle engineering grid */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -left-32 -top-24 h-[480px] w-[480px] rounded-full bg-blue-600/25 blur-[120px]" />
        <div className="absolute right-[-120px] top-16 h-[520px] w-[520px] rounded-full bg-purple-600/22 blur-[130px]" />
        <div className="absolute bottom-[-140px] left-1/3 h-[420px] w-[420px] rounded-full bg-cyan-500/18 blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage:
              'radial-gradient(ellipse 75% 65% at 50% 30%, #000 35%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 75% 65% at 50% 30%, #000 35%, transparent 100%)',
          }}
        />
      </div>

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060b1a]/75 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <button
            type="button"
            onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 via-cyan-400 to-purple-500 shadow-lg shadow-blue-500/25">
              <Radio className="h-4 w-4 text-white" />
            </span>
            <span className="font-display text-sm font-semibold tracking-tight text-white sm:text-[15px]">
              Digital Communication Simulator
            </span>
          </button>

          {/* Desktop links matching existing navigation structure */}
          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="Simulator modules"
          >
            {NAVIGATION_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onStartSimulation(item.id)}
                className="rounded-lg px-3 py-1.5 text-sm text-slate-300 transition-colors hover:bg-white/8 hover:text-white whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStartSimulation('modulation')}
              className="hidden rounded-lg bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 sm:inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Start Simulation
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((open) => !open)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {mobileNavOpen && (
          <nav
            className="border-t border-white/10 bg-[#080f24]/95 px-5 py-3 lg:hidden"
            aria-label="Mobile simulator navigation"
          >
            <div className="flex flex-col gap-1">
              {NAVIGATION_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onStartSimulation(item.id);
                  }}
                  className="rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.75rem]">
                Digital Communication{' '}
                <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-purple-400 bg-clip-text text-transparent">
                  Simulator
                </span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Explore digital modulation, simulate noisy communication
                channels, and analyze communication system performance.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onStartSimulation('modulation')}
                  className="group inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-blue-500 via-cyan-500 to-purple-600 px-7 py-3.5 text-sm font-semibold text-white shadow-xl shadow-blue-600/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-cyan-500/30 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                >
                  Start Simulation
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onStartSimulation('pulse-shaping')}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-medium text-slate-200 backdrop-blur-sm transition-all duration-200 hover:border-cyan-400/40 hover:bg-white/10 hover:text-white"
                >
                  Pulse Shaping &amp; Bandwidth
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HeroSignalVisual />
            </div>
          </div>
        </section>

        {/* Modulation Cards Section */}
        <section
          aria-labelledby="modulation-heading"
          className="mx-auto max-w-7xl px-5 py-12 sm:px-8"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="modulation-heading"
                className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl"
              >
                Supported Modulation Schemes
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
                Select any scheme to open the interactive modulator and live
                constellation analyzer.
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SCHEME_CARDS.map((card) => {
              const spec = MODULATION_SPECS[card.scheme];
              return (
                <button
                  key={card.scheme}
                  type="button"
                  onClick={() => onStartSimulation('modulation', card.scheme)}
                  className={`group flex flex-col rounded-2xl border border-white/10 bg-[#0c152e]/80 p-6 text-left shadow-lg shadow-slate-950/50 backdrop-blur-md transition-all duration-200 hover:-translate-y-1 hover:bg-[#101c3d]/90 ${card.borderHover}`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-bold text-white">
                        {card.scheme}
                      </h3>
                      <p className={`mt-0.5 font-mono text-xs ${card.labelColor}`}>
                        {spec.bitsPerSymbol}{' '}
                        {spec.bitsPerSymbol === 1 ? 'bit' : 'bits'} / symbol
                      </p>
                    </div>
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.iconBg}`}
                    >
                      <ArrowRight
                        className={`h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 ${card.labelColor}`}
                      />
                    </span>
                  </div>

                  <div className="my-5 flex w-full items-center justify-center rounded-xl border border-white/5 bg-[#070d1f]/80 py-3">
                    <MiniConstellation
                      scheme={card.scheme}
                      color={card.accentHex}
                      glow={card.glowHex}
                    />
                  </div>

                  <p className="text-sm leading-relaxed text-slate-300">
                    {card.shortDesc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Feature Highlights Section */}
        <section
          aria-labelledby="features-heading"
          className="mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8"
        >
          <div className="mb-8">
            <h2
              id="features-heading"
              className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl"
            >
              Simulation Capabilities
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
              Built as an end-to-end engineering workbench from baseband bit
              generation to measured error analysis.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURE_CARDS.map((feature) => {
              const Icon = feature.icon;
              return (
                <button
                  key={feature.title}
                  type="button"
                  onClick={() => onStartSimulation(feature.section)}
                  className={`group flex flex-col rounded-2xl border border-white/10 bg-[#0c152e]/75 p-6 text-left shadow-lg shadow-slate-950/40 backdrop-blur-md transition-all duration-200 hover:-translate-y-1 hover:bg-[#101c3d]/90 ${feature.borderHover}`}
                >
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${feature.gradientClass} border border-white/10`}
                  >
                    <Icon className={`h-5 w-5 ${feature.iconColor}`} />
                  </div>

                  <h3 className="mt-5 font-display text-base font-semibold text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">
                    {feature.description}
                  </p>

                  <span
                    className={`mt-5 inline-flex items-center gap-1.5 text-xs font-medium ${feature.iconColor}`}
                  >
                    Open module
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#060b1a]/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-slate-400 sm:px-8">
          <span className="font-medium text-slate-300">
            Digital Communication Simulator
          </span>
          <span>BPSK · QPSK · 8-PSK · 16-QAM · AWGN · BER Analysis</span>
        </div>
      </footer>
    </div>
  );
}
