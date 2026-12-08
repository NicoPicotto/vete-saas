import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { AppSidebar } from './AppSidebar';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { useClinica } from '@/hooks/useClinica';
import { SubscriptionBanner } from './SubscriptionBanner';
import { AyudaButton, TourManager } from '@/components/tour/TourManager';

const root = document.documentElement;

const HEX6_RE = /^#[0-9A-Fa-f]{6}$/;

function applyColor(variable: string, value?: string) {
  if (value && HEX6_RE.test(value)) {
    root.style.setProperty(variable, value);
  } else {
    root.style.removeProperty(variable);
  }
}

export default function AppLayout() {
  const navigate = useNavigate();
  const { data: clinica, isLoading } = useClinica();

  useEffect(() => {
    if (!isLoading && clinica && !clinica.onboardingCompletado) {
      navigate('/onboarding', { replace: true });
    }
  }, [clinica, isLoading, navigate]);

  useEffect(() => {
    if (!clinica) return;
    // colorPrimario → botones y active states
    applyColor('--primary', clinica.colorPrimario);
  }, [clinica]);

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <main className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center h-14 px-4 border-b gap-2">
            <SidebarTrigger />
            <div className="flex-1" />
            <AyudaButton />
          </header>
          <SubscriptionBanner />
          <div className="flex-1 overflow-y-auto p-6">
            <Outlet />
          </div>
          <TourManager />
        </main>
      </div>
    </SidebarProvider>
  );
}
