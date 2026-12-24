import type {
  BerMetrics,
  BerSweepPoint,
  BerSweepSummary,
  ModulationScheme,
} from '../types/simulator';
import {applyAwgnChannel, generateUnitNoisePairs} from './awgn';
import {getSchemeBitsPerSymbol, modulateBits} from './modulation';
import {demodulateReceivedSamples} from './receiver';

export const BER_SNR_SWEEP_DB = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18];

/**
 * Generates an arbitrary-length random binary array divisible by k (bits/symbol).
 */
export function generateMonteCarloBits(
  length: number,
  scheme: ModulationScheme,
): number[] {
  const k = getSchemeBitsPerSymbol(scheme);
  const safeLength = Math.max(k, Math.floor(length));
  const remainder = safeLength % k;
  const finalLength = remainder === 0 ? safeLength : safeLength + (k - remainder);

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
 * Runs a full real BER vs. SNR simulation sweep for BPSK, QPSK, 8-PSK, and 16-QAM
 * across the specified SNR array (default: 0, 2, 4, 6, 8, 10, 12, 14, 16, 18 dB).
 * Uses LCM(1, 2, 3, 4) = 12 alignment so every scheme processes complete symbols.
 */
export function runBerSweepSimulation(
  bitsPerPoint: number,
  runCount = 1,
  snrValues: number[] = BER_SNR_SWEEP_DB,
): BerSweepSummary {
  const remainder = bitsPerPoint % 12;
  const alignedBitCount =
    remainder === 0 ? bitsPerPoint : bitsPerPoint + (12 - remainder);

  const points: BerSweepPoint[] = snrValues.map((snrDb) => {
    const bpsk = simulateSinglePoint('BPSK', snrDb, alignedBitCount);
    const qpsk = simulateSinglePoint('QPSK', snrDb, alignedBitCount);
    const psk8 = simulateSinglePoint('8-PSK', snrDb, alignedBitCount);
    const qam16 = simulateSinglePoint('16-QAM', snrDb, alignedBitCount);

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
      psk8TotalBits: psk8.totalBits,
      psk8CorrectBits: psk8.correctBits,
      psk8IncorrectBits: psk8.incorrectBits,
      psk8Ber: psk8.ber,
      psk8BerPercent: psk8.berPercent,
      qam16TotalBits: qam16.totalBits,
      qam16CorrectBits: qam16.correctBits,
      qam16IncorrectBits: qam16.incorrectBits,
      qam16Ber: qam16.ber,
      qam16BerPercent: qam16.berPercent,
    };
  });

  return {
    bitsPerPoint: alignedBitCount,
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
