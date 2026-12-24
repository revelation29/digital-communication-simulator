import type {ModulationScheme} from '../types/simulator';

export interface PulseShapingMetrics {
  modulation: ModulationScheme;
  rollOff: number;
  bitRateBps: number;
  bitsPerSymbol: number;
  symbolRate: number;
  bandwidthHz: number;
  nyquistBandwidthHz: number;
  excessBandwidthHz: number;
  excessBandwidthPercent: number;
  spectralEfficiency: number;
  bpskSymbolRate: number;
  qpskSymbolRate: number;
  bpskBandwidthHz: number;
  qpskBandwidthHz: number;
  bandwidthSavingsHz: number;
}

export interface BandwidthSweepPoint {
  alpha: number;
  bpskBandwidthHz: number;
  qpskBandwidthHz: number;
}

/**
 * Clamps and rounds roll-off factor alpha to valid [0, 1] range at 0.1 steps.
 */
export function normalizeRollOff(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 10) / 10;
}

/**
 * Returns bits per symbol (k):
 *   BPSK: 1, QPSK: 2, 8-PSK: 3, 16-QAM: 4
 */
export function getBitsPerSymbol(scheme: ModulationScheme): number {
  if (scheme === '16-QAM') {
    return 4;
  }
  if (scheme === '8-PSK') {
    return 3;
  }
  if (scheme === 'QPSK') {
    return 2;
  }
  return 1;
}

/**
 * Calculates symbol rate Rs = Rb / k.
 *   BPSK: Rs = Rb
 *   QPSK: Rs = Rb / 2
 */
export function calculateSymbolRate(
  bitRateBps: number,
  scheme: ModulationScheme,
): number {
  const safeRate = Math.max(0, Number.isFinite(bitRateBps) ? bitRateBps : 0);
  return safeRate / getBitsPerSymbol(scheme);
}

/**
 * Calculates estimated transmission bandwidth:
 *   B = (1 + alpha) * Rs
 */
export function calculateBandwidth(
  symbolRate: number,
  rollOff: number,
): number {
  const safeRs = Math.max(0, Number.isFinite(symbolRate) ? symbolRate : 0);
  const safeAlpha = Math.min(1, Math.max(0, Number.isFinite(rollOff) ? rollOff : 0));
  return (1 + safeAlpha) * safeRs;
}

/**
 * Calculates theoretical spectral efficiency eta = k / (1 + alpha) in bits/s/Hz.
 */
export function calculateSpectralEfficiency(
  scheme: ModulationScheme,
  rollOff: number,
): number {
  const safeAlpha = Math.min(1, Math.max(0, Number.isFinite(rollOff) ? rollOff : 0));
  return getBitsPerSymbol(scheme) / (1 + safeAlpha);
}

/**
 * Computes complete dynamic pulse-shaping metrics for the active configuration
 * alongside constant-bit-rate BPSK and QPSK comparisons.
 */
export function calculatePulseShapingMetrics(
  bitRateBps: number,
  rollOff: number,
  modulation: ModulationScheme,
): PulseShapingMetrics {
  const safeBitRate = Math.max(0, Number.isFinite(bitRateBps) ? bitRateBps : 0);
  const safeAlpha = normalizeRollOff(rollOff);
  const bitsPerSymbol = getBitsPerSymbol(modulation);

  const bpskSymbolRate = calculateSymbolRate(safeBitRate, 'BPSK');
  const qpskSymbolRate = calculateSymbolRate(safeBitRate, 'QPSK');
  const symbolRate = calculateSymbolRate(safeBitRate, modulation);

  const bpskBandwidthHz = calculateBandwidth(bpskSymbolRate, safeAlpha);
  const qpskBandwidthHz = calculateBandwidth(qpskSymbolRate, safeAlpha);
  const bandwidthHz = calculateBandwidth(symbolRate, safeAlpha);

  const nyquistBandwidthHz = calculateBandwidth(symbolRate, 0);
  const excessBandwidthHz = bandwidthHz - nyquistBandwidthHz;

  return {
    modulation,
    rollOff: safeAlpha,
    bitRateBps: safeBitRate,
    bitsPerSymbol,
    symbolRate,
    bandwidthHz,
    nyquistBandwidthHz,
    excessBandwidthHz,
    excessBandwidthPercent: safeAlpha * 100,
    spectralEfficiency: calculateSpectralEfficiency(modulation, safeAlpha),
    bpskSymbolRate,
    qpskSymbolRate,
    bpskBandwidthHz,
    qpskBandwidthHz,
    bandwidthSavingsHz: bpskBandwidthHz - qpskBandwidthHz,
  };
}

/**
 * Generates exact bandwidth comparison data points for alpha = 0.0 to 1.0
 * keeping the input bit rate Rb constant for both BPSK and QPSK.
 */
export function generateBandwidthSweep(
  bitRateBps: number,
  steps = 10,
): BandwidthSweepPoint[] {
  const bpskRs = calculateSymbolRate(bitRateBps, 'BPSK');
  const qpskRs = calculateSymbolRate(bitRateBps, 'QPSK');
  const points: BandwidthSweepPoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const alpha = Math.round((i / steps) * 100) / 100;
    points.push({
      alpha,
      bpskBandwidthHz: calculateBandwidth(bpskRs, alpha),
      qpskBandwidthHz: calculateBandwidth(qpskRs, alpha),
    });
  }

  return points;
}

/**
 * Picks an appropriate unit scale (Hz, kHz, MHz, GHz) for chart axes.
 */
export function getFrequencyScale(maxHz: number): {
  unit: string;
  divisor: number;
} {
  if (maxHz >= 1e9) {
    return {unit: 'GHz', divisor: 1e9};
  }
  if (maxHz >= 1e6) {
    return {unit: 'MHz', divisor: 1e6};
  }
  if (maxHz >= 1e3) {
    return {unit: 'kHz', divisor: 1e3};
  }
  return {unit: 'Hz', divisor: 1};
}

/**
 * Formats integer/decimal rate values cleanly with locale grouping.
 */
export function formatNumericValue(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  return value.toLocaleString('en-US', {
    maximumFractionDigits: maxDecimals,
  });
}

/**
 * Formats a frequency/bandwidth value with scaled unit (e.g., 13 kHz, 500 Hz).
 */
export function formatScaledBandwidth(hz: number): string {
  const {unit, divisor} = getFrequencyScale(Math.abs(hz));
  const scaled = hz / divisor;
  return `${formatNumericValue(scaled, scaled >= 100 ? 1 : 2)} ${unit}`;
}

/**
 * Exact discrete roll-off factor values required for Step 4 visualization graphs.
 */
export const STEP4_ROLL_OFF_VALUES = [0, 0.25, 0.5, 0.75, 1] as const;

export interface Step4DataPoint {
  alpha: number;
  bpskBandwidthHz: number;
  qpskBandwidthHz: number;
  activeBandwidthHz: number;
  bpskSpectralEfficiency: number;
  qpskSpectralEfficiency: number;
  activeSpectralEfficiency: number;
}

/**
 * Calculates Spectral Efficiency explicitly as:
 *   Spectral Efficiency = Bit Rate / Bandwidth (bps/Hz)
 */
export function calculateSpectralEfficiencyFromBandwidth(
  bitRateBps: number,
  bandwidthHz: number,
): number {
  if (!Number.isFinite(bitRateBps) || !Number.isFinite(bandwidthHz) || bandwidthHz <= 0) {
    return 0;
  }
  return bitRateBps / bandwidthHz;
}

/**
 * Generates Step 4 chart points for alpha = [0, 0.25, 0.5, 0.75, 1] using
 * B = (1 + alpha) * Rs and Spectral Efficiency = Rb / B.
 */
export function generateStep4VisualizationData(
  bitRateBps: number,
  activeModulation: ModulationScheme,
): Step4DataPoint[] {
  const safeBitRate = Math.max(0, Number.isFinite(bitRateBps) ? bitRateBps : 0);
  const bpskRs = calculateSymbolRate(safeBitRate, 'BPSK');
  const qpskRs = calculateSymbolRate(safeBitRate, 'QPSK');

  return STEP4_ROLL_OFF_VALUES.map((alpha) => {
    const bpskBandwidthHz = calculateBandwidth(bpskRs, alpha);
    const qpskBandwidthHz = calculateBandwidth(qpskRs, alpha);
    const activeRs = calculateSymbolRate(safeBitRate, activeModulation);
    const activeBandwidthHz = calculateBandwidth(activeRs, alpha);

    const bpskSpectralEfficiency = calculateSpectralEfficiencyFromBandwidth(
      safeBitRate,
      bpskBandwidthHz,
    );
    const qpskSpectralEfficiency = calculateSpectralEfficiencyFromBandwidth(
      safeBitRate,
      qpskBandwidthHz,
    );
    const activeSpectralEfficiency = calculateSpectralEfficiencyFromBandwidth(
      safeBitRate,
      activeBandwidthHz,
    );

    return {
      alpha,
      bpskBandwidthHz,
      qpskBandwidthHz,
      activeBandwidthHz,
      bpskSpectralEfficiency,
      qpskSpectralEfficiency,
      activeSpectralEfficiency,
    };
  });
}

