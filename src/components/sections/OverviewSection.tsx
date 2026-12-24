import {ArrowRight} from 'lucide-react';
import {MODULATION_SPECS} from '../../data/communicationConcepts';
import type {ModulationScheme, SectionId} from '../../types/simulator';
import {SystemBlockDiagram} from '../common/SystemBlockDiagram';

interface OverviewSectionProps {
  modulation: ModulationScheme;
  rollOff: number;
  snrDb: number;
  onNavigate: (section: SectionId) => void;
}

export function OverviewSection({
  modulation,
  rollOff,
  snrDb,
  onNavigate,
}: OverviewSectionProps) {
  const activeSpec = MODULATION_SPECS[modulation];
  const passbandFactor = (1 + rollOff) / activeSpec.bitsPerSymbol;

  return (
    <div className="space-y-8">
      {/* Project Title & Objective Hero */}
      <section className="rounded-xl border border-line bg-surface p-6 sm:p-8">
        <p className="text-xs font-medium text-ink-subtle">
          University Engineering Project · Stage 1 Interface &amp; Architecture
        </p>
        <h1 className="mt-2 max-w-3xl font-display text-3xl font-semibold tracking-tight text-ink sm:text-[2.25rem] sm:leading-[1.15]">
          Digital Communication Simulator – Group 6
        </h1>
        <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-ink-muted">
          This engineering dashboard investigates how the pulse-shaping{' '}
          <strong className="font-semibold text-ink">
            roll-off factor (α)
          </strong>{' '}
          governs occupied bandwidth, excess bandwidth, and error performance in{' '}
          <strong className="font-semibold text-ink">
            BPSK, QPSK, 8-PSK, and 16-QAM
          </strong>{' '}
          digital communication systems.
        </p>

        {/* Project Objective */}
        <div className="mt-6 border-t border-line pt-6">
          <h2 className="font-display text-sm font-semibold text-ink">
            Project Objective
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-muted">
            To design, simulate, and compare baseband-to-passband performance
            across roll-off values from <span className="font-mono text-ink">α = 0</span>{' '}
            to <span className="font-mono text-ink">α = 1</span>, quantifying
            the trade-off between spectral efficiency, inter-symbol interference
            (ISI) tolerance, and error performance under additive white Gaussian
            noise.
          </p>
        </div>

        {/* Active Stage 1 Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('modulation')}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
          >
            Configure Modulation
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pulse-shaping')}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas whitespace-nowrap shrink-0"
          >
            Adjust Roll-Off Factor
          </button>
        </div>
      </section>

      {/* Current Parameters Strip */}
      <section aria-label="Current configuration summary">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Selected Modulation
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {modulation}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {activeSpec.bitsPerSymbol}{' '}
              {activeSpec.bitsPerSymbol === 1 ? 'bit' : 'bits'} per symbol ·{' '}
              {activeSpec.symbolRateFactor}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Roll-Off Factor (α)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent">
              {rollOff.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Excess bandwidth: {(rollOff * 100).toFixed(0)}% above Nyquist
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-ink-subtle">
              Passband Bandwidth (Theory)
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {passbandFactor.toFixed(2)} <span className="text-base font-normal text-ink-subtle">Rb</span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Formula: B = Rs(1 + α)
            </p>
          </div>
        </div>
      </section>

      {/* Core Concept Explanations */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* BPSK & QPSK Explanation */}
        <article className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-ink">
            BPSK and QPSK Modulation
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
            Phase-shift keying encodes digital information by varying the phase
            of a constant-envelope carrier wave. Both schemes are foundational
            benchmarks in satellite, cellular, and wireless backhaul links.
          </p>

          <div className="mt-5 divide-y divide-line border-t border-line">
            <div className="py-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-ink">
                  BPSK — Binary Phase-Shift Keying
                </h3>
                <span className="font-mono text-xs tabular-nums text-ink-subtle">
                  1 bit / symbol
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Represents binary <span className="font-mono text-ink">0</span>{' '}
                and <span className="font-mono text-ink">1</span> using two
                opposite carrier phases (0° for +1 and 180° for −1). Because the two symbol
                states are maximally separated, BPSK offers strong noise
                resilience at the expense of higher bandwidth consumption.
              </p>
            </div>

            <div className="py-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-ink">
                  QPSK — Quadrature Phase-Shift Keying
                </h3>
                <span className="font-mono text-xs tabular-nums text-ink-subtle">
                  2 bits / symbol
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Transmits two bits simultaneously over orthogonal in-phase (I)
                and quadrature (Q) axes using four equally spaced phases. At the
                same bit rate, QPSK halves the symbol rate and required channel
                bandwidth compared to BPSK.
              </p>
            </div>

            <div className="pt-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-ink">
                  8-PSK &amp; 16-QAM — Higher-Order Modulation
                </h3>
                <span className="font-mono text-xs tabular-nums text-ink-subtle">
                  3 &amp; 4 bits / symbol
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Higher-order Gray-coded constellations pack 3 bits (8-PSK unit
                circle) or 4 bits (16-QAM 4×4 grid scaled by 1/√10) into each
                normalized symbol, cutting occupied bandwidth further at the
                cost of higher required SNR.
              </p>
            </div>
          </div>
        </article>

        {/* Pulse-Shaping Roll-Off Factor Explanation */}
        <article className="flex flex-col rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-ink">
            Pulse-Shaping Roll-Off Factor (α)
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
            Transmitting raw rectangular digital pulses requires impractically
            large bandwidth and causes interference between adjacent channels.
            Pulse-shaping filters—typically Raised-Cosine (RC) or Root
            Raised-Cosine (RRC)—band-limit each symbol pulse without introducing
            inter-symbol interference at ideal sampling points.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            The roll-off factor <span className="font-mono text-ink">α ∈ [0, 1]</span>{' '}
            controls how gradually the filter transitions from its flat passband
            to zero:
          </p>

          <dl className="mt-5 divide-y divide-line border-t border-line text-sm">
            <div className="flex items-start justify-between gap-4 py-3">
              <dt className="font-mono font-medium text-ink">α = 0</dt>
              <dd className="text-right text-ink-muted">
                Ideal brick-wall spectrum with minimum Nyquist bandwidth, but
                slowly decaying sinc tails sensitive to timing error.
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 py-3">
              <dt className="font-mono font-medium text-ink">0 &lt; α &lt; 1</dt>
              <dd className="text-right text-ink-muted">
                Practical compromise balancing excess bandwidth expansion with
                faster side-lobe attenuation (e.g., 0.22–0.35 in standards).
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 pt-3">
              <dt className="font-mono font-medium text-ink">α = 1</dt>
              <dd className="text-right text-ink-muted">
                Doubles occupied bandwidth relative to the Nyquist minimum,
                yielding rapidly decaying, jitter-tolerant pulses.
              </dd>
            </div>
          </dl>
        </article>
      </section>

      {/* Clickable System Pipeline */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Transceiver Architecture Roadmap
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Select any block to inspect current configuration options or view
              the specification for upcoming development stages.
            </p>
          </div>
        </div>

        <SystemBlockDiagram
          modulation={modulation}
          rollOff={rollOff}
          snrDb={snrDb}
          onNavigate={onNavigate}
        />
      </section>
    </div>
  );
}
