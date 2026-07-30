import { useState } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AppShell, PageId } from '@/components/AppShell';
import AuthPage from '@/pages/AuthPage';
import Dashboard from '@/pages/Dashboard';
import PromisesPage from '@/pages/PromisesPage';
import CarbonXRay from '@/pages/CarbonXRay';
import EmployeeApp from '@/pages/EmployeeApp';
import LoopShare from '@/pages/LoopShare';
import SettingsPage from '@/pages/SettingsPage';
import { Leaf } from 'lucide-react';

function AppContent() {
  const { user, profile, loading } = useAuth();
  const [page, setPage] = useState<PageId>('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="flex items-center gap-3 text-forest-700">
          <Leaf className="w-6 h-6 animate-pulse" />
          <span className="font-serif text-lg">Loading EcoLedger…</span>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <AuthPage />;
  }

  // Role-based default page
  const role = profile.role;
  const effectivePage: PageId = (() => {
    if (page === 'dashboard' && role === 'employee') return 'employee';
    if (page === 'dashboard' && role === 'external_buyer') return 'loopshare';
    return page;
  })();

  return (
    <AppShell current={effectivePage} onNavigate={setPage}>
      {effectivePage === 'dashboard' && <Dashboard />}
      {effectivePage === 'promises' && <PromisesPage />}
      {effectivePage === 'carbon' && <CarbonXRay />}
      {effectivePage === 'employee' && <EmployeeApp />}
      {effectivePage === 'loopshare' && <LoopShare />}
      {effectivePage === 'settings' && <SettingsPage />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
