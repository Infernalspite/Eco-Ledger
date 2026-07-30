import { ReactNode, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Leaf, LayoutDashboard, FileText, BarChart3, Users, Recycle, Settings, LogOut, Menu, X } from 'lucide-react';
import type { Role } from '@/types';

export type PageId = 'dashboard' | 'promises' | 'carbon' | 'employee' | 'loopshare' | 'settings';

interface NavItem {
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'finance', 'hr'] },
  { id: 'promises', label: 'Promises & Debt', icon: FileText, roles: ['admin', 'finance'] },
  { id: 'carbon', label: 'Carbon X-Ray', icon: BarChart3, roles: ['admin', 'finance'] },
  { id: 'employee', label: 'My Actions', icon: Users, roles: ['employee', 'admin', 'hr'] },
  { id: 'loopshare', label: 'LoopShare', icon: Recycle, roles: ['admin', 'finance', 'employee', 'hr', 'external_buyer'] },
  { id: 'settings', label: 'Settings & Privacy', icon: Settings, roles: ['admin', 'finance', 'hr'] },
];

interface AppShellProps {
  current: PageId;
  onNavigate: (page: PageId) => void;
  children: ReactNode;
}

export function AppShell({ current, onNavigate, children }: AppShellProps) {
  const { profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = profile?.role ?? 'employee';
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  const handleNav = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-cream flex">
      {/* Sidebar */}
      <aside className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-forest-900 text-forest-100 flex flex-col transition-transform duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-5 border-b border-forest-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Leaf className="w-6 h-6 text-forest-300" />
            <span className="font-serif text-lg font-semibold text-white">EcoLedger</span>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 rounded hover:bg-forest-800 text-forest-200"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = current === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? 'bg-forest-700 text-white'
                    : 'text-forest-200 hover:bg-forest-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-forest-800">
          <div className="px-3 py-2 mb-1">
            <div className="text-sm font-medium text-white truncate">{profile?.full_name}</div>
            <div className="text-xs text-forest-300 capitalize">{role.replace('_', ' ')}</div>
          </div>
          <button
            onClick={() => signOut()}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-forest-200 hover:bg-forest-800 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile header */}
        <header className="lg:hidden flex items-center justify-between bg-forest-900 text-white px-4 py-3 sticky top-0 z-20">
          <div className="flex items-center gap-2">
            <Leaf className="w-5 h-5 text-forest-300" />
            <span className="font-serif font-semibold">EcoLedger</span>
          </div>
          <button onClick={() => setMobileOpen(true)} className="p-1.5 rounded hover:bg-forest-800">
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-slate-900">{title}</h1>
        {subtitle && <p className="text-slate-500 text-sm mt-1">{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
