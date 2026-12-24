import {useMemo, useState} from 'react';
import {Sidebar} from './components/layout/Sidebar';
import {TopHeader} from './components/layout/TopHeader';
import {ChannelSection} from './components/sections/ChannelSection';
import {ModulationSection} from './components/sections/ModulationSection';
import {OverviewSection} from './components/sections/OverviewSection';
import {PerformanceSection} from './components/sections/PerformanceSection';
import {PulseShapingSection} from './components/sections/PulseShapingSection';
import {ReceiverSection} from './components/sections/ReceiverSection';
import type {
  BerSweepSummary,
  ModulationScheme,
  ModulationSummary,
  ReceiverSummary,
  SectionId,
  UnitNoisePair,
} from './types/simulator';
import {applyAwgnChannel, generateUnitNoisePairs} from './utils/awgn';
import {calculateBerFromBits, runBerSweepSimulation} from './utils/ber';
import {
  ensureEvenBitsForQPSK,
  generateRandomBits,
  modulateBits,
} from './utils/modulation';
import {demodulateReceivedSamples} from './utils/receiver';

const DEFAULT_BIT_LENGTH = 16;
const DEFAULT_SNR_DB = 8;
const DEFAULT_SWEEP_BITS = 10000;

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('overview');
  const [modulation, setModulation] = useState<ModulationScheme>('BPSK');
  const [rollOff, setRollOff] = useState<number>(0.3);
  const [bitRateBps, setBitRateBps] = useState<number>(10000);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [bitLength, setBitLength] = useState<number>(DEFAULT_BIT_LENGTH);
  const [bits, setBits] = useState<number[]>(() =>
    generateRandomBits(DEFAULT_BIT_LENGTH, 'BPSK'),
  );
  const [modulationResult, setModulationResult] =
    useState<ModulationSummary | null>(() => modulateBits(bits, 'BPSK'));
  const [pendingModulation, setPendingModulation] = useState<boolean>(false);
  const [adjustmentNote, setAdjustmentNote] = useState<string | null>(null);

  // Step 6: AWGN Channel state
  const [snrDb, setSnrDb] = useState<number>(DEFAULT_SNR_DB);
  const [unitNoisePairs, setUnitNoisePairs] = useState<UnitNoisePair[]>(() =>
    generateUnitNoisePairs(DEFAULT_BIT_LENGTH),
  );

  const awgnResult = useMemo(() => {
    if (!modulationResult || modulationResult.symbols.length === 0) {
      return null;
    }
    return applyAwgnChannel(
      modulationResult.symbols,
      modulation,
      snrDb,
      unitNoisePairs,
    );
  }, [modulationResult, modulation, snrDb, unitNoisePairs]);

  // Step 7: Receiver & Demodulation state
  const [receiverResult, setReceiverResult] = useState<ReceiverSummary | null>(
    () =>
      awgnResult
        ? demodulateReceivedSamples(awgnResult.samples, 'BPSK', DEFAULT_SNR_DB)
        : null,
  );
  const [receiverStale, setReceiverStale] = useState<boolean>(false);

  // Step 8: BER calculation & multi-SNR sweep state
  const [bitsPerSweepPoint, setBitsPerSweepPoint] =
    useState<number>(DEFAULT_SWEEP_BITS);
  const [berSweep, setBerSweep] = useState<BerSweepSummary>(() =>
    runBerSweepSimulation(DEFAULT_SWEEP_BITS, 1),
  );

  const currentBer = useMemo(() => {
    if (!receiverResult) {
      return null;
    }
    return calculateBerFromBits(
      receiverResult.transmittedBits,
      receiverResult.recoveredBits,
    );
  }, [receiverResult]);

  const handleNavigate = (section: SectionId) => {
    setActiveSection(section);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleSelectModulation = (scheme: ModulationScheme) => {
    setModulation(scheme);
    setReceiverStale(true);
    if (bits.length === 0) {
      setModulationResult(null);
      setPendingModulation(false);
      setAdjustmentNote(null);
      setUnitNoisePairs([]);
      setReceiverResult(null);
      setReceiverStale(false);
      return;
    }

    if (scheme === 'QPSK') {
      const {bits: evenBits, padded} = ensureEvenBitsForQPSK(bits);
      const nextResult = modulateBits(evenBits, scheme);
      const nextNoise = generateUnitNoisePairs(nextResult.symbolCount);
      setBits(evenBits);
      setModulationResult(nextResult);
      setUnitNoisePairs(nextNoise);
      setPendingModulation(false);
      setAdjustmentNote(
        padded
          ? 'Added 1 random bit to maintain an even length for QPSK.'
          : null,
      );
    } else {
      const nextResult = modulateBits(bits, scheme);
      const nextNoise = generateUnitNoisePairs(nextResult.symbolCount);
      setModulationResult(nextResult);
      setUnitNoisePairs(nextNoise);
      setPendingModulation(false);
      setAdjustmentNote(null);
    }
  };

  const handleChangeBitLength = (length: number) => {
    const safeLength =
      modulation === 'QPSK' && length % 2 !== 0 ? length + 1 : length;
    const freshBits = generateRandomBits(safeLength, modulation);
    const nextResult = modulateBits(freshBits, modulation);
    setBitLength(safeLength);
    setBits(freshBits);
    setModulationResult(nextResult);
    setUnitNoisePairs(generateUnitNoisePairs(nextResult.symbolCount));
    setPendingModulation(false);
    setReceiverStale(true);
    setAdjustmentNote(
      `Generated ${freshBits.length} random bits for ${modulation}.`,
    );
  };

  const handleGenerateBits = () => {
    const freshBits = generateRandomBits(bitLength, modulation);
    const nextResult = modulateBits(freshBits, modulation);
    setBits(freshBits);
    setModulationResult(nextResult);
    setUnitNoisePairs(generateUnitNoisePairs(nextResult.symbolCount));
    setPendingModulation(false);
    setReceiverStale(true);
    setAdjustmentNote(
      `Generated ${freshBits.length} new random bits and updated ${modulation} symbols.`,
    );
  };

  const handleToggleBit = (index: number) => {
    setBits((prev) => prev.map((b, i) => (i === index ? (b === 0 ? 1 : 0) : b)));
    setPendingModulation(true);
    setReceiverStale(true);
    setAdjustmentNote(null);
  };

  const handleModulate = () => {
    if (bits.length === 0) {
      return;
    }
    const effectiveBits =
      modulation === 'QPSK' ? ensureEvenBitsForQPSK(bits) : {bits, padded: false};
    setBits(effectiveBits.bits);
    const result = modulateBits(effectiveBits.bits, modulation);
    setModulationResult(result);
    if (unitNoisePairs.length !== result.symbolCount) {
      setUnitNoisePairs(generateUnitNoisePairs(result.symbolCount));
    }
    setPendingModulation(false);
    setReceiverStale(true);
    setAdjustmentNote(
      effectiveBits.padded
        ? `Added 1 random bit for even length and modulated ${result.symbolCount} QPSK symbols.`
        : `Modulated ${result.bitCount} bits into ${result.symbolCount} ${modulation} symbols.`,
    );
  };

  const handleResetModulation = () => {
    setBits([]);
    setModulationResult(null);
    setUnitNoisePairs([]);
    setReceiverResult(null);
    setReceiverStale(false);
    setPendingModulation(false);
    setAdjustmentNote(null);
  };

  const handleChangeSnrDb = (nextSnr: number) => {
    setSnrDb(nextSnr);
    if (receiverResult) {
      setReceiverStale(true);
    }
  };

  const handleRegenerateNoise = () => {
    const count = modulationResult?.symbolCount ?? 0;
    setUnitNoisePairs(generateUnitNoisePairs(count));
    if (receiverResult) {
      setReceiverStale(true);
    }
  };

  const handleDemodulateReceiver = () => {
    if (!awgnResult || awgnResult.samples.length === 0) {
      setReceiverResult(null);
      setReceiverStale(false);
      return;
    }
    setReceiverResult(
      demodulateReceivedSamples(awgnResult.samples, modulation, snrDb),
    );
    setReceiverStale(false);
  };

  const handleGenerateAndAnalyze = () => {
    const freshBits = generateRandomBits(bitLength, modulation);
    const nextMod = modulateBits(freshBits, modulation);
    const freshNoise = generateUnitNoisePairs(nextMod.symbolCount);
    const nextChannel = applyAwgnChannel(
      nextMod.symbols,
      modulation,
      snrDb,
      freshNoise,
    );
    const nextReceiver = demodulateReceivedSamples(
      nextChannel.samples,
      modulation,
      snrDb,
    );
    setBits(freshBits);
    setModulationResult(nextMod);
    setUnitNoisePairs(freshNoise);
    setReceiverResult(nextReceiver);
    setPendingModulation(false);
    setReceiverStale(false);
    setAdjustmentNote(
      `Generated ${freshBits.length} new random bits and demodulated ${nextReceiver.recoveredBitCount} bits.`,
    );
  };

  const handleChangeBitsPerSweepPoint = (count: number) => {
    setBitsPerSweepPoint(count);
    setBerSweep((prev) => runBerSweepSimulation(count, prev.runCount + 1));
  };

  const handleRunBerSimulation = () => {
    setBerSweep((prev) =>
      runBerSweepSimulation(bitsPerSweepPoint, prev.runCount + 1),
    );
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'overview':
        return (
          <OverviewSection
            modulation={modulation}
            rollOff={rollOff}
            snrDb={snrDb}
            onNavigate={handleNavigate}
          />
        );
      case 'modulation':
        return (
          <ModulationSection
            modulation={modulation}
            rollOff={rollOff}
            bitLength={bitLength}
            bits={bits}
            modulationResult={modulationResult}
            pendingModulation={pendingModulation}
            adjustmentNote={adjustmentNote}
            onSelectModulation={handleSelectModulation}
            onChangeBitLength={handleChangeBitLength}
            onToggleBit={handleToggleBit}
            onGenerateBits={handleGenerateBits}
            onModulate={handleModulate}
            onReset={handleResetModulation}
            onNavigate={handleNavigate}
          />
        );
      case 'pulse-shaping':
        return (
          <PulseShapingSection
            modulation={modulation}
            rollOff={rollOff}
            bitRateBps={bitRateBps}
            onChangeRollOff={setRollOff}
            onChangeBitRate={setBitRateBps}
            onSelectModulation={handleSelectModulation}
          />
        );
      case 'channel':
        return (
          <ChannelSection
            modulation={modulation}
            snrDb={snrDb}
            bitLength={bitLength}
            awgnResult={awgnResult}
            onSelectModulation={handleSelectModulation}
            onChangeSnrDb={handleChangeSnrDb}
            onRegenerateNoise={handleRegenerateNoise}
            onChangeBitLength={handleChangeBitLength}
            onGenerateBits={handleGenerateBits}
          />
        );
      case 'receiver':
        return (
          <ReceiverSection
            modulation={modulation}
            snrDb={snrDb}
            awgnResult={awgnResult}
            receiverResult={receiverResult}
            receiverStale={receiverStale}
            onSelectModulation={handleSelectModulation}
            onChangeSnrDb={handleChangeSnrDb}
            onRegenerateNoise={handleRegenerateNoise}
            onGenerateBits={handleGenerateBits}
            onDemodulate={handleDemodulateReceiver}
          />
        );
      case 'performance':
        return (
          <PerformanceSection
            modulation={modulation}
            receiverResult={receiverResult}
            currentBer={currentBer}
            receiverStale={receiverStale}
            bitsPerSweepPoint={bitsPerSweepPoint}
            berSweep={berSweep}
            onChangeBitsPerSweepPoint={handleChangeBitsPerSweepPoint}
            onRunBerSimulation={handleRunBerSimulation}
            onGenerateAndAnalyze={handleGenerateAndAnalyze}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleNavigate}
        modulation={modulation}
        rollOff={rollOff}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          activeSection={activeSection}
          modulation={modulation}
          rollOff={rollOff}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={handleNavigate}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8">
          {renderSection()}
        </main>

        <footer className="border-t border-line bg-surface/60 px-4 py-4 text-xs text-ink-subtle sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span>Digital Communication Simulator – Group 6</span>
            <span>Stage 8 · Performance analysis &amp; BER evaluation</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
