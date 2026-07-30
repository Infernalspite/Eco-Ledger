import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/AppShell';
import type { EmployeeAction, TeamActionSummary } from '@/types';
import { Plus, Loader2, X, Award, Users, CheckCircle2, Clock, Link2 } from 'lucide-react';

const ACTION_TYPES = [
  { type: 'commute', label: 'Low-carbon commute', points: 10 },
  { type: 'energy', label: 'Energy saving', points: 15 },
  { type: 'waste', label: 'Waste reduction', points: 20 },
  { type: 'procurement', label: 'Sustainable procurement', points: 25 },
  { type: 'travel', label: 'Travel reduction', points: 15 },
  { type: 'other', label: 'Other action', points: 10 },
];

export default function EmployeeApp() {
  const { profile } = useAuth();
  const [actions, setActions] = useState<EmployeeAction[]>([]);
  const [teamSummary, setTeamSummary] = useState<TeamActionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const loadData = async () => {
    if (!profile) return;
    const [aRes, tRes] = await Promise.all([
      supabase.from('employee_actions').select('*').eq('employee_id', profile.id).order('created_at', { ascending: false }),
      supabase.from('team_action_summary').select('*').eq('company_id', profile.company_id),
    ]);
    setActions((aRes.data as EmployeeAction[]) || []);
    setTeamSummary((tRes.data as TeamActionSummary[]) || []);
    setLoading(false);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadData(); }, [profile]);

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading…</div>;

  const myPoints = actions.reduce((s, a) => s + a.points_awarded, 0);
  const verifiedCount = actions.filter((a) => a.verified).length;
  const teamTotal = teamSummary.reduce((s, t) => s + Number(t.total_points), 0);
  const teamActions = teamSummary.reduce((s, t) => s + Number(t.action_count), 0);

  return (
    <div>
      <PageHeader
        title="My Sustainability Actions"
        subtitle="Log verified actions, earn points, and see team-level totals."
        action={
          <button onClick={() => setShowForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Log an action
          </button>
        }
      />

      {/* Personal stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-2">
            <Award className="w-4 h-4 text-clay-500" />
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">My Points</span>
          </div>
          <div className="font-serif text-3xl font-semibold text-slate-900">{myPoints}</div>
          <div className="text-sm text-slate-500 mt-1">{actions.length} actions logged</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-forest-600" />
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Verified</span>
          </div>
          <div className="font-serif text-3xl font-semibold text-slate-900">{verifiedCount}</div>
          <div className="text-sm text-slate-500 mt-1">of {actions.length} actions</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Team Total</span>
          </div>
          <div className="font-serif text-3xl font-semibold text-slate-900">{teamTotal}</div>
          <div className="text-sm text-slate-500 mt-1">{teamActions} team actions</div>
        </div>
      </div>

      {/* Team leaderboard (aggregate only) */}
      <div className="card p-5 mb-6">
        <h3 className="font-serif text-lg font-semibold text-slate-900 mb-1">Team Leaderboard</h3>
        <p className="text-sm text-slate-500 mb-4">Aggregate totals by action type — individual logs are private.</p>
        <div className="space-y-2">
          {teamSummary
            .sort((a, b) => Number(b.total_points) - Number(a.total_points))
            .map((t) => {
              const maxPoints = Math.max(...teamSummary.map((s) => Number(s.total_points)), 1);
              const pct = (Number(t.total_points) / maxPoints) * 100;
              return (
                <div key={t.action_type} className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-700 w-40 capitalize">{t.action_type}</span>
                  <div className="flex-1 h-6 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-forest-500 rounded-full flex items-center justify-end pr-2" style={{ width: `${pct}%` }}>
                      <span className="text-xs text-white font-medium">{Number(t.total_points)}</span>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400 w-20 text-right">{Number(t.action_count)} actions</span>
                </div>
              );
            })}
          {teamSummary.length === 0 && <p className="text-sm text-slate-400 text-center py-6">No team actions yet.</p>}
        </div>
      </div>

      {/* My action history */}
      <div className="card p-5">
        <h3 className="font-serif text-lg font-semibold text-slate-900 mb-4">My Action History</h3>
        <div className="space-y-2">
          {actions.map((a) => (
            <div key={a.id} className="flex items-start gap-3 p-3 rounded-md border border-slate-200 table-row-hover">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${a.verified ? 'bg-forest-100' : 'bg-slate-100'}`}>
                {a.verified ? <CheckCircle2 className="w-4 h-4 text-forest-700" /> : <Clock className="w-4 h-4 text-slate-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-800 capitalize">{a.action_type}</span>
                  <span className="badge bg-clay-50 text-clay-700">+{a.points_awarded} pts</span>
                </div>
                <p className="text-sm text-slate-600 mt-0.5">{a.description}</p>
                <div className="flex items-center gap-3 mt-1 text-xs text-slate-400">
                  {a.evidence_url && (
                    <a href={a.evidence_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-forest-700 hover:underline">
                      <Link2 className="w-3 h-3" /> evidence
                    </a>
                  )}
                  <span>{new Date(a.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))}
          {actions.length === 0 && <p className="text-sm text-slate-400 text-center py-8">No actions logged yet.</p>}
        </div>
      </div>

      {showForm && (
        <ActionForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); loadData(); }} />
      )}
    </div>
  );
}

function ActionForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { profile } = useAuth();
  const [actionType, setActionType] = useState('commute');
  const [description, setDescription] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = ACTION_TYPES.find((a) => a.type === actionType)!;

  const submit = async () => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.from('employee_actions').insert({
      employee_id: profile.id,
      company_id: profile.company_id,
      action_type: actionType,
      description,
      evidence_url: evidenceUrl || null,
      points_awarded: evidenceUrl ? selected.points : 0,
      verified: false,
    });
    if (error) {
      setError(error.message.includes('Daily point cap') ? 'You have reached the daily point cap for this action type.' : error.message);
    } else {
      onSaved();
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="card p-5 w-full max-w-md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold">Log a sustainable action</h3>
          <button onClick={onClose}><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="label">Action type</label>
            <select className="input" value={actionType} onChange={(e) => setActionType(e.target.value)}>
              {ACTION_TYPES.map((a) => (
                <option key={a.type} value={a.type}>{a.label} (+{a.points} pts)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What did you do?" />
          </div>
          <div>
            <label className="label">Evidence URL (required for points)</label>
            <input className="input" value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} placeholder="https://evidence-link…" />
            <p className="text-xs text-slate-400 mt-1">No points awarded without evidence. Max 100 points per action type per day.</p>
          </div>
          {error && <p className="text-sm text-clay-700">{error}</p>}
          <button onClick={submit} disabled={busy || !description} className="btn-primary w-full">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Log action
          </button>
        </div>
      </div>
    </div>
  );
}
