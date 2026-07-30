import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/AppShell';
import type { Promise as PromiseT, PromiseEvidence, EvidenceType, SourceType } from '@/types';
import { Plus, Sparkles, Loader2, X, FileText, CheckCircle2 } from 'lucide-react';

export default function PromisesPage() {
  const { profile } = useAuth();
  const [promises, setPromises] = useState<PromiseT[]>([]);
  const [evidence, setEvidence] = useState<Record<string, PromiseEvidence[]>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PromiseT | null>(null);
  const [showExtract, setShowExtract] = useState(false);

  const loadData = async () => {
    if (!profile) return;
    const { data: p } = await supabase.from('promises').select('*').eq('company_id', profile.company_id).order('created_at', { ascending: false });
    const promiseList = (p as PromiseT[]) || [];
    setPromises(promiseList);

    if (promiseList.length) {
      const { data: ev } = await supabase.from('promise_evidence').select('*').in('promise_id', promiseList.map((pr) => pr.id)).order('created_at', { ascending: false });
      const evMap: Record<string, PromiseEvidence[]> = {};
      (ev as PromiseEvidence[])?.forEach((e) => {
        if (!evMap[e.promise_id]) evMap[e.promise_id] = [];
        evMap[e.promise_id].push(e);
      });
      setEvidence(evMap);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading promises…</div>;

  return (
    <div>
      <PageHeader
        title="Promises & Debt"
        subtitle="Sustainability commitments tracked as a running debt score."
        action={
          <div className="flex gap-2">
            <button onClick={() => setShowExtract(true)} className="btn-secondary">
              <Sparkles className="w-4 h-4" /> Extract from document
            </button>
            <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
              <Plus className="w-4 h-4" /> Add promise
            </button>
          </div>
        }
      />

      <div className="space-y-4">
        {promises.map((p) => {
          const ev = evidence[p.id] || [];
          const pct = p.base_debt > 0 ? Math.round((1 - Number(p.debt_score) / Number(p.base_debt)) * 100) : 0;
          return (
            <div key={p.id} className="card p-5">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`badge ${p.status === 'overdue' ? 'bg-clay-100 text-clay-700' : p.status === 'on_track' ? 'bg-forest-100 text-forest-700' : 'bg-slate-100 text-slate-600'}`}>
                      {p.status.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-slate-400 capitalize">{p.source_type}</span>
                    {p.target_date && <span className="text-xs text-slate-400">due {new Date(p.target_date).toLocaleDateString()}</span>}
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-slate-900">{p.description}</h3>
                  <p className="text-sm text-slate-500 mt-0.5">Target: {p.target_metric}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="font-serif text-2xl font-semibold text-slate-900">{Math.round(Number(p.debt_score))}</div>
                  <div className="text-xs text-slate-500">debt score</div>
                </div>
              </div>

              <div className="mb-3">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>Base: {Math.round(Number(p.base_debt))}</span>
                  <span>{pct}% paid down</span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-forest-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>

              {ev.length > 0 && (
                <div className="border-t border-slate-100 pt-3 mt-3">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Evidence ledger ({ev.length})</p>
                  <div className="space-y-1.5">
                    {ev.map((e) => (
                      <div key={e.id} className="flex items-center gap-2 text-sm">
                        <CheckCircle2 className="w-3.5 h-3.5 text-forest-600 flex-shrink-0" />
                        <span className="text-slate-700 flex-1">{e.description}</span>
                        <span className="text-forest-700 font-medium text-xs">-{Math.round(Number(e.debt_reduction_amount))}</span>
                        <span className="text-xs text-slate-400">{new Date(e.created_at).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 mt-3">
                <button onClick={() => { setEditing(p); setShowForm(true); }} className="btn-secondary text-xs py-1.5">Edit</button>
                <AddEvidenceButton promiseId={p.id} onAdded={loadData} />
              </div>
            </div>
          );
        })}
        {promises.length === 0 && (
          <div className="card p-12 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No promises yet. Add your first sustainability commitment.</p>
          </div>
        )}
      </div>

      {showForm && (
        <PromiseForm
          promise={editing}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); loadData(); }}
        />
      )}

      {showExtract && (
        <ExtractModal onClose={() => setShowExtract(false)} onExtracted={() => { setShowExtract(false); loadData(); }} />
      )}
    </div>
  );
}

function AddEvidenceButton({ promiseId, onAdded }: { promiseId: string; onAdded: () => void }) {
  const [show, setShow] = useState(false);
  const [type, setType] = useState<EvidenceType>('material_reuse');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const { error } = await supabase.from('promise_evidence').insert({
      promise_id: promiseId,
      evidence_type: type,
      description: desc,
      debt_reduction_amount: parseFloat(amount) || 0,
    });
    if (error) setError(error.message);
    else {
      setShow(false);
      setDesc('');
      setAmount('');
      onAdded();
    }
    setBusy(false);
  };

  if (!show) {
    return <button onClick={() => setShow(true)} className="btn-secondary text-xs py-1.5">+ Add evidence</button>;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="card p-5 w-full max-w-md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold">Add evidence</h3>
          <button onClick={() => setShow(false)}><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="label">Evidence type</label>
            <select className="input" value={type} onChange={(e) => setType(e.target.value as EvidenceType)}>
              <option value="material_reuse">Material reuse</option>
              <option value="employee_action">Employee action</option>
              <option value="purchase_swap">Purchase swap</option>
            </select>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What was done?" />
          </div>
          <div>
            <label className="label">Debt reduction amount</label>
            <input type="number" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="50" />
            <p className="text-xs text-slate-400 mt-1">Capped at 50% of remaining debt per evidence item.</p>
          </div>
          {error && <p className="text-sm text-clay-700">{error}</p>}
          <button onClick={submit} disabled={busy || !desc || !amount} className="btn-primary w-full">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Record evidence
          </button>
        </div>
      </div>
    </div>
  );
}

function PromiseForm({ promise, onClose, onSaved }: { promise: PromiseT | null; onClose: () => void; onSaved: () => void }) {
  const { profile } = useAuth();
  const [description, setDescription] = useState(promise?.description || '');
  const [targetMetric, setTargetMetric] = useState(promise?.target_metric || '');
  const [targetDate, setTargetDate] = useState(promise?.target_date || '');
  const [sourceType, setSourceType] = useState<SourceType>(promise?.source_type || 'manual');
  const [sourceUrl, setSourceUrl] = useState(promise?.source_url || '');
  const [baseDebt, setBaseDebt] = useState(promise ? String(promise.base_debt) : '500');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    const payload = {
      company_id: profile.company_id,
      description,
      target_metric: targetMetric,
      target_date: targetDate || null,
      source_type: sourceType,
      source_url: sourceUrl || null,
      base_debt: parseFloat(baseDebt) || 0,
      debt_score: promise ? promise.debt_score : parseFloat(baseDebt) || 0,
    };
    if (promise) {
      const { error } = await supabase.from('promises').update(payload).eq('id', promise.id);
      if (error) setError(error.message);
      else onSaved();
    } else {
      const { error } = await supabase.from('promises').insert(payload);
      if (error) setError(error.message);
      else onSaved();
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="card p-5 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold">{promise ? 'Edit promise' : 'New promise'}</h3>
          <button onClick={onClose}><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="label">Description</label>
            <textarea className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Achieve net-zero Scope 1+2 emissions by 2030" />
          </div>
          <div>
            <label className="label">Target metric</label>
            <input className="input" value={targetMetric} onChange={(e) => setTargetMetric(e.target.value)} placeholder="0 tCO2e Scope 1+2" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Target date</label>
              <input type="date" className="input" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </div>
            <div>
              <label className="label">Base debt</label>
              <input type="number" className="input" value={baseDebt} onChange={(e) => setBaseDebt(e.target.value)} disabled={!!promise} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Source type</label>
              <select className="input" value={sourceType} onChange={(e) => setSourceType(e.target.value as SourceType)}>
                <option value="manual">Manual</option>
                <option value="report">Report</option>
                <option value="contract">Contract</option>
              </select>
            </div>
            <div>
              <label className="label">Source URL (optional)</label>
              <input className="input" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" />
            </div>
          </div>
          {error && <p className="text-sm text-clay-700">{error}</p>}
          <button onClick={submit} disabled={busy || !description || !targetMetric} className="btn-primary w-full">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {promise ? 'Save changes' : 'Create promise'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ExtractModal({ onClose, onExtracted }: { onClose: () => void; onExtracted: () => void }) {
  const { profile } = useAuth();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<{ description: string; target_metric: string; target_date: string }[] | null>(null);

  const extract = async () => {
    setBusy(true);
    setError(null);
    try {
      const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extract-promises`;
      const res = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error('Extraction failed');
      const data = await res.json();
      setResults(data.promises || []);
    } catch {
      setError('Could not extract promises. Please add them manually.');
    }
    setBusy(false);
  };

  const importAll = async () => {
    if (!results || !profile) return;
    setBusy(true);
    for (const r of results) {
      await supabase.from('promises').insert({
        company_id: profile.company_id,
        description: r.description,
        target_metric: r.target_metric,
        target_date: r.target_date || null,
        source_type: 'report',
        base_debt: 500,
        debt_score: 500,
      });
    }
    setBusy(false);
    onExtracted();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="card p-5 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-forest-700" />
            <h3 className="font-serif text-lg font-semibold">Extract promises from document</h3>
          </div>
          <button onClick={onClose}><X className="w-4 h-4 text-slate-400" /></button>
        </div>

        {!results && (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">Paste text from a sustainability report, press release, or contract. The AI will extract discrete promises as structured data.</p>
            <textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste report text here…" />
            {error && <p className="text-sm text-clay-700">{error}</p>}
            <button onClick={extract} disabled={busy || !text.trim()} className="btn-primary w-full">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Extract promises
            </button>
          </div>
        )}

        {results && (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">{results.length} promise(s) extracted. Review and import.</p>
            {results.map((r, i) => (
              <div key={i} className="p-3 rounded-md border border-slate-200 bg-paper">
                <p className="text-sm font-medium text-slate-800">{r.description}</p>
                <p className="text-xs text-slate-500 mt-1">Target: {r.target_metric}</p>
                {r.target_date && <p className="text-xs text-slate-500">Due: {r.target_date}</p>}
              </div>
            ))}
            <button onClick={importAll} disabled={busy} className="btn-primary w-full">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Import all as promises
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
