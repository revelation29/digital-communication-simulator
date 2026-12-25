import type {
  ModulationScheme,
  ModulationSpec,
  NavigationItem,
  PlannedModuleSpec,
} from '../types/simulator';

export const MODULATION_SCHEMES: ModulationScheme[] = [
  'BPSK',
  'QPSK',
  '8-PSK',
  '16-QAM',
];

export const MODULATION_COLORS: Record<ModulationScheme, string> = {
  BPSK: '#1d4ed8',
  QPSK: '#0f766e',
  '8-PSK': '#b45309',
  '16-QAM': '#7e22ce',
};

const INV_SQRT2 = 1 / Math.SQRT2;
const INV_SQRT10 = 1 / Math.sqrt(10);

const QAM16_AXIS_GRAY: {bits: string; level: number; rawLabel: string}[] = [
  {bits: '00', level: -3 * INV_SQRT10, rawLabel: '-3/√10'},
  {bits: '01', level: -1 * INV_SQRT10, rawLabel: '-1/√10'},
  {bits: '11', level: 1 * INV_SQRT10, rawLabel: '+1/√10'},
  {bits: '10', level: 3 * INV_SQRT10, rawLabel: '+3/√10'},
];

const QAM16_POINTS = QAM16_AXIS_GRAY.flatMap((qAxis) =>
  QAM16_AXIS_GRAY.map((iAxis) => {
    const angle =
      (Math.atan2(qAxis.level, iAxis.level) * 180) / Math.PI;
    const deg = angle < 0 ? angle + 360 : angle;
    return {
      i: iAxis.level,
      q: qAxis.level,
      bits: `${iAxis.bits}${qAxis.bits}`,
      phase: `${Math.round(deg)}°`,
      inPhaseLabel: `${iAxis.rawLabel} (${iAxis.level >= 0 ? '+' : ''}${iAxis.level.toFixed(3)})`,
      quadratureLabel: `${qAxis.rawLabel} (${qAxis.level >= 0 ? '+' : ''}${qAxis.level.toFixed(3)})`,
    };
  }),
);

export const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    id: 'modulation',
    label: 'Modulation',
    stageNote: 'Interactive',
    available: true,
  },
  {
    id: 'pulse-shaping',
    label: 'Pulse Shaping',
    stageNote: 'Interactive',
    available: true,
  },
  {
    id: 'channel',
    label: 'Channel Simulation',
    stageNote: 'Interactive',
    available: true,
  },
  {
    id: 'receiver',
    label: 'Receiver',
    stageNote: 'Interactive',
    available: true,
  },
  {
    id: 'performance',
    label: 'Performance Analysis',
    stageNote: 'Interactive',
    available: true,
  },
  {
    id: 'fair-comparison',
    label: 'Fair Comparison',
    stageNote: 'Interactive',
    available: true,
  },
  {
    id: 'energy-cost',
    label: 'Energy & Cost Analysis',
    stageNote: 'Interactive',
    available: true,
  },
  {
    id: 'recommendation',
    label: 'Modulation Guide',
    stageNote: 'Interactive',
    available: true,
  },
];

export const MODULATION_SPECS: Record<ModulationScheme, ModulationSpec> = {
  BPSK: {
    id: 'BPSK',
    shortName: 'BPSK',
    fullName: 'Binary Phase-Shift Keying',
    bitsPerSymbol: 1,
    symbolRateFactor: 'Rs = Rb',
    phaseStates: '2 states (0°, 180°)',
    spectralEfficiencyNote: '1 bit/s/Hz (Nyquist ideal)',
    summary:
      'Maps each individual binary digit onto one of two antipodal carrier phases separated by 180 degrees along the in-phase axis.',
    advantages: [
      'Maximum noise immunity for a given energy per bit',
      'Simple coherent detection using a single I-axis threshold',
      'Well suited for low-SNR power-limited channels',
    ],
    tradeoffs: [
      'Requires twice the passband bandwidth of QPSK at equal bit rate',
      'Carries only 1 bit per transmitted symbol interval',
    ],
    constellationPoints: [
      {i: 1, q: 0, bits: '0', phase: '0°'},
      {i: -1, q: 0, bits: '1', phase: '180°'},
    ],
    bitMapping: [
      {bits: '0', inPhase: '+1.000', quadrature: '0.000', phaseDeg: '0°'},
      {bits: '1', inPhase: '-1.000', quadrature: '0.000', phaseDeg: '180°'},
    ],
  },
  QPSK: {
    id: 'QPSK',
    shortName: 'QPSK',
    fullName: 'Quadrature Phase-Shift Keying',
    bitsPerSymbol: 2,
    symbolRateFactor: 'Rs = Rb / 2',
    phaseStates: '4 states (45°, 135°, 225°, 315°)',
    spectralEfficiencyNote: '2 bits/s/Hz (Nyquist ideal)',
    summary:
      'Groups pairs of bits into symbols transmitted over orthogonal in-phase (I) and quadrature (Q) carrier components using Gray coding.',
    advantages: [
      'Doubles spectral efficiency compared with BPSK at equal bit rate',
      'Halves symbol rate and required channel bandwidth for a fixed Rb',
      'Preserves the same theoretical BER vs Eb/N0 curve as BPSK',
    ],
    tradeoffs: [
      'Requires both I and Q demodulation branches and tighter phase sync',
      'Greater phase transition sensitivity under channel distortion',
    ],
    constellationPoints: [
      {i: INV_SQRT2, q: INV_SQRT2, bits: '00', phase: '45°'},
      {i: -INV_SQRT2, q: INV_SQRT2, bits: '01', phase: '135°'},
      {i: -INV_SQRT2, q: -INV_SQRT2, bits: '11', phase: '225°'},
      {i: INV_SQRT2, q: -INV_SQRT2, bits: '10', phase: '315°'},
    ],
    bitMapping: [
      {
        bits: '00',
        inPhase: '+1/√2 (+0.707)',
        quadrature: '+1/√2 (+0.707)',
        phaseDeg: '45°',
      },
      {
        bits: '01',
        inPhase: '-1/√2 (-0.707)',
        quadrature: '+1/√2 (+0.707)',
        phaseDeg: '135°',
      },
      {
        bits: '11',
        inPhase: '-1/√2 (-0.707)',
        quadrature: '-1/√2 (-0.707)',
        phaseDeg: '225°',
      },
      {
        bits: '10',
        inPhase: '+1/√2 (+0.707)',
        quadrature: '-1/√2 (-0.707)',
        phaseDeg: '315°',
      },
    ],
  },
  '8-PSK': {
    id: '8-PSK',
    shortName: '8-PSK',
    fullName: '8-Phase-Shift Keying',
    bitsPerSymbol: 3,
    symbolRateFactor: 'Rs = Rb / 3',
    phaseStates: '8 states (45° spacing, Es = 1)',
    spectralEfficiencyNote: '3 bits/s/Hz (Nyquist ideal)',
    summary:
      'Maps 3-bit Gray-coded groups onto eight equally spaced points on the unit circle (Es = 1), increasing throughput per unit bandwidth.',
    advantages: [
      'Transmits 3 bits per symbol, cutting bandwidth to one-third of BPSK',
      'Constant envelope suits nonlinear RF power amplifiers',
      'Gray coding ensures adjacent phase errors flip only 1 bit',
    ],
    tradeoffs: [
      'Smaller angular distance (45°) requires higher SNR than QPSK',
      'More sensitive to phase noise and synchronization offsets',
    ],
    constellationPoints: [
      {i: 1, q: 0, bits: '000', phase: '0°'},
      {i: INV_SQRT2, q: INV_SQRT2, bits: '001', phase: '45°'},
      {i: 0, q: 1, bits: '011', phase: '90°'},
      {i: -INV_SQRT2, q: INV_SQRT2, bits: '010', phase: '135°'},
      {i: -1, q: 0, bits: '110', phase: '180°'},
      {i: -INV_SQRT2, q: -INV_SQRT2, bits: '111', phase: '225°'},
      {i: 0, q: -1, bits: '101', phase: '270°'},
      {i: INV_SQRT2, q: -INV_SQRT2, bits: '100', phase: '315°'},
    ],
    bitMapping: [
      {bits: '000', inPhase: '+1.000', quadrature: '0.000', phaseDeg: '0°'},
      {
        bits: '001',
        inPhase: '+1/√2 (+0.707)',
        quadrature: '+1/√2 (+0.707)',
        phaseDeg: '45°',
      },
      {bits: '011', inPhase: '0.000', quadrature: '+1.000', phaseDeg: '90°'},
      {
        bits: '010',
        inPhase: '-1/√2 (-0.707)',
        quadrature: '+1/√2 (+0.707)',
        phaseDeg: '135°',
      },
      {bits: '110', inPhase: '-1.000', quadrature: '0.000', phaseDeg: '180°'},
      {
        bits: '111',
        inPhase: '-1/√2 (-0.707)',
        quadrature: '-1/√2 (-0.707)',
        phaseDeg: '225°',
      },
      {bits: '101', inPhase: '0.000', quadrature: '-1.000', phaseDeg: '270°'},
      {
        bits: '100',
        inPhase: '+1/√2 (+0.707)',
        quadrature: '-1/√2 (-0.707)',
        phaseDeg: '315°',
      },
    ],
  },
  '16-QAM': {
    id: '16-QAM',
    shortName: '16-QAM',
    fullName: '16-Quadrature Amplitude Modulation',
    bitsPerSymbol: 4,
    symbolRateFactor: 'Rs = Rb / 4',
    phaseStates: '16 states (4×4 Gray grid, Es = 1)',
    spectralEfficiencyNote: '4 bits/s/Hz (Nyquist ideal)',
    summary:
      'Combines amplitude and phase modulation on a 4×4 Gray-coded grid scaled by 1/√10 so average symbol energy equals 1.',
    advantages: [
      'Carries 4 bits per symbol — four times BPSK Nyquist efficiency',
      'Independent Gray coding on I and Q minimizes bit errors per symbol error',
      'Better Euclidean distance than 16-PSK at identical average energy',
    ],
    tradeoffs: [
      'Non-constant envelope requires linear power amplification',
      'Needs significantly higher SNR than BPSK, QPSK, and 8-PSK',
    ],
    constellationPoints: QAM16_POINTS.map(({i, q, bits, phase}) => ({
      i,
      q,
      bits,
      phase,
    })),
    bitMapping: QAM16_POINTS.map(
      ({bits, inPhaseLabel, quadratureLabel, phase}) => ({
        bits,
        inPhase: inPhaseLabel,
        quadrature: quadratureLabel,
        phaseDeg: phase,
      }),
    ),
  },
};

export const ROLL_OFF_PRESETS = [
  {value: 0, label: '0.0', description: 'Ideal Nyquist (min BW)'},
  {value: 0.2, label: '0.2', description: 'Tight roll-off'},
  {value: 0.3, label: '0.3', description: 'Satellite / cellular'},
  {value: 0.5, label: '0.5', description: 'Balanced ISI'},
  {value: 0.8, label: '0.8', description: 'Wide transition'},
  {value: 1, label: '1.0', description: 'Full raised cosine'},
];

export const BIT_RATE_PRESETS = [
  {value: 1000, label: '1 kbps'},
  {value: 10000, label: '10 kbps'},
  {value: 100000, label: '100 kbps'},
  {value: 1000000, label: '1 Mbps'},
];

export const PLANNED_MODULES: Record<'performance', PlannedModuleSpec> = {
  performance: {
    id: 'performance',
    title: 'Performance Analysis',
    stageLabel: 'Interactive',
    subtitle: 'BER evaluation across BPSK, QPSK, 8-PSK, and 16-QAM',
    description:
      'Compares measured bit error rates across SNR values from 0 to 18 dB for all four modulation schemes.',
    plannedInputs: [],
    plannedOutputs: [],
    keyFormula: {
      label: 'Bit Error Rate',
      expression: 'BER = Incorrect Bits / Total Transmitted Bits',
      explanation: 'Measured directly from transmitted and recovered bits.',
    },
  },
};
