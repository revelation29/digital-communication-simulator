import type {
  AwgnChannelSummary,
  AwgnSymbolSample,
  ModulatedSymbol,
  ModulationScheme,
  UnitNoisePair,
} from '../types/simulator';

/**
 * Converts SNR from decibels (dB) to linear power ratio (Es / N0).
 */
export function snrDbToLinear(snrDb: number): number {
  const safeDb = Number.isFinite(snrDb) ? snrDb : 0;
  return Math.pow(10, safeDb / 10);
}

/**
 * Calculates total complex noise power spectral density N0 for unit-energy
 * symbols (Es = 1 for both normalized BPSK and QPSK).
 */
export function calculateNoisePowerN0(snrDb: number): number {
  return 1 / snrDbToLinear(snrDb);
}

/**
 * Calculates per-dimension (I and Q) Gaussian noise standard deviation:
 *   sigma = sqrt(N0 / 2) = sqrt(1 / (2 * SNR_linear))
 */
export function calculateNoiseStdDev(snrDb: number): number {
  return Math.sqrt(calculateNoisePowerN0(snrDb) / 2);
}

/**
 * Generates a pair of independent standard normal random variables Z ~ N(0, 1)
 * using the Box-Muller transform.
 */
export function boxMullerPair(): UnitNoisePair {
  let u1 = 0;
  // Guard against u1 = 0 so Math.log(u1) stays finite
  while (u1 <= Number.EPSILON) {
    u1 = Math.random();
  }
  const u2 = Math.random();
  const radius = Math.sqrt(-2.0 * Math.log(u1));
  const theta = 2.0 * Math.PI * u2;

  return {
    zI: radius * Math.cos(theta),
    zQ: radius * Math.sin(theta),
  };
}

/**
 * Generates an array of independent unit-variance Gaussian pairs (I, Q).
 * Keeping these normalized allows the user to slide SNR smoothly while
 * observing the same noise realization shrink or expand.
 */
export function generateUnitNoisePairs(count: number): UnitNoisePair[] {
  const safeCount = Math.max(0, Math.floor(count));
  return Array.from({length: safeCount}, () => boxMullerPair());
}

/**
 * Applies complex Additive White Gaussian Noise to transmitted BPSK/QPSK symbols:
 *   r_I = s_I + sigma * z_I
 *   r_Q = s_Q + sigma * z_Q
 */
export function applyAwgnChannel(
  symbols: ModulatedSymbol[],
  scheme: ModulationScheme,
  snrDb: number,
  unitNoisePairs: UnitNoisePair[],
): AwgnChannelSummary {
  const snrLinear = snrDbToLinear(snrDb);
  const noisePowerN0 = 1 / snrLinear;
  const noiseStdDevPerAxis = Math.sqrt(noisePowerN0 / 2);

  let sumNoisePower = 0;

  const samples: AwgnSymbolSample[] = symbols.map((sym, idx) => {
    const pair = unitNoisePairs[idx] ?? boxMullerPair();
    const noiseI = pair.zI * noiseStdDevPerAxis;
    const noiseQ = pair.zQ * noiseStdDevPerAxis;
    const rxI = sym.i + noiseI;
    const rxQ = sym.q + noiseQ;
    const noisePower = noiseI * noiseI + noiseQ * noiseQ;
    sumNoisePower += noisePower;

    return {
      index: sym.index,
      bits: sym.bits,
      txI: sym.i,
      txQ: sym.q,
      noiseI,
      noiseQ,
      rxI,
      rxQ,
      noiseMagnitude: Math.sqrt(noisePower),
    };
  });

  const measuredMeanNoisePower =
    samples.length > 0 ? sumNoisePower / samples.length : 0;

  return {
    scheme,
    snrDb,
    snrLinear,
    noisePowerN0,
    noiseStdDevPerAxis,
    measuredMeanNoisePower,
    samples,
  };
}
