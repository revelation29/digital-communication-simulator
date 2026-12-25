import {MODULATION_SCHEMES} from '../data/communicationConcepts';
import type {ModulationScheme} from '../types/simulator';
import {solveRequiredEbN0Db} from './fairComparison';
import {
  calculateBandwidth,
  calculateSpectralEfficiency,
  calculateSymbolRate,
  getBitsPerSymbol,
  normalizeRollOff,
} from './pulseShaping';
import {
  calculateTheoreticalBer,
  calculateTheoreticalSer,
  ebN0DbToEsN0Db,
  formatTheoryRate,
} from './theoretical';

export type RecommendationScenarioId =
  | 'low-snr-rural'
  | 'congested-campus-wifi'
  | 'high-throughput-short-range';

export interface ScenarioInputs {
  ebN0Db: number;
  targetBer: number;
  availableBandwidthKhz: number;
  rollOff: number;
  requiredBitRateKbps: number;
}

export interface ScenarioDefinition {
  id: RecommendationScenarioId;
  title: string;
  shortTitle: string;
  description: string;
  priorityLabel: string;
  assumptions: string[];
  caveat?: string;
  defaults: ScenarioInputs;
}

export const RECOMMENDATION_SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'low-snr-rural',
    title: 'Low-SNR Rural Communication',
    shortTitle: 'Low-SNR Rural',
    description:
      'A communication link operating under weak signal conditions, where reliability is the main priority.',
    priorityLabel: 'Priority: Reliability & link margin',
    assumptions: [
      'Weak received signal (low Eb/N₀) caused by long link distance, foliage, or limited transmit power.',
      'AWGN baseband model with coherent Gray-coded detection and ideal timing/carrier synchronization.',
      'Reliability (meeting the target BER with strong margin) outweighs maximizing spectral efficiency.',
      'Multipath fading, shadowing, and forward error correction (FEC) coding gains are excluded.',
    ],
    defaults: {
      ebN0Db: 7.0,
      targetBer: 1e-3,
      availableBandwidthKhz: 25,
      rollOff: 0.3,
      requiredBitRateKbps: 10,
    },
  },
  {
    id: 'congested-campus-wifi',
    title: 'Congested Campus Wi-Fi',
    shortTitle: 'Congested Campus Wi-Fi',
    description:
      'A communication environment where available bandwidth is limited and spectral efficiency is important.',
    priorityLabel: 'Priority: Spectral efficiency with reliability',
    assumptions: [
      'Narrow, heavily shared RF channel allocation where packing more bits/s/Hz helps support target throughput.',
      'Modeled as a single-link AWGN channel with raised-cosine pulse shaping (no OFDM guard bands or MAC overhead).',
      '16-QAM is preferred when it meets the target BER; QPSK is favored when 16-QAM cannot meet reliability.',
      'Real Wi-Fi links also adapt modulation dynamically via link adaptation (MCS) as channel quality fluctuates.',
    ],
    caveat:
      'Campus Wi-Fi congestion is often caused by co-channel interference, CSMA/CA channel contention, hidden nodes, and heavy network load—not just limited bandwidth. Choosing a higher-order modulation scheme alone cannot solve congestion.',
    defaults: {
      ebN0Db: 11.5,
      targetBer: 1e-3,
      availableBandwidthKhz: 20,
      rollOff: 0.2,
      requiredBitRateKbps: 50,
    },
  },
  {
    id: 'high-throughput-short-range',
    title: 'High-Throughput Short-Range Communication',
    shortTitle: 'High-Throughput Short-Range',
    description:
      'A short-distance communication link where high data throughput is the main priority and signal quality is relatively good.',
    priorityLabel: 'Priority: Maximum data throughput',
    assumptions: [
      'Short propagation path yields favorable SNR (high Eb/N₀) with low path loss.',
      'Higher bits per symbol directly boosts achievable bit rate inside a fixed channel bandwidth.',
      '16-QAM requires a more linear power amplifier and accurate gain control than constant-envelope PSK schemes.',
      'Un-coded theoretical AWGN BER curves are used; practical systems typically add FEC for extra margin.',
    ],
    defaults: {
      ebN0Db: 14.0,
      targetBer: 1e-4,
      availableBandwidthKhz: 100,
      rollOff: 0.2,
      requiredBitRateKbps: 300,
    },
  },
];

export interface EvaluatedModulation {
  scheme: ModulationScheme;
  bitsPerSymbol: number;
  ebN0Db: number;
  esN0Db: number;
  ber: number;
  berExact: boolean;
  ser: number;
  serExact: boolean;
  requiredEbN0Db: number | null;
  ebN0MarginDb: number | null;
  energyStatus: 'ok' | 'invalid-target' | 'out-of-range';
  meetsTargetBer: boolean;
  symbolRateBaud: number;
  requiredBandwidthKhz: number;
  availableBandwidthKhz: number;
  fitsBandwidth: boolean | null;
  spectralEfficiency: number;
  maxBitRateKbps: number;
  isRecommended: boolean;
  alternativeReason: string;
}

export interface RecommendationResult {
  scenario: ScenarioDefinition;
  inputs: ScenarioInputs;
  recommended: EvaluatedModulation;
  alternatives: EvaluatedModulation[];
  allEvaluations: EvaluatedModulation[];
  headline: string;
  explanation: string;
  tradeOffNote: string;
  anyMeetsBer: boolean;
  anyMeetsBoth: boolean;
  hasValidTargetBer: boolean;
}

function getScenarioDef(id: RecommendationScenarioId): ScenarioDefinition {
  return (
    RECOMMENDATION_SCENARIOS.find((s) => s.id === id) ??
    RECOMMENDATION_SCENARIOS[0]
  );
}

/**
 * Evaluates BPSK, QPSK, 8-PSK, and 16-QAM mathematically and selects the
 * best modulation dynamically based on the selected scenario and user inputs.
 */
export function computeModulationRecommendation(
  scenarioId: RecommendationScenarioId,
  rawInputs: ScenarioInputs,
): RecommendationResult {
  const scenario = getScenarioDef(scenarioId);

  const safeEbN0 = Number.isFinite(rawInputs.ebN0Db)
    ? Math.min(30, Math.max(-5, rawInputs.ebN0Db))
    : scenario.defaults.ebN0Db;
  const safeAlpha = normalizeRollOff(rawInputs.rollOff);
  const safeBwKhz =
    Number.isFinite(rawInputs.availableBandwidthKhz) &&
    rawInputs.availableBandwidthKhz > 0
      ? rawInputs.availableBandwidthKhz
      : 0;
  const safeRbKbps =
    Number.isFinite(rawInputs.requiredBitRateKbps) &&
    rawInputs.requiredBitRateKbps > 0
      ? rawInputs.requiredBitRateKbps
      : 0;
  const hasValidTargetBer =
    Number.isFinite(rawInputs.targetBer) &&
    rawInputs.targetBer > 0 &&
    rawInputs.targetBer < 0.5;
  const safeTargetBer = hasValidTargetBer ? rawInputs.targetBer : 1e-3;

  const inputs: ScenarioInputs = {
    ebN0Db: safeEbN0,
    targetBer: safeTargetBer,
    availableBandwidthKhz: safeBwKhz,
    rollOff: safeAlpha,
    requiredBitRateKbps: safeRbKbps,
  };

  const baseEvals: EvaluatedModulation[] = MODULATION_SCHEMES.map((scheme) => {
    const bitsPerSymbol = getBitsPerSymbol(scheme);
    const berRes = calculateTheoreticalBer(safeEbN0, scheme);
    const serRes = calculateTheoreticalSer(safeEbN0, scheme);
    const esN0Db = ebN0DbToEsN0Db(safeEbN0, scheme);
    const reqSolve = solveRequiredEbN0Db(scheme, safeTargetBer);
    const requiredEbN0Db =
      reqSolve.status === 'ok' ? reqSolve.ebN0Db : null;
    const ebN0MarginDb =
      requiredEbN0Db !== null ? safeEbN0 - requiredEbN0Db : null;

    const meetsTargetBer =
      hasValidTargetBer && berRes.value <= safeTargetBer + 1e-15;
    const symbolRateBaud = calculateSymbolRate(safeRbKbps * 1000, scheme);
    const requiredBandwidthKhz =
      calculateBandwidth(symbolRateBaud, safeAlpha) / 1000;
    const fitsBandwidth =
      safeBwKhz > 0 && safeRbKbps > 0
        ? requiredBandwidthKhz <= safeBwKhz + 1e-9
        : null;
    const spectralEfficiency = calculateSpectralEfficiency(scheme, safeAlpha);
    const maxBitRateKbps = (safeBwKhz / (1 + safeAlpha)) * bitsPerSymbol;

    return {
      scheme,
      bitsPerSymbol,
      ebN0Db: safeEbN0,
      esN0Db,
      ber: berRes.value,
      berExact: berRes.isExact,
      ser: serRes.value,
      serExact: serRes.isExact,
      requiredEbN0Db,
      ebN0MarginDb,
      energyStatus: hasValidTargetBer ? reqSolve.status : 'invalid-target',
      meetsTargetBer,
      symbolRateBaud,
      requiredBandwidthKhz,
      availableBandwidthKhz: safeBwKhz,
      fitsBandwidth,
      spectralEfficiency,
      maxBitRateKbps,
      isRecommended: false,
      alternativeReason: '',
    };
  });

  const byScheme = (s: ModulationScheme) =>
    baseEvals.find((e) => e.scheme === s)!;

  const anyMeetsBer = baseEvals.some((e) => e.meetsTargetBer);
  const anyMeetsBoth = baseEvals.some(
    (e) => e.meetsTargetBer && e.fitsBandwidth === true,
  );

  // Dynamic scenario selection logic
  let chosen: ModulationScheme = 'BPSK';
  let headline = '';
  let explanation = '';
  let tradeOffNote = '';

  const bpsk = byScheme('BPSK');
  const qpsk = byScheme('QPSK');
  const psk8 = byScheme('8-PSK');
  const qam16 = byScheme('16-QAM');

  if (scenarioId === 'low-snr-rural') {
    if (bpsk.meetsTargetBer && bpsk.fitsBandwidth !== false) {
      chosen = 'BPSK';
      headline = 'BPSK recommended for maximum link robustness';
      explanation = `At Eb/N₀ = ${safeEbN0.toFixed(1)} dB, BPSK meets your target BER (${safeTargetBer.toExponential(1)}) with a theoretical BER of ${formatTheoryRate(bpsk.ber)} and the lowest symbol error rate (${formatTheoryRate(bpsk.ser)}). Its antipodal 180° phase separation maximizes noise immunity in weak-signal rural links.`;
      tradeOffNote = `BPSK delivers only ${bpsk.spectralEfficiency.toFixed(2)} bit/s/Hz (1 bit/symbol), requiring ${bpsk.requiredBandwidthKhz.toFixed(2)} kHz for ${safeRbKbps} kbps—twice the bandwidth of QPSK and four times 16-QAM.`;
    } else if (
      bpsk.meetsTargetBer &&
      bpsk.fitsBandwidth === false &&
      qpsk.meetsTargetBer &&
      qpsk.fitsBandwidth === true
    ) {
      chosen = 'QPSK';
      headline = 'QPSK recommended (same BER robustness, fits bandwidth)';
      explanation = `BPSK meets the target BER (${formatTheoryRate(bpsk.ber)}) but requires ${bpsk.requiredBandwidthKhz.toFixed(2)} kHz, which exceeds your ${safeBwKhz.toFixed(1)} kHz budget. Gray-coded QPSK matches BPSK's exact theoretical bit-error performance (${formatTheoryRate(qpsk.ber)}) while fitting cleanly inside ${qpsk.requiredBandwidthKhz.toFixed(2)} kHz.`;
      tradeOffNote = `QPSK uses two orthogonal carriers (I and Q), doubling spectral efficiency to ${qpsk.spectralEfficiency.toFixed(2)} bit/s/Hz with the same Eb/N₀ requirement as BPSK (though symbol error rate roughly doubles to ${formatTheoryRate(qpsk.ser)}).`;
    } else if (!bpsk.meetsTargetBer) {
      chosen = 'BPSK';
      const deficit =
        bpsk.requiredEbN0Db !== null
          ? (bpsk.requiredEbN0Db - safeEbN0).toFixed(2)
          : null;
      headline = 'BPSK selected (most robust fallback — target BER not met)';
      explanation = `No modulation scheme achieves BER ≤ ${safeTargetBer.toExponential(1)} at Eb/N₀ = ${safeEbN0.toFixed(1)} dB. BPSK provides the lowest error floor (BER = ${formatTheoryRate(bpsk.ber)}, SER = ${formatTheoryRate(bpsk.ser)})${deficit ? ` and needs ${deficit} dB more Eb/N₀ to reach your target` : ''}. Higher-order schemes degrade significantly more under weak signal conditions.`;
      tradeOffNote = `Even with BPSK's maximum noise immunity, its spectral efficiency is limited to ${bpsk.spectralEfficiency.toFixed(2)} bit/s/Hz. Reaching the target BER requires higher transmit power, better antennas, or error-correcting codes.`;
    } else {
      chosen = 'BPSK';
      headline = 'BPSK recommended for weak-signal reliability';
      explanation = `BPSK meets the target BER (${formatTheoryRate(bpsk.ber)}) with the strongest symbol-level robustness (${formatTheoryRate(bpsk.ser)} SER). Note that its required bandwidth (${bpsk.requiredBandwidthKhz.toFixed(2)} kHz) exceeds your ${safeBwKhz.toFixed(1)} kHz budget—if that bandwidth limit is strict, QPSK achieves the same bit-error rate in half the bandwidth.`;
      tradeOffNote = `Reliability-first links trade spectral efficiency (${bpsk.spectralEfficiency.toFixed(2)} bit/s/Hz) for simpler coherent detection and maximum distance between constellation points.`;
    }
  } else if (scenarioId === 'congested-campus-wifi') {
    if (qam16.meetsTargetBer && qam16.fitsBandwidth !== false) {
      chosen = '16-QAM';
      headline = '16-QAM recommended for peak spectral efficiency';
      explanation = `At Eb/N₀ = ${safeEbN0.toFixed(1)} dB, 16-QAM meets your target BER (${safeTargetBer.toExponential(1)}) with an approximate theoretical BER of ${formatTheoryRate(qam16.ber)} while achieving ${qam16.spectralEfficiency.toFixed(2)} bit/s/Hz (4 bits/symbol). It carries ${safeRbKbps} kbps in just ${qam16.requiredBandwidthKhz.toFixed(2)} kHz.`;
      tradeOffNote = `16-QAM reduces occupied bandwidth by 75% vs. BPSK and 50% vs. QPSK, but its denser constellation requires a higher Eb/N₀ (${qam16.requiredEbN0Db !== null ? `${qam16.requiredEbN0Db.toFixed(2)} dB` : '—'} for target BER) and degrades faster if interference lowers SNR.`;
    } else if (
      psk8.meetsTargetBer &&
      psk8.fitsBandwidth === true &&
      qpsk.fitsBandwidth === false
    ) {
      chosen = '8-PSK';
      headline = '8-PSK recommended (bridges bandwidth and reliability)';
      explanation = `16-QAM cannot meet the target BER at ${safeEbN0.toFixed(1)} dB (BER = ${formatTheoryRate(qam16.ber)}), while QPSK exceeds your ${safeBwKhz.toFixed(1)} kHz bandwidth limit (${qpsk.requiredBandwidthKhz.toFixed(2)} kHz required). 8-PSK meets both reliability (BER ≈ ${formatTheoryRate(psk8.ber)}) and bandwidth (${psk8.requiredBandwidthKhz.toFixed(2)} kHz).`;
      tradeOffNote = `8-PSK delivers ${psk8.spectralEfficiency.toFixed(2)} bit/s/Hz (3 bits/symbol) with constant envelope amplitude, trading ~${bpsk.requiredEbN0Db !== null && psk8.requiredEbN0Db !== null ? (psk8.requiredEbN0Db - bpsk.requiredEbN0Db).toFixed(2) : '3+'} dB more required Eb/N₀ than QPSK/BPSK.`;
    } else if (qam16.meetsTargetBer && qam16.fitsBandwidth === false) {
      chosen = '16-QAM';
      headline = '16-QAM recommended (most spectrally efficient option)';
      explanation = `Even 16-QAM needs ${qam16.requiredBandwidthKhz.toFixed(2)} kHz for ${safeRbKbps} kbps, exceeding your ${safeBwKhz.toFixed(1)} kHz channel. Still, 16-QAM achieves your target BER (${formatTheoryRate(qam16.ber)}) and minimizes bandwidth overflow better than every alternative (${qam16.spectralEfficiency.toFixed(2)} bit/s/Hz).`;
      tradeOffNote = `To fit strictly inside ${safeBwKhz.toFixed(1)} kHz, lower the required bit rate to ≤ ${qam16.maxBitRateKbps.toFixed(1)} kbps or use a tighter roll-off factor α.`;
    } else if (qpsk.meetsTargetBer) {
      chosen = 'QPSK';
      headline = 'QPSK recommended (16-QAM cannot meet target BER)';
      explanation = `At Eb/N₀ = ${safeEbN0.toFixed(1)} dB, 16-QAM falls short of your target BER (${formatTheoryRate(qam16.ber)} > ${safeTargetBer.toExponential(1)}). Gray-coded QPSK meets your reliability target (BER = ${formatTheoryRate(qpsk.ber)}) while doubling spectral efficiency over BPSK (${qpsk.spectralEfficiency.toFixed(2)} bit/s/Hz).`;
      tradeOffNote = `QPSK provides a practical balance on crowded Wi-Fi links when SNR dips: identical bit-error robustness to BPSK with half the occupied bandwidth (${qpsk.requiredBandwidthKhz.toFixed(2)} kHz vs. ${bpsk.requiredBandwidthKhz.toFixed(2)} kHz).`;
    } else if (bpsk.meetsTargetBer) {
      chosen = 'BPSK';
      headline = 'BPSK recommended (reliability fallback)';
      explanation = `Higher-order schemes do not meet the target BER at ${safeEbN0.toFixed(1)} dB, while BPSK succeeds at BER = ${formatTheoryRate(bpsk.ber)}.`;
      tradeOffNote = `BPSK requires ${bpsk.requiredBandwidthKhz.toFixed(2)} kHz (${bpsk.spectralEfficiency.toFixed(2)} bit/s/Hz), which increases airtime consumption in congested channels.`;
    } else {
      chosen = 'BPSK';
      headline = 'BPSK selected (fallback — no scheme meets target BER)';
      explanation = `At Eb/N₀ = ${safeEbN0.toFixed(1)} dB, none of the four modulation schemes satisfy BER ≤ ${safeTargetBer.toExponential(1)}. BPSK offers the lowest theoretical error rate (${formatTheoryRate(bpsk.ber)} BER, ${formatTheoryRate(bpsk.ser)} SER) as a last-resort reliable fallback.`;
      tradeOffNote = `Because QPSK matches BPSK's bit-error curve in half the bandwidth (${qpsk.requiredBandwidthKhz.toFixed(2)} kHz), links with enough SNR margin should move to QPSK once Eb/N₀ reaches ${qpsk.requiredEbN0Db !== null ? `${qpsk.requiredEbN0Db.toFixed(2)} dB` : 'threshold'}.`;
    }
  } else {
    // High-throughput short-range communication
    const bothOk = baseEvals
      .filter((e) => e.meetsTargetBer && e.fitsBandwidth === true)
      .sort((a, b) => b.bitsPerSymbol - a.bitsPerSymbol);
    const berOk = baseEvals
      .filter((e) => e.meetsTargetBer)
      .sort((a, b) => b.bitsPerSymbol - a.bitsPerSymbol);

    if (bothOk.length > 0) {
      const top = bothOk[0];
      chosen = top.scheme;
      headline = `${top.scheme} recommended for high-throughput short-range link`;
      explanation =
        top.scheme === '16-QAM'
          ? `With strong signal quality (Eb/N₀ = ${safeEbN0.toFixed(1)} dB), 16-QAM achieves your target BER (${formatTheoryRate(top.ber)} ≤ ${safeTargetBer.toExponential(1)}) and fits within ${safeBwKhz.toFixed(1)} kHz (${top.requiredBandwidthKhz.toFixed(2)} kHz required). Carrying 4 bits per symbol yields ${top.spectralEfficiency.toFixed(2)} bit/s/Hz and up to ${top.maxBitRateKbps.toFixed(1)} kbps inside your channel.`
          : `16-QAM cannot meet the target BER at ${safeEbN0.toFixed(1)} dB (${formatTheoryRate(qam16.ber)}). ${top.scheme} is the highest-throughput modulation that satisfies both BER (${formatTheoryRate(top.ber)}) and bandwidth (${top.requiredBandwidthKhz.toFixed(2)} kHz ≤ ${safeBwKhz.toFixed(1)} kHz), delivering ${top.bitsPerSymbol} bits/symbol (${top.spectralEfficiency.toFixed(2)} bit/s/Hz).`;
      tradeOffNote = `Higher throughput comes from tighter constellation spacing: ${top.scheme} carries ${top.bitsPerSymbol}× more bits per symbol than BPSK inside the same symbol rate, enabling up to ${top.maxBitRateKbps.toFixed(1)} kbps over ${safeBwKhz.toFixed(1)} kHz.`;
    } else if (berOk.length > 0) {
      const top = berOk[0];
      chosen = top.scheme;
      headline = `${top.scheme} recommended (highest throughput meeting BER)`;
      explanation = `${top.scheme} achieves your target BER (${formatTheoryRate(top.ber)}) with the highest spectral efficiency available at ${safeEbN0.toFixed(1)} dB (${top.bitsPerSymbol} bits/symbol, ${top.spectralEfficiency.toFixed(2)} bit/s/Hz). However, carrying ${safeRbKbps} kbps requires ${top.requiredBandwidthKhz.toFixed(2)} kHz, which exceeds your ${safeBwKhz.toFixed(1)} kHz budget.`;
      tradeOffNote = `To stay inside ${safeBwKhz.toFixed(1)} kHz with ${top.scheme}, maximum theoretical throughput is ${top.maxBitRateKbps.toFixed(1)} kbps at roll-off α = ${safeAlpha.toFixed(1)}.`;
    } else {
      chosen = 'BPSK';
      const deficit =
        bpsk.requiredEbN0Db !== null
          ? (bpsk.requiredEbN0Db - safeEbN0).toFixed(2)
          : null;
      headline = 'BPSK selected (robust fallback — target BER not met)';
      explanation = `Available Eb/N₀ (${safeEbN0.toFixed(1)} dB) is too low for 16-QAM, 8-PSK, QPSK, or even BPSK to reach BER ≤ ${safeTargetBer.toExponential(1)}. BPSK is selected as the most robust fallback (BER = ${formatTheoryRate(bpsk.ber)})${deficit ? `, still ${deficit} dB short of target` : ''}.`;
      tradeOffNote = `To unlock 16-QAM high throughput at BER = ${safeTargetBer.toExponential(1)}, the short-range link needs at least ${qam16.requiredEbN0Db !== null ? `${qam16.requiredEbN0Db.toFixed(2)} dB` : 'higher'} Eb/N₀.`;
    }
  }

  const chosenEval = byScheme(chosen);

  const allEvaluations = baseEvals.map((ev) => {
    const isRecommended = ev.scheme === chosen;
    let alternativeReason = '';

    if (!isRecommended) {
      if (!ev.meetsTargetBer) {
        const deficit =
          ev.requiredEbN0Db !== null
            ? (ev.requiredEbN0Db - safeEbN0).toFixed(2)
            : null;
        alternativeReason = `Fails target BER: theoretical BER (${formatTheoryRate(ev.ber)}) exceeds ${safeTargetBer.toExponential(1)}${deficit ? `; needs +${deficit} dB more Eb/N₀` : ''}.`;
      } else if (ev.fitsBandwidth === false && chosenEval.fitsBandwidth === true) {
        alternativeReason = `Meets BER (${formatTheoryRate(ev.ber)}) but requires ${ev.requiredBandwidthKhz.toFixed(2)} kHz, exceeding your ${safeBwKhz.toFixed(1)} kHz budget.`;
      } else if (
        scenarioId === 'low-snr-rural' &&
        ev.bitsPerSymbol > chosenEval.bitsPerSymbol
      ) {
        if (ev.scheme === 'QPSK' && chosen === 'BPSK') {
          alternativeReason = `Matches BPSK's bit-error rate (${formatTheoryRate(ev.ber)}) and uses half the bandwidth, but has a higher symbol error rate (${formatTheoryRate(ev.ser)} vs. ${formatTheoryRate(chosenEval.ser)}). BPSK is prioritized for weak-signal simplicity and robustness.`;
        } else {
          alternativeReason = `Meets BER (${formatTheoryRate(ev.ber)}) but has weaker noise margin and higher symbol error rate (${formatTheoryRate(ev.ser)}) than ${chosen} under low-SNR priority.`;
        }
      } else if (ev.bitsPerSymbol < chosenEval.bitsPerSymbol) {
        alternativeReason = `Meets BER (${formatTheoryRate(ev.ber)}) but offers lower spectral efficiency (${ev.spectralEfficiency.toFixed(2)} vs. ${chosenEval.spectralEfficiency.toFixed(2)} bit/s/Hz) and uses more bandwidth (${ev.requiredBandwidthKhz.toFixed(2)} kHz).`;
      } else if (ev.bitsPerSymbol > chosenEval.bitsPerSymbol) {
        alternativeReason = `Higher spectral efficiency (${ev.spectralEfficiency.toFixed(2)} bit/s/Hz), but narrower constellation spacing lowers error margin (${formatTheoryRate(ev.ber)} BER, ${formatTheoryRate(ev.ser)} SER).`;
      } else {
        alternativeReason = `Alternative operating point with BER = ${formatTheoryRate(ev.ber)} and ${ev.spectralEfficiency.toFixed(2)} bit/s/Hz.`;
      }
    }

    return {
      ...ev,
      isRecommended,
      alternativeReason,
    };
  });

  const recommended = allEvaluations.find((e) => e.isRecommended)!;
  const alternatives = allEvaluations.filter((e) => !e.isRecommended);

  return {
    scenario,
    inputs,
    recommended,
    alternatives,
    allEvaluations,
    headline,
    explanation,
    tradeOffNote,
    anyMeetsBer,
    anyMeetsBoth,
    hasValidTargetBer,
  };
}
