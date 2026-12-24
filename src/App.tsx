import {useState} from 'react';
import {Sidebar} from './components/layout/Sidebar';
import {TopHeader} from './components/layout/TopHeader';
import {ModulationSection} from './components/sections/ModulationSection';
import {OverviewSection} from './components/sections/OverviewSection';
import {PlannedModuleSection} from './components/sections/PlannedModuleSection';
import {PulseShapingSection} from './components/sections/PulseShapingSection';
import {PLANNED_MODULES} from './data/communicationConcepts';
import type {
  ModulationScheme,
  ModulationSummary,
  SectionId,
} from './types/simulator';
import {
  ensureEvenBitsForQPSK,
  generateRandomBits,
  modulateBits,
} from './utils/modulation';

const DEFAULT_BIT_LENGTH = 16;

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

  const handleNavigate = (section: SectionId) => {
    setActiveSection(section);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleSelectModulation = (scheme: ModulationScheme) => {
    setModulation(scheme);
    if (bits.length === 0) {
      setModulationResult(null);
      setPendingModulation(false);
      setAdjustmentNote(null);
      return;
    }

    if (scheme === 'QPSK') {
      const {bits: evenBits, padded} = ensureEvenBitsForQPSK(bits);
      setBits(evenBits);
      setModulationResult(modulateBits(evenBits, scheme));
      setPendingModulation(false);
      setAdjustmentNote(
        padded
          ? 'Added 1 random bit to maintain an even length for QPSK.'
          : null,
      );
    } else {
      setModulationResult(modulateBits(bits, scheme));
      setPendingModulation(false);
      setAdjustmentNote(null);
    }
  };

  const handleChangeBitLength = (length: number) => {
    const safeLength =
      modulation === 'QPSK' && length % 2 !== 0 ? length + 1 : length;
    const freshBits = generateRandomBits(safeLength, modulation);
    setBitLength(safeLength);
    setBits(freshBits);
    setModulationResult(modulateBits(freshBits, modulation));
    setPendingModulation(false);
    setAdjustmentNote(
      `Generated ${freshBits.length} random bits for ${modulation}.`,
    );
  };

  const handleGenerateBits = () => {
    const freshBits = generateRandomBits(bitLength, modulation);
    setBits(freshBits);
    setModulationResult(modulateBits(freshBits, modulation));
    setPendingModulation(false);
    setAdjustmentNote(
      `Generated ${freshBits.length} new random bits and updated ${modulation} symbols.`,
    );
  };

  const handleToggleBit = (index: number) => {
    setBits((prev) => prev.map((b, i) => (i === index ? (b === 0 ? 1 : 0) : b)));
    setPendingModulation(true);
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
    setPendingModulation(false);
    setAdjustmentNote(
      effectiveBits.padded
        ? `Added 1 random bit for even length and modulated ${result.symbolCount} QPSK symbols.`
        : `Modulated ${result.bitCount} bits into ${result.symbolCount} ${modulation} symbols.`,
    );
  };

  const handleResetModulation = () => {
    setBits([]);
    setModulationResult(null);
    setPendingModulation(false);
    setAdjustmentNote(null);
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'overview':
        return (
          <OverviewSection
            modulation={modulation}
            rollOff={rollOff}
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
      case 'receiver':
      case 'performance':
        return (
          <PlannedModuleSection
            spec={PLANNED_MODULES[activeSection]}
            modulation={modulation}
            rollOff={rollOff}
            onNavigate={handleNavigate}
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
            <span>Stage 3 · Pulse shaping &amp; bandwidth calculation</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
