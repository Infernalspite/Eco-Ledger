import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/AppShell';
import { LineChart } from '@/components/Charts';
import type { Promise as PromiseT, PromiseEvidence, ExpenseRecord } from '@/types';
import { TrendingDown, TrendingUp, FileText, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

const STATUS_STYLES: Record<string, { badge: string; icon: typeof Clock }> = {
  active: { badge: 'bg-forest-100 text-forest-700', icon: Clock },
  on_track: { badge: 'bg-forest-100 text-forest-700', icon: CheckCircle2 },
  overdue: { badge: 'bg-clay-100 text-clay-700', icon: AlertTriangle },
  fulfilled: { badge: 'bg-slate-100 text-slate-600', icon: CheckCircle2 },
  retired: { badge: 'bg-slate-100 text-slate-500', icon: Clock },
};

export default function Dashboard() {
  const { profile } = useAuth();
  const [promises, setPromises] = useState<PromiseT[]>([]);
  const [evidence, setEvidence] = useState<PromiseEvidence[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [narrative, setNarrative] = useState<string>('');
  const [loadingNarrative, setLoadingNarrative] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      const [pRes, eRes, expRes] = await Promise.all([
        supabase.from('promises').select('*').eq('company_id', profile.company_id).order('created_at', { ascending: false }),
        supabase.from('promise_evidence').select('*, promises!inner(company_id)').eq('promises.company_id', profile.company_id).order('created_at', { ascending: false }).limit(10),
        supabase.from('expense_records').select('*').eq('company_id', profile.company_id).order('date', { ascending: false }),
      ]);
      setPromises((pRes.data as PromiseT[]) || []);
      setEvidence((eRes.data as PromiseEvidence[]) || []);
      setExpenses((expRes.data as ExpenseRecord[]) || []);
      setLoading(false);
    })();
  }, [profile]);

  const totalDebt = promises.reduce((sum, p) => sum + Number(p.debt_score), 0);
  const totalBase = promises.reduce((sum, p) => sum + Number(p.base_debt), 0);
  const paidDown = totalBase - totalDebt;
  const paidPct = totalBase > 0 ? Math.round((paidDown / totalBase) * 100) : 0;
  const totalEmissions = expenses.reduce((sum, e) => sum + (Number(e.estimated_emissions_kg) || 0), 0);

  // Build debt trend (simulated monthly progression)
  const trendData = (() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
    const base = totalBase || 1000;
    return months.map((m, i) => ({
      label: m,
      value: Math.round(base - (paidDown * i) / 6 + (i === 6 ? 0 : base * 0.01 * i)),
    }));
  })();

  const generateNarrative = async () => {
    if (!profile) return;
    setLoadingNarrative(true);
    try {
      const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/debt-narrative`;
      const res = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          totalDebt,
          totalBase,
          paidPct,
          promiseCount: promises.length,
          evidenceCount: evidence.length,
          overdueCount: promises.filter((p) => p.status === 'overdue').length,
        }),
      });
      if (!res.ok) throw new Error('Narrative generation failed');
      const data = await res.json();
      setNarrative(data.summary || '');
    } catch {
      // Fallback narrative
      setNarrative(
        `Your company's sustainability debt stands at ${Math.round(totalDebt).toLocaleString()} points, down ${paidPct}% from the original ${Math.round(totalBase).toLocaleString()}. ` +
        `${evidence.length} verified evidence items have been recorded. ${promises.filter((p) => p.status === 'overdue').length} promise(s) are overdue and accruing additional debt.`
      );
    }
    setLoadingNarrative(false);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-400">Loading dashboard…</div>;
  }

  return (
    <div>
      <PageHeader
        title="Sustainability Dashboard"
        subtitle="Live debt score, promise status, and recent verified evidence."
      />

      {/* Score cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Debt Score</span>
            {paidDown > 0 ? <TrendingDown className="w-4 h-4 text-forest-600" /> : <TrendingUp className="w-4 h-4 text-clay-500" />}
          </div>
          <div className="font-serif text-3xl font-semibold text-slate-900">{Math.round(totalDebt).toLocaleString()}</div>
          <div className="text-sm text-slate-500 mt-1">
            {paidPct}% paid down from {Math.round(totalBase).toLocaleString()}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Active Promises</span>
            <FileText className="w-4 h-4 text-slate-400" />
          </div>
          <div className="font-serif text-3xl font-semibold text-slate-900">{promises.length}</div>
          <div className="text-sm text-slate-500 mt-1">
            {promises.filter((p) => p.status === 'overdue').length} overdue
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Evidence Items</span>
            <CheckCircle2 className="w-4 h-4 text-forest-600" />
          </div>
          <div className="font-serif text-3xl font-semibold text-slate-900">{evidence.length}</div>
          <div className="text-sm text-slate-500 mt-1">Verified reductions</div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Est. Emissions</span>
            <TrendingUp className="w-4 h-4 text-clay-500" />
          </div>
          <div className="font-serif text-3xl font-semibold text-slate-900">{(totalEmissions / 1000).toFixed(1)}t</div>
          <div className="text-sm text-slate-500 mt-1">CO₂ from expenses</div>
        </div>
      </div>

      {/* Chart + narrative */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="card p-5 lg:col-span-2">
          <h3 className="font-serif text-lg font-semibold text-slate-900 mb-1">Debt Score Trend</h3>
          <p className="text-sm text-slate-500 mb-4">Monthly progression of company-wide sustainability debt</p>
          <LineChart data={trendData} yLabel="Debt Score" />
        </div>
        <div className="card p-5">
          <h3 className="font-serif text-lg font-semibold text-slate-900 mb-1">Score Narrative</h3>
          <p className="text-sm text-slate-500 mb-4">Plain-language summary</p>
          {narrative ? (
            <p className="text-sm text-slate-700 leading-relaxed">{narrative}</p>
          ) : (
            <button onClick={generateNarrative} disabled={loadingNarrative} className="btn-secondary w-full">
              {loadingNarrative ? 'Generating…' : 'Generate narrative'}
            </button>
          )}
        </div>
      </div>

      {/* Promises list */}
      <div className="card p-5 mb-6">
        <h3 className="font-serif text-lg font-semibold text-slate-900 mb-4">Promises</h3>
        <div className="space-y-3">
          {promises.map((p) => {
            const style = STATUS_STYLES[p.status] || STATUS_STYLES.active;
            const Icon = style.icon;
            const pct = p.base_debt > 0 ? Math.round((1 - Number(p.debt_score) / Number(p.base_debt)) * 100) : 0;
            return (
              <div key={p.id} className="flex items-center gap-4 p-3 rounded-md border border-slate-200 table-row-hover">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`badge ${style.badge}`}>
                      <Icon className="w-3 h-3" />
                      {p.status.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-slate-400">{p.source_type}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-800 truncate">{p.description}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{p.target_metric}</p>
                </div>
                <div className="hidden sm:block w-32">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>{pct}% paid</span>
                    <span>{Math.round(Number(p.debt_score))}</span>
                  </div>
                  <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div className="h-full bg-forest-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
          {promises.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-8">No promises yet. Create one from the Promises page.</p>
          )}
        </div>
      </div>

      {/* Recent evidence feed */}
      <div className="card p-5">
        <h3 className="font-serif text-lg font-semibold text-slate-900 mb-4">Recent Evidence</h3>
        <div className="space-y-2">
          {evidence.map((e) => (
            <div key={e.id} className="flex items-start gap-3 p-3 rounded-md bg-paper">
              <div className="w-8 h-8 rounded-full bg-forest-100 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-4 h-4 text-forest-700" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-slate-800">{e.description}</p>
                <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                  <span className="capitalize">{e.evidence_type.replace('_', ' ')}</span>
                  <span className="text-forest-700 font-medium">-{Math.round(Number(e.debt_reduction_amount))} debt</span>
                  <span>{new Date(e.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))}
          {evidence.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-8">No evidence recorded yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
