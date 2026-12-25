import {MODULATION_SCHEMES} from '../data/communicationConcepts';
import type {ModulationScheme} from '../types/simulator';
import {
  calculateSpectralEfficiency,
  getBitsPerSymbol,
  normalizeRollOff,
} from './pulseShaping';
import {
  calculateTheoreticalBer,
  calculateTheoreticalSer,
  ebN0DbToEsN0Db,
  ebN0DbToLinear,
} from './theoretical';

export interface SameEbN0Row {
  scheme: ModulationScheme;
  k: number;
  ebN0Db: number;
  esN0Db: number;
  ber: number;
  berExact: boolean;
  ser: number;
  serExact: boolean;
  spectralEfficiency: number;
  relativeBerToBpsk: number;
}

export interface SameBandwidthRow {
  scheme: ModulationScheme;
  k: number;
  bandwidthHz: number;
  rollOff: number;
  symbolRate: number;
  bitRateBps: number;
  spectralEfficiency: number;
  ebN0Db: number;
  esN0Db: number;
  ber: number;
  berExact: boolean;
  ser: number;
  serExact: boolean;
  rateMultiplierVsBpsk: number;
}

export interface TargetBerRow {
  scheme: ModulationScheme;
  k: number;
  targetBer: number;
  requiredEbN0Db: number | null;
  requiredEbN0Linear: number | null;
  requiredEsN0Db: number | null;
  penaltyVsBpskDb: number | null;
  achievedBer: number | null;
  correspondingSer: number | null;
  berExact: boolean;
  status: 'ok' | 'invalid-target' | 'out-of-range';
}

/**
 * Mode 1: Compare BPSK, QPSK, 8-PSK, and 16-QAM at the exact same Eb/N0 (dB).
 * Uses the existing theoretical BER/SER functions and current roll-off factor.
 */
export function computeSameEbN0Comparison(
  ebN0Db: number,
  rollOff: number,
): SameEbN0Row[] {
  const safeEbN0 = Number.isFinite(ebN0Db) ? Math.min(24, Math.max(-5, ebN0Db)) : 6;
  const safeAlpha = normalizeRollOff(rollOff);
  const bpskBer = calculateTheoreticalBer(safeEbN0, 'BPSK').value;

  return MODULATION_SCHEMES.map((scheme) => {
    const k = getBitsPerSymbol(scheme);
    const berRes = calculateTheoreticalBer(safeEbN0, scheme);
    const serRes = calculateTheoreticalSer(safeEbN0, scheme);

    return {
      scheme,
      k,
      ebN0Db: safeEbN0,
      esN0Db: ebN0DbToEsN0Db(safeEbN0, scheme),
      ber: berRes.value,
      berExact: berRes.isExact,
      ser: serRes.value,
      serExact: serRes.isExact,
      spectralEfficiency: calculateSpectralEfficiency(scheme, safeAlpha),
      relativeBerToBpsk: bpskBer > 0 ? berRes.value / bpskBer : 1,
    };
  });
}

/**
 * Mode 2: Compare achievable bit rates under a fixed channel bandwidth B and
 * roll-off factor alpha:
 *   Rs = B / (1 + alpha)
 *   Rb = Rs * log2(M) = Rs * k
 * Also evaluates theoretical BER and SER at the selected Eb/N0.
 */
export function computeSameBandwidthComparison(
  bandwidthHz: number,
  rollOff: number,
  ebN0Db: number,
): SameBandwidthRow[] {
  const safeBw =
    Number.isFinite(bandwidthHz) && bandwidthHz > 0 ? bandwidthHz : 0;
  const safeAlpha = normalizeRollOff(rollOff);
  const safeEbN0 = Number.isFinite(ebN0Db) ? Math.min(24, Math.max(-5, ebN0Db)) : 6;
  const maxSymbolRate = safeBw > 0 ? safeBw / (1 + safeAlpha) : 0;

  return MODULATION_SCHEMES.map((scheme) => {
    const k = getBitsPerSymbol(scheme);
    const bitRateBps = maxSymbolRate * k;
    const berRes = calculateTheoreticalBer(safeEbN0, scheme);
    const serRes = calculateTheoreticalSer(safeEbN0, scheme);

    return {
      scheme,
      k,
      bandwidthHz: safeBw,
      rollOff: safeAlpha,
      symbolRate: maxSymbolRate,
      bitRateBps,
      spectralEfficiency: safeBw > 0 ? bitRateBps / safeBw : 0,
      ebN0Db: safeEbN0,
      esN0Db: ebN0DbToEsN0Db(safeEbN0, scheme),
      ber: berRes.value,
      berExact: berRes.isExact,
      ser: serRes.value,
      serExact: serRes.isExact,
      rateMultiplierVsBpsk: k,
    };
  });
}

/**
 * Solves Pb(Eb/N0) = targetBer using bisection over [-15, 35] dB.
 * Because theoretical BER formulas are strictly decreasing in Eb/N0,
 * 80 bisection steps converge to machine precision (~1e-12 dB).
 */
export function solveRequiredEbN0Db(
  scheme: ModulationScheme,
  targetBer: number,
): {ebN0Db: number | null; status: 'ok' | 'invalid-target' | 'out-of-range'} {
  if (!Number.isFinite(targetBer) || targetBer <= 0 || targetBer >= 0.5) {
    return {ebN0Db: null, status: 'invalid-target'};
  }

  let low = -15;
  let high = 35;
  const berAtLow = calculateTheoreticalBer(low, scheme).value;
  const berAtHigh = calculateTheoreticalBer(high, scheme).value;

  if (targetBer > berAtLow || targetBer < berAtHigh) {
    return {ebN0Db: null, status: 'out-of-range'};
  }

  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (low + high);
    const berMid = calculateTheoreticalBer(mid, scheme).value;
    if (berMid > targetBer) {
      low = mid;
    } else {
      high = mid;
    }
    if (Math.abs(high - low) < 1e-10) {
      break;
    }
  }

  return {ebN0Db: 0.5 * (low + high), status: 'ok'};
}

/**
 * Mode 3: Compare required Eb/N0 (dB and linear) to hit an identical target BER
 * across BPSK, QPSK, 8-PSK, and 16-QAM.
 */
export function computeTargetBerComparison(targetBer: number): TargetBerRow[] {
  const bpskSolved = solveRequiredEbN0Db('BPSK', targetBer);
  const bpskDb = bpskSolved.ebN0Db;

  return MODULATION_SCHEMES.map((scheme) => {
    const k = getBitsPerSymbol(scheme);
    const solved = solveRequiredEbN0Db(scheme, targetBer);
    const sampleMeta = calculateTheoreticalBer(6, scheme);

    if (solved.status !== 'ok' || solved.ebN0Db === null) {
      return {
        scheme,
        k,
        targetBer,
        requiredEbN0Db: null,
        requiredEbN0Linear: null,
        requiredEsN0Db: null,
        penaltyVsBpskDb: null,
        achievedBer: null,
        correspondingSer: null,
        berExact: sampleMeta.isExact,
        status: solved.status,
      };
    }

    const reqDb = solved.ebN0Db;
    const reqLinear = ebN0DbToLinear(reqDb);
    const reqEsDb = ebN0DbToEsN0Db(reqDb, scheme);
    const achievedBer = calculateTheoreticalBer(reqDb, scheme).value;
    const correspondingSer = calculateTheoreticalSer(reqDb, scheme).value;

    return {
      scheme,
      k,
      targetBer,
      requiredEbN0Db: reqDb,
      requiredEbN0Linear: reqLinear,
      requiredEsN0Db: reqEsDb,
      penaltyVsBpskDb: bpskDb !== null ? reqDb - bpskDb : null,
      achievedBer,
      correspondingSer,
      berExact: sampleMeta.isExact,
      status: 'ok',
    };
  });
}

export const TARGET_BER_PRESETS = [
  {label: '10⁻²', value: 1e-2},
  {label: '10⁻³', value: 1e-3},
  {label: '10⁻⁴', value: 1e-4},
  {label: '10⁻⁵', value: 1e-5},
  {label: '10⁻⁶', value: 1e-6},
];

export const BANDWIDTH_PRESETS = [
  {label: '1 kHz', value: 1000},
  {label: '10 kHz', value: 10000},
  {label: '100 kHz', value: 100000},
  {label: '1 MHz', value: 1000000},
];
