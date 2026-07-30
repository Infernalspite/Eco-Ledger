import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Role, Company } from '@/types';
import { Leaf, Loader2, AlertCircle } from 'lucide-react';

const ROLES: { value: Role; label: string; desc: string }[] = [
  { value: 'admin', label: 'Admin / ESG Team', desc: 'Full visibility into company data, promises, and evidence.' },
  { value: 'finance', label: 'Finance / Purchasing', desc: 'View spending-linked emissions, approve LoopShare trades.' },
  { value: 'employee', label: 'Employee', desc: 'Log sustainable actions, earn points, view team stats.' },
  { value: 'hr', label: 'HR', desc: 'Manage point-redemption campaigns and engagement.' },
  { value: 'external_buyer', label: 'External Buyer', desc: 'Browse and purchase on the LoopShare marketplace.' },
];

export default function AuthPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<Role>('admin');
  const [companyId, setCompanyId] = useState('new');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('companies').select('*').order('name');
      if (data) setCompanies(data as Company[]);
    })();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    if (mode === 'signin') {
      const { error } = await signIn(email, password);
      if (error) setError(error);
    } else {
      if (companyId === 'new' && !companyName.trim()) {
        setError('Please enter a company name.');
        setBusy(false);
        return;
      }
      const { error } = await signUp(email, password, fullName, role, companyId, companyName, industry);
      if (error) setError(error);
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-forest-800 text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 20% 30%, #5d9572 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <Leaf className="w-7 h-7 text-forest-300" />
            <span className="font-serif text-xl font-semibold tracking-tight">EcoLedger</span>
          </div>
        </div>
        <div className="relative space-y-6">
          <h1 className="font-serif text-4xl leading-tight font-semibold">
            Promises become debt.<br />Action pays it down.
          </h1>
          <p className="text-forest-100 text-lg leading-relaxed max-w-md">
            Track corporate sustainability commitments as a live debt score that only decreases with verified evidence — reused materials, employee actions, and lower-carbon purchasing.
          </p>
          <div className="flex gap-8 pt-4">
            <div>
              <div className="font-serif text-3xl font-semibold">4</div>
              <div className="text-forest-200 text-sm">Connected modules</div>
            </div>
            <div>
              <div className="font-serif text-3xl font-semibold">100%</div>
              <div className="text-forest-200 text-sm">Audit-ready ledger</div>
            </div>
            <div>
              <div className="font-serif text-3xl font-semibold">RLS</div>
              <div className="text-forest-200 text-sm">Privacy-scoped</div>
            </div>
          </div>
        </div>
        <div className="relative text-forest-300 text-xs">
          Debt Engine · Carbon X-Ray · Engagement Layer · LoopShare
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-cream">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <Leaf className="w-7 h-7 text-forest-700" />
            <span className="font-serif text-xl font-semibold text-forest-800">EcoLedger</span>
          </div>

          <h2 className="font-serif text-2xl font-semibold text-slate-900 mb-1">
            {mode === 'signin' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            {mode === 'signin' ? 'Sign in to your EcoLedger workspace.' : 'Start tracking your sustainability debt.'}
          </p>

          {error && (
            <div className="flex items-start gap-2 p-3 mb-4 rounded-md bg-clay-50 border border-clay-200 text-clay-800 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="label">Full name</label>
                  <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Jane Doe" />
                </div>
                <div>
                  <label className="label">Role</label>
                  <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-500 mt-1">{ROLES.find((r) => r.value === role)?.desc}</p>
                </div>
                <div>
                  <label className="label">Company</label>
                  <select className="input" value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
                    <option value="new">+ Create new company</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                {companyId === 'new' && (
                  <>
                    <div>
                      <label className="label">Company name</label>
                      <input className="input" value={companyName} onChange={(e) => setCompanyName(e.target.value)} required placeholder="Acme Manufacturing" />
                    </div>
                    <div>
                      <label className="label">Industry (optional)</label>
                      <input className="input" value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Manufacturing" />
                    </div>
                  </>
                )}
              </>
            )}
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@company.com" />
            </div>
            <div>
              <label className="label">Password</label>
              <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} placeholder="••••••••" />
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
            <button
              onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(null); }}
              className="text-forest-700 font-medium hover:text-forest-800 underline"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
