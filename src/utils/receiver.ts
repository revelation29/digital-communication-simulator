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
 * Demodulates actual noisy received symbols from the AWGN channel output.
 * Does NOT calculate BER (reserved for Step 8).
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
      scheme === 'QPSK'
        ? demodulateQpskValue(sample.rxI, sample.rxQ)
        : demodulateBpskValue(sample.rxI);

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
