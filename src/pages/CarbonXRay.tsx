import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/AppShell';
import { BarChart } from '@/components/Charts';
import type { ExpenseRecord, EmissionsFactor, ExpenseSource } from '@/types';
import { Plus, Upload, Loader2, X, Trash2, Sparkles, Leaf } from 'lucide-react';

export default function CarbonXRay() {
  const { profile } = useAuth();
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [factors, setFactors] = useState<EmissionsFactor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showCsv, setShowCsv] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    if (!profile) return;
    const [eRes, fRes] = await Promise.all([
      supabase.from('expense_records').select('*').eq('company_id', profile.company_id).order('date', { ascending: false }),
      supabase.from('emissions_factors').select('*').order('category'),
    ]);
    setExpenses((eRes.data as ExpenseRecord[]) || []);
    setFactors((fRes.data as EmissionsFactor[]) || []);
    setLoading(false);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadData(); }, [profile]);

  const totalEmissions = expenses.reduce((s, e) => s + (Number(e.estimated_emissions_kg) || 0), 0);
  const totalSpend = expenses.reduce((s, e) => s + Number(e.amount), 0);

  // Emissions by category
  const byCategory = expenses.reduce<Record<string, number>>((acc, e) => {
    const cat = e.category;
    acc[cat] = (acc[cat] || 0) + (Number(e.estimated_emissions_kg) || 0);
    return acc;
  }, {});
  const chartData = Object.entries(byCategory)
    .map(([label, value]) => ({ label, value: Math.round(value) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  // Lower-carbon alternatives
  const topCategory = chartData[0];

  const handleCsvUpload = async (file: File) => {
    if (!profile) return;
    setShowCsv(false);
    const text = await file.text();
    const lines = text.trim().split('\n');
    const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const vendorIdx = header.findIndex((h) => h.includes('vendor') || h.includes('merchant'));
    const catIdx = header.findIndex((h) => h.includes('category'));
    const amtIdx = header.findIndex((h) => h.includes('amount'));
    const dateIdx = header.findIndex((h) => h.includes('date'));

    const rows: Record<string, unknown>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      const vendor = vendorIdx >= 0 ? cols[vendorIdx]?.trim() : '';
      const category = catIdx >= 0 ? cols[catIdx]?.trim() : 'Uncategorized';
      const amount = amtIdx >= 0 ? parseFloat(cols[amtIdx]?.replace(/[$,]/g, '')) : 0;
      const date = dateIdx >= 0 ? cols[dateIdx]?.trim() : new Date().toISOString().slice(0, 10);
      if (!vendor) continue;

      const factor = factors.find((f) => f.category.toLowerCase() === category?.toLowerCase());
      const emissions = factor ? amount * Number(factor.kg_co2_per_unit) : amount * 0.4;
      rows.push({
        company_id: profile.company_id,
        uploaded_by: profile.id,
        vendor,
        category: category || 'Uncategorized',
        amount,
        date,
        estimated_emissions_kg: Math.round(emissions),
        is_estimated: !factor,
        source: 'csv_upload' as ExpenseSource,
      });
    }

    if (rows.length) {
      await supabase.from('expense_records').insert(rows);
      loadData();
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading Carbon X-Ray…</div>;

  return (
    <div>
      <PageHeader
        title="Carbon X-Ray"
        subtitle="Emissions estimated from spending data. Add via CSV upload or manual entry."
        action={
          <div className="flex gap-2">
            <button onClick={() => setShowCsv(true)} className="btn-secondary">
              <Upload className="w-4 h-4" /> Upload CSV
            </button>
            <button onClick={() => setShowForm(true)} className="btn-primary">
              <Plus className="w-4 h-4" /> Add expense
            </button>
          </div>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="card p-5">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Spend</span>
          <div className="font-serif text-3xl font-semibold text-slate-900 mt-1">${totalSpend.toLocaleString()}</div>
          <div className="text-sm text-slate-500 mt-1">{expenses.length} expense records</div>
        </div>
        <div className="card p-5">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Est. Emissions</span>
          <div className="font-serif text-3xl font-semibold text-clay-700 mt-1">{(totalEmissions / 1000).toFixed(1)}t</div>
          <div className="text-sm text-slate-500 mt-1">CO₂ equivalent</div>
        </div>
        <div className="card p-5">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Carbon Intensity</span>
          <div className="font-serif text-3xl font-semibold text-slate-900 mt-1">{totalSpend > 0 ? (totalEmissions / totalSpend).toFixed(2) : '0.00'}</div>
          <div className="text-sm text-slate-500 mt-1">kg CO₂ per $ spent</div>
        </div>
      </div>

      {/* Chart + alternatives */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="card p-5 lg:col-span-2">
          <h3 className="font-serif text-lg font-semibold text-slate-900 mb-1">Emissions by Category</h3>
          <p className="text-sm text-slate-500 mb-4">Where your spending creates the most carbon</p>
          <BarChart data={chartData} yLabel="kg CO₂" />
        </div>
        <div className="card p-5">
          <h3 className="font-serif text-lg font-semibold text-slate-900 mb-1">Lower-carbon alternatives</h3>
          <p className="text-sm text-slate-500 mb-4">Reduce your highest-emission categories</p>
          {topCategory && (
            <div className="space-y-3">
              <div className="p-3 rounded-md bg-forest-50 border border-forest-200">
                <div className="flex items-center gap-2 mb-1">
                  <Leaf className="w-4 h-4 text-forest-700" />
                  <span className="text-sm font-medium text-forest-800">{topCategory.label}</span>
                </div>
                <p className="text-xs text-slate-600">
                  {topCategory.value.toLocaleString()} kg CO₂ — your largest emission source. Consider sourcing from suppliers with verified renewable energy use, or switching to recycled materials where available.
                </p>
              </div>
              <div className="p-3 rounded-md bg-paper border border-slate-200">
                <p className="text-xs text-slate-600">
                  Check LoopShare for surplus {topCategory.label.toLowerCase()} from other companies — reuse avoids the emissions of new production entirely.
                </p>
              </div>
            </div>
          )}
          {!topCategory && <p className="text-sm text-slate-400">Add expenses to see suggestions.</p>}
        </div>
      </div>

      {/* Expense table */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h3 className="font-serif text-lg font-semibold text-slate-900">Expense Records</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-paper text-xs text-slate-500 uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Vendor</th>
                <th className="text-left px-4 py-3 font-semibold">Category</th>
                <th className="text-right px-4 py-3 font-semibold">Amount</th>
                <th className="text-right px-4 py-3 font-semibold">Est. kg CO₂</th>
                <th className="text-left px-4 py-3 font-semibold">Date</th>
                <th className="text-left px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.map((e) => (
                <tr key={e.id} className="table-row-hover">
                  <td className="px-4 py-3 font-medium text-slate-800">{e.vendor}</td>
                  <td className="px-4 py-3 text-slate-600">{e.category}</td>
                  <td className="px-4 py-3 text-right text-slate-700">${Number(e.amount).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={e.is_estimated ? 'text-clay-600' : 'text-slate-700'}>
                      {Math.round(Number(e.estimated_emissions_kg) || 0).toLocaleString()}
                    </span>
                    {e.is_estimated && (
                      <span className="inline-flex items-center gap-0.5 text-xs text-clay-500 ml-1">
                        <Sparkles className="w-3 h-3" /> est.
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{new Date(e.date).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs text-slate-400 capitalize">{e.source.replace('_', ' ')}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={async () => { await supabase.from('expense_records').delete().eq('id', e.id); loadData(); }}
                      className="text-slate-300 hover:text-clay-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && (
                <tr><td colSpan={7} className="text-center py-12 text-slate-400">No expense records yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <ExpenseForm
          factors={factors}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadData(); }}
        />
      )}

      {showCsv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setShowCsv(false)}>
          <div className="card p-5 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-serif text-lg font-semibold">Upload CSV</h3>
              <button onClick={() => setShowCsv(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div
              className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center cursor-pointer hover:border-forest-400 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-600">Click to select a CSV file</p>
              <p className="text-xs text-slate-400 mt-1">Columns: vendor, category, amount, date</p>
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleCsvUpload(f); }}
              />
            </div>
            <p className="text-xs text-slate-400 mt-3">
              Files are parsed in-browser and discarded. No raw financial data is sent to external APIs.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function ExpenseForm({ factors, onClose, onSaved }: { factors: EmissionsFactor[]; onClose: () => void; onSaved: () => void }) {
  const { profile } = useAuth();
  const [vendor, setVendor] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    const amt = parseFloat(amount) || 0;
    const factor = factors.find((f) => f.category === category);
    const emissions = factor ? amt * Number(factor.kg_co2_per_unit) : amt * 0.4;
    const { error } = await supabase.from('expense_records').insert({
      company_id: profile.company_id,
      uploaded_by: profile.id,
      vendor,
      category,
      amount: amt,
      date,
      estimated_emissions_kg: Math.round(emissions),
      is_estimated: !factor,
      source: 'manual_entry',
    });
    if (error) setError(error.message);
    else onSaved();
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="card p-5 w-full max-w-md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold">Add expense</h3>
          <button onClick={onClose}><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="label">Vendor</label>
            <input className="input" value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="OfficeMax" />
          </div>
          <div>
            <label className="label">Category</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Select category…</option>
              {factors.map((f) => (
                <option key={f.id} value={f.category}>{f.category}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Amount ($)</label>
              <input type="number" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="4200" />
            </div>
            <div>
              <label className="label">Date</label>
              <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          {error && <p className="text-sm text-clay-700">{error}</p>}
          <button onClick={submit} disabled={busy || !vendor || !category || !amount} className="btn-primary w-full">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Add expense
          </button>
        </div>
      </div>
    </div>
  );
}
