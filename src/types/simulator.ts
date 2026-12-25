export type SectionId =
  | 'modulation'
  | 'pulse-shaping'
  | 'channel'
  | 'receiver'
  | 'performance'
  | 'fair-comparison'
  | 'energy-cost'
  | 'recommendation';

export type ModulationScheme = 'BPSK' | 'QPSK' | '8-PSK' | '16-QAM';

export interface NavigationItem {
  id: SectionId;
  label: string;
  stageNote: string;
  available: boolean;
}

export interface ModulationSpec {
  id: ModulationScheme;
  shortName: string;
  fullName: string;
  bitsPerSymbol: number;
  symbolRateFactor: string;
  phaseStates: string;
  spectralEfficiencyNote: string;
  summary: string;
  advantages: string[];
  tradeoffs: string[];
  constellationPoints: {
    i: number;
    q: number;
    bits: string;
    phase: string;
  }[];
  bitMapping: {
    bits: string;
    inPhase: string;
    quadrature: string;
    phaseDeg: string;
  }[];
}

export interface PlannedModuleSpec {
  id: 'performance';
  title: string;
  stageLabel: string;
  subtitle: string;
  description: string;
  plannedInputs: {
    name: string;
    unit: string;
    detail: string;
  }[];
  plannedOutputs: {
    name: string;
    detail: string;
  }[];
  keyFormula: {
    label: string;
    expression: string;
    explanation: string;
  };
}

export interface ModulatedSymbol {
  index: number;
  bits: string;
  i: number;
  q: number;
  phaseDeg: number;
  complexLabel: string;
  exactLabel: string;
}

export interface ModulationSummary {
  scheme: ModulationScheme;
  bitsPerSymbol: number;
  bitCount: number;
  symbolCount: number;
  symbols: ModulatedSymbol[];
  bitPairs: string[];
  symbolCounts: Record<string, number>;
}

export interface UnitNoisePair {
  zI: number;
  zQ: number;
}

export interface AwgnSymbolSample {
  index: number;
  bits: string;
  txI: number;
  txQ: number;
  noiseI: number;
  noiseQ: number;
  rxI: number;
  rxQ: number;
  noiseMagnitude: number;
}

export interface AwgnChannelSummary {
  scheme: ModulationScheme;
  snrDb: number;
  snrLinear: number;
  noisePowerN0: number;
  noiseStdDevPerAxis: number;
  measuredMeanNoisePower: number;
  samples: AwgnSymbolSample[];
}

export interface DemodulatedSymbol {
  index: number;
  rxI: number;
  rxQ: number;
  transmittedBits: string;
  recoveredBits: string;
  decisionRegion: string;
  hasDifference: boolean;
}

export interface ReceiverBitComparison {
  bitIndex: number;
  transmitted: number;
  recovered: number;
  differs: boolean;
}

export interface ReceiverSummary {
  scheme: ModulationScheme;
  snrDb: number;
  transmittedBits: number[];
  recoveredBits: number[];
  transmittedBitCount: number;
  recoveredBitCount: number;
  bitComparisons: ReceiverBitComparison[];
  symbols: DemodulatedSymbol[];
}

export interface BerMetrics {
  totalBits: number;
  correctBits: number;
  incorrectBits: number;
  ber: number;
  berPercent: number;
  errorPositions: number[];
}

export interface BerSweepPoint {
  snrDb: number;
  bpskTotalBits: number;
  bpskCorrectBits: number;
  bpskIncorrectBits: number;
  bpskBer: number;
  bpskBerPercent: number;
  qpskTotalBits: number;
  qpskCorrectBits: number;
  qpskIncorrectBits: number;
  qpskBer: number;
  qpskBerPercent: number;
  psk8TotalBits: number;
  psk8CorrectBits: number;
  psk8IncorrectBits: number;
  psk8Ber: number;
  psk8BerPercent: number;
  qam16TotalBits: number;
  qam16CorrectBits: number;
  qam16IncorrectBits: number;
  qam16Ber: number;
  qam16BerPercent: number;
}

export interface BerSweepSummary {
  bitsPerPoint: number;
  snrValues: number[];
  points: BerSweepPoint[];
  runCount: number;
}

export interface TheoreticalMetricResult {
  value: number;
  isExact: boolean;
  formulaLabel: string;
}

export interface EbN0SchemeSimResult {
  esN0Db: number;
  esN0Linear: number;
  totalBits: number;
  incorrectBits: number;
  ber: number;
  totalSymbols: number;
  incorrectSymbols: number;
  ser: number;
  theoreticalBer: number;
  theoreticalSer: number;
}

export interface EbN0SweepPoint {
  ebN0Db: number;
  ebN0Linear: number;
  results: Record<ModulationScheme, EbN0SchemeSimResult>;
}

export interface EbN0SweepSummary {
  bitsPerPoint: number;
  ebN0Values: number[];
  points: EbN0SweepPoint[];
  runCount: number;
}

