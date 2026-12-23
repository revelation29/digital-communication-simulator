import type {
  ModulatedSymbol,
  ModulationScheme,
  ModulationSummary,
} from '../types/simulator';

const INV_SQRT2 = 1 / Math.SQRT2;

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

/**
 * Generates an unbiased random binary array using Math.random().
 * Ensures an even number of bits when QPSK is selected.
 */
export function generateRandomBits(
  requestedLength: number,
  scheme: ModulationScheme,
): number[] {
  const safeLength = Math.max(2, Math.min(64, Math.floor(requestedLength)));
  const finalLength =
    scheme === 'QPSK' && safeLength % 2 !== 0 ? safeLength + 1 : safeLength;

  const bits: number[] = [];
  for (let idx = 0; idx < finalLength; idx++) {
    bits.push(Math.random() < 0.5 ? 0 : 1);
  }
  return bits;
}

/**
 * Pads an existing bit array with one random bit if QPSK requires an even count.
 */
export function ensureEvenBitsForQPSK(bits: number[]): {
  bits: number[];
  padded: boolean;
} {
  if (bits.length === 0 || bits.length % 2 === 0) {
    return {bits, padded: false};
  }
  const extraBit = Math.random() < 0.5 ? 0 : 1;
  return {bits: [...bits, extraBit], padded: true};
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
 * Actual BPSK modulation:
 *   Bit 0 -> +1 (0°)
 *   Bit 1 -> -1 (180°)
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
 * Actual Gray-coded normalized QPSK modulation:
 *   00 -> (+1 + j)/√2
 *   01 -> (-1 + j)/√2
 *   11 -> (-1 - j)/√2
 *   10 -> (+1 - j)/√2
 */
export function modulateQPSK(bits: number[]): {
  symbols: ModulatedSymbol[];
  bitPairs: string[];
} {
  const symbols: ModulatedSymbol[] = [];
  const bitPairs: string[] = [];

  const evenLength = bits.length - (bits.length % 2);
  for (let pos = 0; pos < evenLength; pos += 2) {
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
 * Counts occurrences of each constellation state within a modulated symbol list.
 */
export function countSymbolStates(
  symbols: ModulatedSymbol[],
  scheme: ModulationScheme,
): Record<string, number> {
  const counts: Record<string, number> =
    scheme === 'BPSK'
      ? {'0': 0, '1': 0}
      : {'00': 0, '01': 0, '11': 0, '10': 0};

  for (const sym of symbols) {
    counts[sym.bits] = (counts[sym.bits] ?? 0) + 1;
  }
  return counts;
}

/**
 * Runs complete BPSK or QPSK modulation and returns structured metrics.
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

  const {symbols, bitPairs} = modulateQPSK(bits);
  return {
    scheme,
    bitsPerSymbol: 2,
    bitCount: evenSafeBitCount(bits.length),
    symbolCount: symbols.length,
    symbols,
    bitPairs,
    symbolCounts: countSymbolStates(symbols, scheme),
  };
}

function evenSafeBitCount(length: number): number {
  return length - (length % 2);
}
