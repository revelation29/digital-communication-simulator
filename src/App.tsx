import {useState} from 'react';
import {Sidebar} from './components/layout/Sidebar';
import {TopHeader} from './components/layout/TopHeader';
import {ModulationSection} from './components/sections/ModulationSection';
import {OverviewSection} from './components/sections/OverviewSection';
import {PlannedModuleSection} from './components/sections/PlannedModuleSection';
import {PulseShapingSection} from './components/sections/PulseShapingSection';
import {PLANNED_MODULES} from './data/communicationConcepts';
import type {ModulationScheme, SectionId} from './types/simulator';

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('overview');
  const [modulation, setModulation] = useState<ModulationScheme>('BPSK');
  const [rollOff, setRollOff] = useState<number>(0.35);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const handleNavigate = (section: SectionId) => {
    setActiveSection(section);
    window.scrollTo({top: 0, behavior: 'smooth'});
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
            onSelectModulation={setModulation}
            onNavigate={handleNavigate}
          />
        );
      case 'pulse-shaping':
        return (
          <PulseShapingSection
            modulation={modulation}
            rollOff={rollOff}
            onChangeRollOff={setRollOff}
            onSelectModulation={setModulation}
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
            <span>Stage 1 · Interface &amp; parameter configuration</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
