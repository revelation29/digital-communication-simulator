import {MODULATION_SPECS} from '../data/communicationConcepts';
import type {
  ModulatedSymbol,
  ModulationScheme,
  ModulationSummary,
} from '../types/simulator';

const INV_SQRT2 = 1 / Math.SQRT2;
const INV_SQRT10 = 1 / Math.sqrt(10);

const QPSK_MAP: Record<
  string,
  {i: number; q: number; phaseDeg: number; exactLabel: string}
> = {
  '00': {
    i: INV_SQRT2,
    q: INV_SQRT2,
    phaseDeg: 45,
    exactLabel: '(+1 + j)/√2',
  },
  '01': {
    i: -INV_SQRT2,
    q: INV_SQRT2,
    phaseDeg: 135,
    exactLabel: '(-1 + j)/√2',
  },
  '11': {
    i: -INV_SQRT2,
    q: -INV_SQRT2,
    phaseDeg: 225,
    exactLabel: '(-1 - j)/√2',
  },
  '10': {
    i: INV_SQRT2,
    q: -INV_SQRT2,
    phaseDeg: 315,
    exactLabel: '(+1 - j)/√2',
  },
};

const PSK8_MAP: Record<
  string,
  {i: number; q: number; phaseDeg: number; exactLabel: string}
> = {
  '000': {i: 1, q: 0, phaseDeg: 0, exactLabel: '+1'},
  '001': {
    i: INV_SQRT2,
    q: INV_SQRT2,
    phaseDeg: 45,
    exactLabel: '(+1 + j)/√2',
  },
  '011': {i: 0, q: 1, phaseDeg: 90, exactLabel: '+j'},
  '010': {
    i: -INV_SQRT2,
    q: INV_SQRT2,
    phaseDeg: 135,
    exactLabel: '(-1 + j)/√2',
  },
  '110': {i: -1, q: 0, phaseDeg: 180, exactLabel: '-1'},
  '111': {
    i: -INV_SQRT2,
    q: -INV_SQRT2,
    phaseDeg: 225,
    exactLabel: '(-1 - j)/√2',
  },
  '101': {i: 0, q: -1, phaseDeg: 270, exactLabel: '-j'},
  '100': {
    i: INV_SQRT2,
    q: -INV_SQRT2,
    phaseDeg: 315,
    exactLabel: '(+1 - j)/√2',
  },
};

const QAM16_AXIS_LEVELS: Record<string, {raw: number; norm: number; label: string}> = {
  '00': {raw: -3, norm: -3 * INV_SQRT10, label: '-3'},
  '01': {raw: -1, norm: -1 * INV_SQRT10, label: '-1'},
  '11': {raw: 1, norm: 1 * INV_SQRT10, label: '+1'},
  '10': {raw: 3, norm: 3 * INV_SQRT10, label: '+3'},
};

/**
 * Returns bits per symbol (k) for each supported modulation scheme.
 */
export function getSchemeBitsPerSymbol(scheme: ModulationScheme): number {
  return MODULATION_SPECS[scheme].bitsPerSymbol;
}

/**
 * Generates an unbiased random binary array using Math.random().
 * Rounds length up so it is always evenly divisible by bits per symbol (k).
 */
export function generateRandomBits(
  requestedLength: number,
  scheme: ModulationScheme,
): number[] {
  const k = getSchemeBitsPerSymbol(scheme);
  const safeLength = Math.max(k, Math.min(96, Math.floor(requestedLength)));
  const remainder = safeLength % k;
  const finalLength = remainder === 0 ? safeLength : safeLength + (k - remainder);

  const bits: number[] = [];
  for (let idx = 0; idx < finalLength; idx++) {
    bits.push(Math.random() < 0.5 ? 0 : 1);
  }
  return bits;
}

/**
 * Pads an existing bit array with random bits when length is not divisible by k,
 * ensuring zero incomplete symbol groups.
 */
export function alignBitsForScheme(
  bits: number[],
  scheme: ModulationScheme,
): {bits: number[]; paddedCount: number} {
  if (bits.length === 0) {
    return {bits, paddedCount: 0};
  }
  const k = getSchemeBitsPerSymbol(scheme);
  const remainder = bits.length % k;
  if (remainder === 0) {
    return {bits, paddedCount: 0};
  }
  const paddedCount = k - remainder;
  const extraBits = Array.from({length: paddedCount}, () =>
    Math.random() < 0.5 ? 0 : 1,
  );
  return {bits: [...bits, ...extraBits], paddedCount};
}

/**
 * Backward-compatible helper for even-length QPSK checks.
 */
export function ensureEvenBitsForQPSK(bits: number[]): {
  bits: number[];
  padded: boolean;
} {
  const aligned = alignBitsForScheme(bits, 'QPSK');
  return {bits: aligned.bits, padded: aligned.paddedCount > 0};
}

/**
 * Formats a numeric I/Q coordinate with explicit sign for readability.
 */
export function formatSigned(value: number, decimals = 3): string {
  const fixed = Math.abs(value).toFixed(decimals);
  return value < 0 ? `-${fixed}` : `+${fixed}`;
}

/**
 * Formats a complex symbol a + jb into clean engineering notation.
 */
export function formatComplexSymbol(i: number, q: number): string {
  if (Math.abs(q) < 1e-9) {
    return i >= 0 ? '+1' : '-1';
  }
  const re = formatSigned(i, 3);
  const imSign = q >= 0 ? '+' : '-';
  const im = Math.abs(q).toFixed(3);
  return `${re} ${imSign} j${im}`;
}

/**
 * BPSK modulation: Bit 0 -> +1 (0°), Bit 1 -> -1 (180°).
 */
export function modulateBPSK(bits: number[]): ModulatedSymbol[] {
  return bits.map((bit, index) => {
    const i = bit === 0 ? 1 : -1;
    const q = 0;
    const phaseDeg = bit === 0 ? 0 : 180;
    return {
      index: index + 1,
      bits: String(bit),
      i,
      q,
      phaseDeg,
      complexLabel: i > 0 ? '+1' : '-1',
      exactLabel: i > 0 ? '+1' : '-1',
    };
  });
}

/**
 * Gray-coded normalized QPSK modulation (Es = 1).
 */
export function modulateQPSK(bits: number[]): {
  symbols: ModulatedSymbol[];
  bitPairs: string[];
} {
  const symbols: ModulatedSymbol[] = [];
  const bitPairs: string[] = [];

  const usable = bits.length - (bits.length % 2);
  for (let pos = 0; pos < usable; pos += 2) {
    const pair = `${bits[pos]}${bits[pos + 1]}`;
    const mapped = QPSK_MAP[pair];
    if (!mapped) {
      continue;
    }
    bitPairs.push(pair);
    symbols.push({
      index: pos / 2 + 1,
      bits: pair,
      i: mapped.i,
      q: mapped.q,
      phaseDeg: mapped.phaseDeg,
      complexLabel: formatComplexSymbol(mapped.i, mapped.q),
      exactLabel: mapped.exactLabel,
    });
  }

  return {symbols, bitPairs};
}

/**
 * Gray-coded normalized 8-PSK modulation (k = 3, unit circle Es = 1).
 */
export function modulate8PSK(bits: number[]): {
  symbols: ModulatedSymbol[];
  bitGroups: string[];
} {
  const symbols: ModulatedSymbol[] = [];
  const bitGroups: string[] = [];

  const usable = bits.length - (bits.length % 3);
  for (let pos = 0; pos < usable; pos += 3) {
    const group = `${bits[pos]}${bits[pos + 1]}${bits[pos + 2]}`;
    const mapped = PSK8_MAP[group];
    if (!mapped) {
      continue;
    }
    bitGroups.push(group);
    symbols.push({
      index: pos / 3 + 1,
      bits: group,
      i: mapped.i,
      q: mapped.q,
      phaseDeg: mapped.phaseDeg,
      complexLabel: formatComplexSymbol(mapped.i, mapped.q),
      exactLabel: mapped.exactLabel,
    });
  }

  return {symbols, bitGroups};
}

/**
 * Gray-coded normalized 16-QAM modulation (k = 4, scaled by 1/sqrt(10), Es = 1).
 * Bit assignment: first 2 bits encode I-axis, last 2 bits encode Q-axis.
 * Gray PAM-4 map: 00 -> -3, 01 -> -1, 11 -> +1, 10 -> +3.
 */
export function modulate16QAM(bits: number[]): {
  symbols: ModulatedSymbol[];
  bitGroups: string[];
} {
  const symbols: ModulatedSymbol[] = [];
  const bitGroups: string[] = [];

  const usable = bits.length - (bits.length % 4);
  for (let pos = 0; pos < usable; pos += 4) {
    const iBits = `${bits[pos]}${bits[pos + 1]}`;
    const qBits = `${bits[pos + 2]}${bits[pos + 3]}`;
    const iMap = QAM16_AXIS_LEVELS[iBits];
    const qMap = QAM16_AXIS_LEVELS[qBits];
    if (!iMap || !qMap) {
      continue;
    }
    const group = `${iBits}${qBits}`;
    const angle = (Math.atan2(qMap.norm, iMap.norm) * 180) / Math.PI;
    const phaseDeg = Math.round(angle < 0 ? angle + 360 : angle);
    const qSign = qMap.raw >= 0 ? '+' : '-';

    bitGroups.push(group);
    symbols.push({
      index: pos / 4 + 1,
      bits: group,
      i: iMap.norm,
      q: qMap.norm,
      phaseDeg,
      complexLabel: formatComplexSymbol(iMap.norm, qMap.norm),
      exactLabel: `(${iMap.label} ${qSign} j${Math.abs(qMap.raw)})/√10`,
    });
  }

  return {symbols, bitGroups};
}

/**
 * Counts occurrences of each constellation state within a modulated symbol list.
 */
export function countSymbolStates(
  symbols: ModulatedSymbol[],
  scheme: ModulationScheme,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const pt of MODULATION_SPECS[scheme].constellationPoints) {
    counts[pt.bits] = 0;
  }
  for (const sym of symbols) {
    counts[sym.bits] = (counts[sym.bits] ?? 0) + 1;
  }
  return counts;
}

/**
 * Runs complete BPSK, QPSK, 8-PSK, or 16-QAM modulation and returns metrics.
 */
export function modulateBits(
  bits: number[],
  scheme: ModulationScheme,
): ModulationSummary {
  if (scheme === 'BPSK') {
    const symbols = modulateBPSK(bits);
    return {
      scheme,
      bitsPerSymbol: 1,
      bitCount: bits.length,
      symbolCount: symbols.length,
      symbols,
      bitPairs: [],
      symbolCounts: countSymbolStates(symbols, scheme),
    };
  }

  if (scheme === 'QPSK') {
    const {symbols, bitPairs} = modulateQPSK(bits);
    return {
      scheme,
      bitsPerSymbol: 2,
      bitCount: bits.length - (bits.length % 2),
      symbolCount: symbols.length,
      symbols,
      bitPairs,
      symbolCounts: countSymbolStates(symbols, scheme),
    };
  }

  if (scheme === '8-PSK') {
    const {symbols, bitGroups} = modulate8PSK(bits);
    return {
      scheme,
      bitsPerSymbol: 3,
      bitCount: bits.length - (bits.length % 3),
      symbolCount: symbols.length,
      symbols,
      bitPairs: bitGroups,
      symbolCounts: countSymbolStates(symbols, scheme),
    };
  }

  const {symbols, bitGroups} = modulate16QAM(bits);
  return {
    scheme,
    bitsPerSymbol: 4,
    bitCount: bits.length - (bits.length % 4),
    symbolCount: symbols.length,
    symbols,
    bitPairs: bitGroups,
    symbolCounts: countSymbolStates(symbols, scheme),
  };
}
