'use client';

import { useState, useEffect } from 'react';
import { Sidebar } from '@/components/dashboard/sidebar';
import { TopBar } from '@/components/dashboard/top-bar';
import { AIAssistant } from '@/components/ai/ai-assistant';
import { ThemeProvider, useTheme } from '@/contexts/theme-context';
import { usePathname, useRouter } from 'next/navigation';
import { HqSidebar } from '@/components/hq/hq-sidebar';
import { HqTopBar } from '@/components/hq/hq-top-bar';
import { ProjectSwitcher } from '@/components/hq/project-switcher';
import { useViewMode, useHqTheme, isHqPath } from '@/components/hq/mode-switch';
import { CompanyFrame } from '@/components/hq/company-frame';
import { GrowthFrame } from '@/components/hq/growth-frame';
import { isCompanyPath, isGrowthPath, HQ_REDIRECTS } from '@/components/hq/nav';
import { hqSans, hqSerif } from '@/components/hq/fonts';
import '@/components/hq/hq-skin.css';

function AppLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { theme } = useTheme();
  // Classic / HQ switch (top bar). Classic mode shows the classic sidebar
  // exactly as it was; HQ mode shows the HQ sidebar on every page.
  const hqMode = useViewMode() === 'hq';
  const hqTheme = useHqTheme();
  const pathname = usePathname() || '';
  const hqNative = isHqPath(pathname);
  // HQ shows every company page under one header with a tab row.
  const companyPage = hqMode && isCompanyPath(pathname);
  const growthPage = hqMode && isGrowthPath(pathname);
  // Pages HQ replaced send you to their new home. Classic keeps them.
  const router = useRouter();
  useEffect(() => {
    if (hqMode && HQ_REDIRECTS[pathname]) router.replace(HQ_REDIRECTS[pathname]);
  }, [hqMode, pathname, router]);

  // Close sidebar on resize to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Theme classes
  const themeClasses = {
    dark: 'bg-[#0A0A0A] text-white',
    light: 'bg-[#F5F5DC] text-slate-900',
    blue: 'bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white',
  };

  return (
    <div className={hqMode
      ? `hq-skin ${hqTheme === 'dark' ? 'hq-dark' : 'hq-light'} ${hqSans.variable} ${hqSerif.variable} flex min-h-screen`
      : `${theme} flex min-h-screen ${themeClasses[theme]}`}>
      {hqMode ? (
        <HqSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      ) : (
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      )}
      <div className={`flex-1 min-w-0 ${hqMode ? 'lg:ml-64' : 'lg:ml-60'}`}>
        {hqMode ? <HqTopBar onMenuToggle={() => setIsSidebarOpen(true)} /> : <TopBar onMenuToggle={() => setIsSidebarOpen(true)} />}
        <main className={hqMode ? `hq-page ${hqNative ? '' : 'hq-classic'} px-3 sm:px-5 lg:px-8 py-4 lg:py-6` : 'p-3 sm:p-4 lg:p-6'}>{companyPage ? <CompanyFrame>{children}</CompanyFrame> : growthPage ? <GrowthFrame>{children}</GrowthFrame> : children}</main>
        {hqMode && <ProjectSwitcher />}
      </div>

      {/* Floating AI Assistant Button */}
      {!showAIAssistant && (
        <button
          onClick={() => setShowAIAssistant(true)}
          className="fixed bottom-6 right-6 w-14 h-14 bg-blue-500 hover:bg-blue-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all z-40"
          aria-label="Open AI Assistant"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
            />
          </svg>
        </button>
      )}

      <AIAssistant isOpen={showAIAssistant} onClose={() => setShowAIAssistant(false)} />
    </div>
  );
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <AppLayoutContent>{children}</AppLayoutContent>
    </ThemeProvider>
  );
}
