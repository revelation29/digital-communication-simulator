import {MODULATION_SCHEMES} from '../data/communicationConcepts';
import type {
  EbN0SchemeSimResult,
  EbN0SweepPoint,
  EbN0SweepSummary,
  ModulationScheme,
  TheoreticalMetricResult,
} from '../types/simulator';
import {applyAwgnChannel, generateUnitNoisePairs} from './awgn';
import {generateMonteCarloBits} from './ber';
import {getSchemeBitsPerSymbol, modulateBits} from './modulation';
import {demodulateReceivedSamples} from './receiver';

export const EBN0_SWEEP_DB = [0, 2, 4, 6, 8, 10, 12, 14];

/**
 * High-precision complementary error function erfc(x) valid for all real x.
 * Uses Taylor series for small |x| and Laplace continued fraction for large |x|
 * so extreme tails (e.g., Q(8) ~ 6e-16) remain accurate without cancellation.
 */
export function erfc(x: number): number {
  if (!Number.isFinite(x)) {
    return x < 0 ? 2 : 0;
  }
  if (x === 0) {
    return 1;
  }
  if (x < 0) {
    return 2 - erfc(-x);
  }

  // For x < 2.2, use convergent series for erf(x) = (2/sqrt(pi)) * sum (-1)^n x^(2n+1) / (n!(2n+1))
  if (x < 2.2) {
    const twoOverSqrtPi = 2 / Math.sqrt(Math.PI);
    const x2 = x * x;
    let term = x;
    let sum = x;
    for (let n = 1; n < 80; n++) {
      term *= -x2 / n;
      const contrib = term / (2 * n + 1);
      sum += contrib;
      if (Math.abs(contrib) < 1e-16 * Math.abs(sum)) {
        break;
      }
    }
    const erfVal = twoOverSqrtPi * sum;
    return Math.max(0, 1 - erfVal);
  }

  // For x >= 2.2, use Lentz continued fraction for erfc(x)
  const sqrtPi = Math.sqrt(Math.PI);
  const tiny = 1e-300;
  let b = x;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;

  for (let n = 1; n < 100; n++) {
    const a = n / 2;
    b = x;
    d = a * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + a / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = c * d;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-15) {
      break;
    }
  }

  const result = (Math.exp(-x * x) / sqrtPi) * h;
  return Number.isFinite(result) ? Math.max(0, result) : 0;
}

/**
 * Standard Gaussian tail probability function Q(x) = 0.5 * erfc(x / sqrt(2)).
 */
export function qFunction(x: number): number {
  return 0.5 * erfc(x / Math.SQRT2);
}

/**
 * Converts Eb/N0 in dB to linear ratio gamma_b = 10^(EbN0_dB / 10).
 */
export function ebN0DbToLinear(ebN0Db: number): number {
  const safeDb = Number.isFinite(ebN0Db) ? ebN0Db : 0;
  return Math.pow(10, safeDb / 10);
}

/**
 * Converts linear Eb/N0 to linear Es/N0 = k * Eb/N0, where k = log2(M).
 */
export function ebN0ToEsN0Linear(
  ebN0Linear: number,
  scheme: ModulationScheme,
): number {
  return getSchemeBitsPerSymbol(scheme) * ebN0Linear;
}

/**
 * Converts Eb/N0 (dB) to Es/N0 (dB) = Eb/N0 (dB) + 10 * log10(k).
 */
export function ebN0DbToEsN0Db(
  ebN0Db: number,
  scheme: ModulationScheme,
): number {
  return ebN0Db + 10 * Math.log10(getSchemeBitsPerSymbol(scheme));
}

/**
 * Theoretical Bit Error Rate (Pb) formulas as a function of Eb/N0 (dB):
 *   - BPSK:   Pb = Q(sqrt(2 * Eb/N0))                         [Exact]
 *   - QPSK:   Pb = Q(sqrt(2 * Eb/N0)) (Gray-coded)            [Exact]
 *   - 8-PSK:  Pb ≈ (2 / 3) * Q(sqrt(2 * Es/N0) * sin(pi/8))   [High-SNR approximation]
 *   - 16-QAM: Pb ≈ 0.75 * Q(sqrt(0.8 * Eb/N0)) (Gray-coded)   [Standard approximation]
 */
export function calculateTheoreticalBer(
  ebN0Db: number,
  scheme: ModulationScheme,
): TheoreticalMetricResult {
  const gammaB = ebN0DbToLinear(ebN0Db);
  const gammaS = ebN0ToEsN0Linear(gammaB, scheme);

  switch (scheme) {
    case 'BPSK':
      return {
        value: qFunction(Math.sqrt(2 * gammaB)),
        isExact: true,
        formulaLabel: 'Pb = Q(√(2·Eb/N₀))',
      };
    case 'QPSK':
      return {
        value: qFunction(Math.sqrt(2 * gammaB)),
        isExact: true,
        formulaLabel: 'Pb = Q(√(2·Eb/N₀))',
      };
    case '8-PSK': {
      const psApprox = 2 * qFunction(Math.sqrt(2 * gammaS) * Math.sin(Math.PI / 8));
      return {
        value: Math.min(0.5, psApprox / 3),
        isExact: false,
        formulaLabel: 'Pb ≈ Ps / 3 (high-SNR)',
      };
    }
    case '16-QAM':
      return {
        value: 0.75 * qFunction(Math.sqrt(0.8 * gammaB)),
        isExact: false,
        formulaLabel: 'Pb ≈ 0.75·Q(√(0.8·Eb/N₀))',
      };
  }
}

/**
 * Theoretical Symbol Error Rate (Ps) formulas as a function of Eb/N0 (dB):
 *   - BPSK:   Ps = Q(sqrt(2 * Eb/N0))                                           [Exact]
 *   - QPSK:   Ps = 1 - (1 - Q(sqrt(Es/N0)))^2, Es/N0 = 2*Eb/N0                  [Exact]
 *   - 8-PSK:  Ps ≈ 2 * Q(sqrt(2 * Es/N0) * sin(pi/8)), Es/N0 = 3*Eb/N0          [High-SNR approximation]
 *   - 16-QAM: Ps = 1 - [1 - 2(1 - 1/sqrt(16))*Q(sqrt(3*(Es/N0)/15))]^2          [Exact square M-QAM]
 */
export function calculateTheoreticalSer(
  ebN0Db: number,
  scheme: ModulationScheme,
): TheoreticalMetricResult {
  const gammaB = ebN0DbToLinear(ebN0Db);
  const gammaS = ebN0ToEsN0Linear(gammaB, scheme);

  switch (scheme) {
    case 'BPSK':
      return {
        value: qFunction(Math.sqrt(2 * gammaB)),
        isExact: true,
        formulaLabel: 'Ps = Q(√(2·Eb/N₀))',
      };
    case 'QPSK': {
      const q = qFunction(Math.sqrt(gammaS));
      return {
        value: 1 - Math.pow(1 - q, 2),
        isExact: true,
        formulaLabel: 'Ps = 1 − (1 − Q(√(Es/N₀)))²',
      };
    }
    case '8-PSK': {
      const psApprox = 2 * qFunction(Math.sqrt(2 * gammaS) * Math.sin(Math.PI / 8));
      return {
        value: Math.min(1, psApprox),
        isExact: false,
        formulaLabel: 'Ps ≈ 2·Q(√(2·Es/N₀)·sin(π/8))',
      };
    }
    case '16-QAM': {
      const M = 16;
      const pAxis = 2 * (1 - 1 / Math.sqrt(M)) * qFunction(Math.sqrt((3 * gammaS) / (M - 1)));
      return {
        value: 1 - Math.pow(1 - pAxis, 2),
        isExact: true,
        formulaLabel: 'Ps = 1 − [1 − 2(1−1/√M)·Q(√(3·Es/N₀/(M−1)))]²',
      };
    }
  }
}

/**
 * Generates a summary table of exact vs approximate formula status for display.
 */
export const THEORY_FORMULA_SUMMARY: {
  scheme: ModulationScheme;
  k: number;
  berFormula: string;
  berExact: boolean;
  serFormula: string;
  serExact: boolean;
}[] = [
  {
    scheme: 'BPSK',
    k: 1,
    berFormula: 'Q(√(2·Eb/N₀))',
    berExact: true,
    serFormula: 'Q(√(2·Eb/N₀))',
    serExact: true,
  },
  {
    scheme: 'QPSK',
    k: 2,
    berFormula: 'Q(√(2·Eb/N₀))',
    berExact: true,
    serFormula: '1 − (1 − Q(√(Es/N₀)))²',
    serExact: true,
  },
  {
    scheme: '8-PSK',
    k: 3,
    berFormula: 'Ps / 3',
    berExact: false,
    serFormula: '2·Q(√(2·Es/N₀)·sin(π/8))',
    serExact: false,
  },
  {
    scheme: '16-QAM',
    k: 4,
    berFormula: '0.75·Q(√(0.8·Eb/N₀))',
    berExact: false,
    serFormula: '1 − [1 − 2(1−1/√M)·Q(√(3·Es/N₀/(M−1)))]²',
    serExact: true,
  },
];

/**
 * Runs a single real end-to-end simulation at a specified Eb/N0 (dB) point,
 * properly converting Eb/N0 -> Es/N0 = k * Eb/N0 before invoking the AWGN channel.
 */
function simulateEbN0Point(
  scheme: ModulationScheme,
  ebN0Db: number,
  bitCount: number,
): EbN0SchemeSimResult {
  const ebN0Linear = ebN0DbToLinear(ebN0Db);
  const esN0Linear = ebN0ToEsN0Linear(ebN0Linear, scheme);
  const esN0Db = ebN0DbToEsN0Db(ebN0Db, scheme);

  const txBits = generateMonteCarloBits(bitCount, scheme);
  const modulated = modulateBits(txBits, scheme);
  const noisePairs = generateUnitNoisePairs(modulated.symbolCount);
  const channel = applyAwgnChannel(
    modulated.symbols,
    scheme,
    esN0Db,
    noisePairs,
  );
  const receiver = demodulateReceivedSamples(channel.samples, scheme, esN0Db);

  let incorrectBits = 0;
  for (let i = 0; i < receiver.transmittedBits.length; i++) {
    if (receiver.transmittedBits[i] !== receiver.recoveredBits[i]) {
      incorrectBits += 1;
    }
  }

  let incorrectSymbols = 0;
  for (const sym of receiver.symbols) {
    if (sym.hasDifference) {
      incorrectSymbols += 1;
    }
  }

  const totalBits = receiver.transmittedBits.length;
  const totalSymbols = receiver.symbols.length;

  return {
    esN0Db,
    esN0Linear,
    totalBits,
    incorrectBits,
    ber: totalBits > 0 ? incorrectBits / totalBits : 0,
    totalSymbols,
    incorrectSymbols,
    ser: totalSymbols > 0 ? incorrectSymbols / totalSymbols : 0,
    theoreticalBer: calculateTheoreticalBer(ebN0Db, scheme).value,
    theoreticalSer: calculateTheoreticalSer(ebN0Db, scheme).value,
  };
}

/**
 * Runs a complete real Eb/N0 sweep across all 4 modulation schemes simultaneously.
 * Ensures LCM(1, 2, 3, 4) = 12 alignment so every scheme processes whole symbols.
 */
export function runEbN0SweepSimulation(
  bitsPerPoint: number,
  runCount = 1,
  ebN0Values: number[] = EBN0_SWEEP_DB,
): EbN0SweepSummary {
  const remainder = bitsPerPoint % 12;
  const alignedBitCount =
    remainder === 0 ? bitsPerPoint : bitsPerPoint + (12 - remainder);

  const points: EbN0SweepPoint[] = ebN0Values.map((ebN0Db) => {
    const ebN0Linear = ebN0DbToLinear(ebN0Db);
    const results = {} as Record<ModulationScheme, EbN0SchemeSimResult>;
    for (const scheme of MODULATION_SCHEMES) {
      results[scheme] = simulateEbN0Point(scheme, ebN0Db, alignedBitCount);
    }
    return {ebN0Db, ebN0Linear, results};
  });

  return {
    bitsPerPoint: alignedBitCount,
    ebN0Values: [...ebN0Values],
    points,
    runCount,
  };
}

/**
 * Formats an error probability (BER/SER) carefully, labeling zero observed
 * errors with the finite-sample upper bound (< 1/N) rather than claiming true 0.
 */
export function formatErrorRateWithBound(
  rate: number,
  incorrect: number,
  total: number,
): string {
  if (incorrect === 0 && total > 0) {
    return `0 obs. (< ${(1 / total).toExponential(1)})`;
  }
  if (rate === 0) {
    return '0';
  }
  if (rate < 0.001) {
    return rate.toExponential(2);
  }
  return rate.toFixed(4);
}

/**
 * Formats a theoretical error probability in clean scientific/decimal notation.
 */
export function formatTheoryRate(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '0';
  }
  if (value < 0.001) {
    return value.toExponential(2);
  }
  return value.toFixed(4);
}
