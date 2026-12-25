import {MODULATION_SCHEMES} from '../data/communicationConcepts';
import type {ModulationScheme} from '../types/simulator';
import {solveRequiredEbN0Db} from './fairComparison';
import {
  calculateBandwidth,
  calculateSymbolRate,
  getBitsPerSymbol,
  normalizeRollOff,
} from './pulseShaping';
import {calculateTheoreticalBer, ebN0DbToLinear} from './theoretical';

export const DEFAULT_MONTHLY_COST_ETB_PER_KHZ = 80;
export const DEFAULT_AVAILABLE_BANDWIDTH_KHZ = 25;

export const ENERGY_TARGET_BER_PRESETS = [
  {label: '10⁻²', value: 1e-2},
  {label: '10⁻³', value: 1e-3},
  {label: '10⁻⁴', value: 1e-4},
  {label: '10⁻⁵', value: 1e-5},
] as const;

export interface EnergyCostRow {
  scheme: ModulationScheme;
  bitsPerSymbol: number;
  targetBer: number;
  requiredEbN0Db: number | null;
  requiredEbN0Linear: number | null;
  relativeEnergy: number | null;
  berExact: boolean;
  berFormulaLabel: string;
  energyStatus: 'ok' | 'invalid-target' | 'out-of-range';
  symbolRateBaud: number;
  requiredBandwidthHz: number;
  requiredBandwidthKhz: number;
  fitsAvailableBandwidth: boolean | null;
  annualSpectrumCostEtb: number;
  monthlySpectrumCostEtb: number;
  savingsVsBpskEtb: number;
}

export interface EnergyCostAnalysis {
  targetBer: number;
  bitRateBps: number;
  rollOff: number;
  availableBandwidthKhz: number;
  monthlyCostPerKhzEtb: number;
  availableBandwidthAnnualCostEtb: number;
  lowestEnergyScheme: ModulationScheme | null;
  lowestRequiredEbN0Db: number | null;
  lowestCostScheme: ModulationScheme | null;
  rows: EnergyCostRow[];
  hasValidInputs: boolean;
}

function getBerFormulaLabel(scheme: ModulationScheme): string {
  switch (scheme) {
    case 'BPSK':
      return 'Exact: Q(√(2·Eb/N₀))';
    case 'QPSK':
      return 'Exact (Gray): Q(√(2·Eb/N₀))';
    case '8-PSK':
      return 'Approx. (Gray, high-SNR): (2/3)·Q(√(2·Es/N₀)·sin(π/8))';
    case '16-QAM':
      return 'Approx. (Gray): 0.75·Q(√(0.8·Eb/N₀))';
  }
}

/**
 * Computes annual spectrum cost in ETB:
 *   Annual spectrum cost = Bandwidth(kHz) × Monthly cost (ETB/kHz) × 12
 */
export function calculateAnnualSpectrumCost(
  bandwidthKhz: number,
  monthlyCostPerKhzEtb: number,
): number {
  if (
    !Number.isFinite(bandwidthKhz) ||
    bandwidthKhz < 0 ||
    !Number.isFinite(monthlyCostPerKhzEtb) ||
    monthlyCostPerKhzEtb < 0
  ) {
    return 0;
  }
  return bandwidthKhz * monthlyCostPerKhzEtb * 12;
}

/**
 * Runs complete Step 13 Energy Consumption and Spectrum Cost Analysis across
 * BPSK, QPSK, 8-PSK, and 16-QAM using existing theoretical BER and bandwidth helpers.
 */
export function computeEnergyCostAnalysis(params: {
  targetBer: number;
  bitRateBps: number;
  rollOff: number;
  availableBandwidthKhz: number;
  monthlyCostPerKhzEtb: number;
}): EnergyCostAnalysis {
  const {targetBer, bitRateBps, rollOff, availableBandwidthKhz, monthlyCostPerKhzEtb} =
    params;

  const safeAlpha = normalizeRollOff(rollOff);
  const safeBitRate = Number.isFinite(bitRateBps) && bitRateBps > 0 ? bitRateBps : 0;
  const safeAvailBwKhz =
    Number.isFinite(availableBandwidthKhz) && availableBandwidthKhz > 0
      ? availableBandwidthKhz
      : 0;
  const safeMonthlyCost =
    Number.isFinite(monthlyCostPerKhzEtb) && monthlyCostPerKhzEtb >= 0
      ? monthlyCostPerKhzEtb
      : 0;

  const energySolves = MODULATION_SCHEMES.map((scheme) => {
    const solved = solveRequiredEbN0Db(scheme, targetBer);
    const meta = calculateTheoreticalBer(6, scheme);
    const reqDb = solved.status === 'ok' ? solved.ebN0Db : null;
    const reqLinear = reqDb !== null ? ebN0DbToLinear(reqDb) : null;
    return {
      scheme,
      status: solved.status,
      reqDb,
      reqLinear,
      berExact: meta.isExact,
    };
  });

  // Identify lowest required Eb/N0 (linear) for relative energy normalization
  let lowestRequiredEbN0Db: number | null = null;
  let lowestLinear: number | null = null;
  let lowestEnergyScheme: ModulationScheme | null = null;

  for (const item of energySolves) {
    if (item.reqLinear !== null && item.reqDb !== null) {
      if (lowestLinear === null || item.reqLinear < lowestLinear) {
        lowestLinear = item.reqLinear;
        lowestRequiredEbN0Db = item.reqDb;
        lowestEnergyScheme = item.scheme;
      }
    }
  }

  const bpskRs = calculateSymbolRate(safeBitRate, 'BPSK');
  const bpskBwKhz = calculateBandwidth(bpskRs, safeAlpha) / 1000;
  const bpskAnnualCost = calculateAnnualSpectrumCost(bpskBwKhz, safeMonthlyCost);

  const rows: EnergyCostRow[] = MODULATION_SCHEMES.map((scheme, idx) => {
    const bitsPerSymbol = getBitsPerSymbol(scheme);
    const energy = energySolves[idx];
    const relativeEnergy =
      energy.reqLinear !== null && lowestLinear !== null && lowestLinear > 0
        ? energy.reqLinear / lowestLinear
        : null;

    const symbolRateBaud = calculateSymbolRate(safeBitRate, scheme);
    const requiredBandwidthHz = calculateBandwidth(symbolRateBaud, safeAlpha);
    const requiredBandwidthKhz = requiredBandwidthHz / 1000;
    const monthlySpectrumCostEtb = requiredBandwidthKhz * safeMonthlyCost;
    const annualSpectrumCostEtb = calculateAnnualSpectrumCost(
      requiredBandwidthKhz,
      safeMonthlyCost,
    );

    const fitsAvailableBandwidth =
      safeAvailBwKhz > 0 && safeBitRate > 0
        ? requiredBandwidthKhz <= safeAvailBwKhz + 1e-9
        : null;

    return {
      scheme,
      bitsPerSymbol,
      targetBer,
      requiredEbN0Db: energy.reqDb,
      requiredEbN0Linear: energy.reqLinear,
      relativeEnergy,
      berExact: energy.berExact,
      berFormulaLabel: getBerFormulaLabel(scheme),
      energyStatus: energy.status,
      symbolRateBaud,
      requiredBandwidthHz,
      requiredBandwidthKhz,
      fitsAvailableBandwidth,
      annualSpectrumCostEtb,
      monthlySpectrumCostEtb,
      savingsVsBpskEtb: bpskAnnualCost - annualSpectrumCostEtb,
    };
  });

  const lowestCostScheme =
    safeBitRate > 0 ? MODULATION_SCHEMES[MODULATION_SCHEMES.length - 1] : null;

  return {
    targetBer,
    bitRateBps: safeBitRate,
    rollOff: safeAlpha,
    availableBandwidthKhz: safeAvailBwKhz,
    monthlyCostPerKhzEtb: safeMonthlyCost,
    availableBandwidthAnnualCostEtb: calculateAnnualSpectrumCost(
      safeAvailBwKhz,
      safeMonthlyCost,
    ),
    lowestEnergyScheme,
    lowestRequiredEbN0Db,
    lowestCostScheme,
    rows,
    hasValidInputs:
      safeBitRate > 0 &&
      Number.isFinite(targetBer) &&
      targetBer > 0 &&
      targetBer < 0.5,
  };
}

export function formatEtb(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '—';
  return `${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ETB`;
}

export function formatKhz(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value >= 100) return `${value.toFixed(1)} kHz`;
  if (value >= 10) return `${value.toFixed(2)} kHz`;
  return `${value.toFixed(3)} kHz`;
}

export function formatBaud(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(3)} Mbaud`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2)} kbaud`;
  return `${value.toFixed(1)} baud`;
}
