import { useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { HeroSection } from '../components/HeroSection';
import { LocationSection } from '../components/LocationSection';
import { VideoShowcaseSection } from '../components/VideoShowcaseSection';
import { ReadyRegisterSection } from '../components/ReadyRegisterSection';
import type { WorkshopId } from '../types/workshop';

export function HomePage() {
  const [activeSection, setActiveSection] = useState('hero');
  const [preselectedWorkshop, setPreselectedWorkshop] = useState<WorkshopId | null>(null);
  const [openFormSignal, setOpenFormSignal] = useState(0);

  useEffect(() => {
    const ids = ['hero', 'location', 'workshops', 'register'];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { threshold: [0.35, 0.6] },
    );

    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleSelectWorkshopToRegister = (workshopId: WorkshopId) => {
    setPreselectedWorkshop(workshopId);
    setOpenFormSignal((n) => n + 1);
    document.getElementById('register')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen w-full bg-[#22090E] text-[#F5EEE8]">
      <Navbar activeSection={activeSection} />
      <main>
        <HeroSection />
        <LocationSection />
        <VideoShowcaseSection onSelectWorkshopToRegister={handleSelectWorkshopToRegister} />
        <ReadyRegisterSection
          preselectedWorkshop={preselectedWorkshop}
          forceOpenFormSignal={openFormSignal}
        />
      </main>
    </div>
  );
}
