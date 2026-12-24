import {MODULATION_SPECS} from '../data/communicationConcepts';
import type {
  AwgnSymbolSample,
  DemodulatedSymbol,
  ModulationScheme,
  ReceiverBitComparison,
  ReceiverSummary,
} from '../types/simulator';

/**
 * BPSK zero-threshold hard decision rule aligned with Stage 2 modulator
 * (Bit 0 -> +1, Bit 1 -> -1):
 *   Received I >= 0 -> bit 0
 *   Received I <  0 -> bit 1
 */
export function demodulateBpskValue(rxI: number): {
  bits: string;
  region: string;
} {
  if (rxI >= 0) {
    return {bits: '0', region: 'I ≥ 0'};
  }
  return {bits: '1', region: 'I < 0'};
}

/**
 * QPSK Gray-coded quadrant decision rule:
 *   (+I, +Q) -> 00
 *   (-I, +Q) -> 01
 *   (-I, -Q) -> 11
 *   (+I, -Q) -> 10
 */
export function demodulateQpskValue(
  rxI: number,
  rxQ: number,
): {bits: string; region: string} {
  if (rxI >= 0 && rxQ >= 0) {
    return {bits: '00', region: '(+I, +Q)'};
  }
  if (rxI < 0 && rxQ >= 0) {
    return {bits: '01', region: '(-I, +Q)'};
  }
  if (rxI < 0 && rxQ < 0) {
    return {bits: '11', region: '(-I, -Q)'};
  }
  return {bits: '10', region: '(+I, -Q)'};
}

/**
 * Nearest-constellation-point (minimum Euclidean distance) detector
 * for higher-order modulations (8-PSK and 16-QAM).
 */
export function demodulateNearestPoint(
  rxI: number,
  rxQ: number,
  scheme: '8-PSK' | '16-QAM',
): {bits: string; region: string} {
  const points = MODULATION_SPECS[scheme].constellationPoints;
  let best = points[0];
  let bestDistSq = Number.POSITIVE_INFINITY;

  for (const pt of points) {
    const di = rxI - pt.i;
    const dq = rxQ - pt.q;
    const distSq = di * di + dq * dq;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = pt;
    }
  }

  return {
    bits: best.bits,
    region:
      scheme === '8-PSK'
        ? `Nearest ${best.phase}`
        : `Nearest ${best.bits}`,
  };
}

/**
 * Demodulates actual noisy received symbols from the AWGN channel output
 * across BPSK, QPSK, 8-PSK, and 16-QAM.
 */
export function demodulateReceivedSamples(
  samples: AwgnSymbolSample[],
  scheme: ModulationScheme,
  snrDb: number,
): ReceiverSummary {
  const symbols: DemodulatedSymbol[] = [];
  const transmittedBits: number[] = [];
  const recoveredBits: number[] = [];

  for (const sample of samples) {
    const decision =
      scheme === 'BPSK'
        ? demodulateBpskValue(sample.rxI)
        : scheme === 'QPSK'
          ? demodulateQpskValue(sample.rxI, sample.rxQ)
          : demodulateNearestPoint(sample.rxI, sample.rxQ, scheme);

    const txChars = sample.bits.split('').map((ch) => (ch === '1' ? 1 : 0));
    const rxChars = decision.bits.split('').map((ch) => (ch === '1' ? 1 : 0));

    transmittedBits.push(...txChars);
    recoveredBits.push(...rxChars);

    symbols.push({
      index: sample.index,
      rxI: sample.rxI,
      rxQ: sample.rxQ,
      transmittedBits: sample.bits,
      recoveredBits: decision.bits,
      decisionRegion: decision.region,
      hasDifference: sample.bits !== decision.bits,
    });
  }

  const bitComparisons: ReceiverBitComparison[] = transmittedBits.map(
    (txBit, idx) => {
      const rxBit = recoveredBits[idx] ?? 0;
      return {
        bitIndex: idx + 1,
        transmitted: txBit,
        recovered: rxBit,
        differs: txBit !== rxBit,
      };
    },
  );

  return {
    scheme,
    snrDb,
    transmittedBits,
    recoveredBits,
    transmittedBitCount: transmittedBits.length,
    recoveredBitCount: recoveredBits.length,
    bitComparisons,
    symbols,
  };
}
