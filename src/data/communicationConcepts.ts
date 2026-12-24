import type {
  ModulationScheme,
  ModulationSpec,
  NavigationItem,
  PlannedModuleSpec,
} from '../types/simulator';

export const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    stageNote: 'Project brief',
    available: true,
  },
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
    stageNote: 'Planned',
    available: false,
  },
  {
    id: 'receiver',
    label: 'Receiver',
    stageNote: 'Planned',
    available: false,
  },
  {
    id: 'performance',
    label: 'Performance Analysis',
    stageNote: 'Planned',
    available: false,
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
      {i: 0.7071, q: 0.7071, bits: '00', phase: '45°'},
      {i: -0.7071, q: 0.7071, bits: '01', phase: '135°'},
      {i: -0.7071, q: -0.7071, bits: '11', phase: '225°'},
      {i: 0.7071, q: -0.7071, bits: '10', phase: '315°'},
    ],
    bitMapping: [
      {bits: '00', inPhase: '+1/√2 (+0.707)', quadrature: '+1/√2 (+0.707)', phaseDeg: '45°'},
      {bits: '01', inPhase: '-1/√2 (-0.707)', quadrature: '+1/√2 (+0.707)', phaseDeg: '135°'},
      {bits: '11', inPhase: '-1/√2 (-0.707)', quadrature: '-1/√2 (-0.707)', phaseDeg: '225°'},
      {bits: '10', inPhase: '+1/√2 (+0.707)', quadrature: '-1/√2 (-0.707)', phaseDeg: '315°'},
    ],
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

export const PLANNED_MODULES: Record<
  'channel' | 'receiver' | 'performance',
  PlannedModuleSpec
> = {
  channel: {
    id: 'channel',
    title: 'Channel Simulation',
    stageLabel: 'Planned for Stage 2',
    subtitle: 'Additive White Gaussian Noise (AWGN) & signal impairment model',
    description:
      'In the next development stage, this module will accept the pulse-shaped baseband waveform from the transmitter, inject calibrated Gaussian noise controlled by Eb/N0, and display noisy waveforms alongside constellation scatter.',
    plannedInputs: [
      {
        name: 'Eb/N0 Ratio',
        unit: 'dB',
        detail: 'Controls energy-per-bit to noise power spectral density.',
      },
      {
        name: 'Sample Rate',
        unit: 'samples / symbol',
        detail: 'Oversampling factor used to construct continuous-time pulses.',
      },
      {
        name: 'Random Seed',
        unit: 'integer',
        detail: 'Allows repeatable noise realizations across BPSK and QPSK tests.',
      },
    ],
    plannedOutputs: [
      {
        name: 'Noisy Time-Domain Signal',
        detail: 'Overlay of clean transmitted pulse train and AWGN-corrupted samples.',
      },
      {
        name: 'Received PSD Estimate',
        detail: 'Welch periodogram comparing signal lobes against the noise floor.',
      },
    ],
    keyFormula: {
      label: 'Complex Baseband AWGN Model',
      expression: 'r(t) = s(t) + n(t),   σ² = N₀ / 2 per dimension',
      explanation:
        'Noise variance scales inversely with the selected Eb/N0 and bits per symbol (k = 1 for BPSK, k = 2 for QPSK).',
    },
  },
  receiver: {
    id: 'receiver',
    title: 'Receiver',
    stageLabel: 'Planned for Stage 3',
    subtitle: 'Matched filtering, symbol timing recovery & hard decision demapping',
    description:
      'This stage will complete the end-to-end transceiver chain by applying a matched Root Raised-Cosine filter, down-sampling at optimal symbol instants, displaying the eye diagram, and decoding received symbols back to binary bits.',
    plannedInputs: [
      {
        name: 'Matched Filter Span',
        unit: 'symbols',
        detail: 'Truncated impulse response length matching the transmit RRC filter.',
      },
      {
        name: 'Sampling Phase Offset',
        unit: '% of Ts',
        detail: 'Optional timing jitter control to observe inter-symbol interference.',
      },
      {
        name: 'Decision Threshold',
        unit: 'I / Q axes',
        detail: 'Zero-crossing boundaries separating antipodal or quadrant symbols.',
      },
    ],
    plannedOutputs: [
      {
        name: 'Eye Diagram',
        detail: 'Overlaid symbol traces highlighting vertical opening vs roll-off α.',
      },
      {
        name: 'Recovered Constellation',
        detail: 'Sampled symbol cloud relative to ideal reference coordinates.',
      },
      {
        name: 'Demapped Bitstream Comparison',
        detail: 'Visual mismatch table comparing transmitted and detected bits.',
      },
    ],
    keyFormula: {
      label: 'Cascaded Matched Filter Response',
      expression: 'H_RC(f) = H_RRC(f) · H_RRC*(f) = |H_RRC(f)|²',
      explanation:
        'Combining transmitter and receiver Root Raised-Cosine filters satisfies the Nyquist ISI criterion at sampling instants t = nTs.',
    },
  },
  performance: {
    id: 'performance',
    title: 'Performance Analysis',
    stageLabel: 'Planned for Stage 4',
    subtitle: 'Bandwidth comparison, spectral efficiency & BER evaluation',
    description:
      'The final stage will aggregate simulation sweeps across roll-off factors from 0 to 1, comparing theoretical versus measured Bit Error Rate (BER) and quantifying exact passband bandwidth savings between BPSK and QPSK.',
    plannedInputs: [
      {
        name: 'Eb/N0 Sweep Range',
        unit: 'dB',
        detail: 'Start, stop, and step intervals for Monte Carlo BER curves.',
      },
      {
        name: 'Roll-Off Comparison Set',
        unit: 'α values',
        detail: 'Multiple α selections overlaid to inspect bandwidth expansion.',
      },
      {
        name: 'Trial Bit Count',
        unit: 'bits',
        detail: 'Number of simulated bits per operating point for confidence intervals.',
      },
    ],
    plannedOutputs: [
      {
        name: 'BER vs Eb/N0 Plot',
        detail: 'Logarithmic curves comparing simulated points with analytical Q(√(2Eb/N0)).',
      },
      {
        name: 'Bandwidth vs Roll-Off Table',
        detail: 'Direct comparison of null-to-null bandwidth and spectral efficiency.',
      },
      {
        name: 'Exportable Lab Report Data',
        detail: 'CSV export of sweep measurements for Group 6 documentation.',
      },
    ],
    keyFormula: {
      label: 'Theoretical Coherent BER (Gray-Coded)',
      expression: 'P_b = Q( √(2 E_b / N₀) ) = ½ erfc( √(E_b / N₀) )',
      explanation:
        'Both BPSK and Gray-coded QPSK share the same bit error probability expression as a function of Eb/N0.',
    },
  },
};
