import type {
  BerMetrics,
  BerSweepPoint,
  BerSweepSummary,
  ModulationScheme,
} from '../types/simulator';
import {applyAwgnChannel, generateUnitNoisePairs} from './awgn';
import {modulateBits} from './modulation';
import {demodulateReceivedSamples} from './receiver';

export const BER_SNR_SWEEP_DB = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18];

/**
 * Generates an arbitrary-length random binary array using Math.random().
 * (Unlike the visual workbench helper capped at 64 bits, Monte Carlo BER
 * sweeps require thousands of bits for meaningful measurements.)
 */
export function generateMonteCarloBits(
  length: number,
  scheme: ModulationScheme,
): number[] {
  const safeLength = Math.max(2, Math.floor(length));
  const finalLength =
    scheme === 'QPSK' && safeLength % 2 !== 0 ? safeLength + 1 : safeLength;

  const bits = new Array<number>(finalLength);
  for (let i = 0; i < finalLength; i++) {
    bits[i] = Math.random() < 0.5 ? 0 : 1;
  }
  return bits;
}

/**
 * Computes exact BER from actual transmitted and recovered bit arrays:
 *   BER = Number of incorrect bits / Total transmitted bits
 */
export function calculateBerFromBits(
  transmittedBits: number[],
  recoveredBits: number[],
): BerMetrics {
  const totalBits = transmittedBits.length;
  if (totalBits === 0) {
    return {
      totalBits: 0,
      correctBits: 0,
      incorrectBits: 0,
      ber: 0,
      berPercent: 0,
      errorPositions: [],
    };
  }

  let incorrectBits = 0;
  const errorPositions: number[] = [];

  for (let i = 0; i < totalBits; i++) {
    if (transmittedBits[i] !== recoveredBits[i]) {
      incorrectBits += 1;
      errorPositions.push(i + 1);
    }
  }

  const correctBits = totalBits - incorrectBits;
  const ber = incorrectBits / totalBits;

  return {
    totalBits,
    correctBits,
    incorrectBits,
    ber,
    berPercent: ber * 100,
    errorPositions,
  };
}

/**
 * Runs one real end-to-end simulation pass for a single modulation scheme
 * and SNR point using the existing modulator, AWGN channel, and receiver.
 */
function simulateSinglePoint(
  scheme: ModulationScheme,
  snrDb: number,
  bitCount: number,
): BerMetrics {
  const txBits = generateMonteCarloBits(bitCount, scheme);
  const modulated = modulateBits(txBits, scheme);
  const noisePairs = generateUnitNoisePairs(modulated.symbolCount);
  const channel = applyAwgnChannel(
    modulated.symbols,
    scheme,
    snrDb,
    noisePairs,
  );
  const receiver = demodulateReceivedSamples(channel.samples, scheme, snrDb);

  return calculateBerFromBits(receiver.transmittedBits, receiver.recoveredBits);
}

/**
 * Runs a full real BER vs. SNR simulation sweep for both BPSK and QPSK
 * across the specified SNR array (default: 0, 2, 4, 6, 8, 10, 12, 14, 16, 18 dB).
 */
export function runBerSweepSimulation(
  bitsPerPoint: number,
  runCount = 1,
  snrValues: number[] = BER_SNR_SWEEP_DB,
): BerSweepSummary {
  const evenBitCount =
    bitsPerPoint % 2 === 0 ? bitsPerPoint : bitsPerPoint + 1;

  const points: BerSweepPoint[] = snrValues.map((snrDb) => {
    const bpsk = simulateSinglePoint('BPSK', snrDb, evenBitCount);
    const qpsk = simulateSinglePoint('QPSK', snrDb, evenBitCount);

    return {
      snrDb,
      bpskTotalBits: bpsk.totalBits,
      bpskCorrectBits: bpsk.correctBits,
      bpskIncorrectBits: bpsk.incorrectBits,
      bpskBer: bpsk.ber,
      bpskBerPercent: bpsk.berPercent,
      qpskTotalBits: qpsk.totalBits,
      qpskCorrectBits: qpsk.correctBits,
      qpskIncorrectBits: qpsk.incorrectBits,
      qpskBer: qpsk.ber,
      qpskBerPercent: qpsk.berPercent,
    };
  });

  return {
    bitsPerPoint: evenBitCount,
    snrValues: [...snrValues],
    points,
    runCount,
  };
}

/**
 * Formats BER cleanly, handling BER = 0 explicitly without scientific noise.
 */
export function formatBerValue(ber: number): string {
  if (ber === 0) {
    return '0';
  }
  if (ber < 0.0001) {
    return ber.toExponential(2);
  }
  return ber.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
}

/**
 * Formats BER percentage cleanly (e.g., 7.85%, 0.00%).
 */
export function formatBerPercent(berPercent: number): string {
  if (berPercent === 0) {
    return '0.00%';
  }
  if (berPercent < 0.01) {
    return `${berPercent.toFixed(4)}%`;
  }
  return `${berPercent.toFixed(2)}%`;
}
