import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/AppShell';
import type { CompanySettings as Settings, Profile, Role } from '@/types';
import { Shield, Database, Brain, Trash2, Loader2, Users, Check } from 'lucide-react';

export default function SettingsPage() {
  const { profile } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [teamMembers, setTeamMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!profile) return;
    const [sRes, tRes] = await Promise.all([
      supabase.from('company_settings').select('*').eq('company_id', profile.company_id).maybeSingle(),
      supabase.from('profiles').select('*').eq('company_id', profile.company_id).order('full_name'),
    ]);
    setSettings(sRes.data as Settings);
    setTeamMembers((tRes.data as Profile[]) || []);
    setLoading(false);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadData(); }, [profile]);

  const updateSetting = async (key: keyof Settings, value: boolean | number) => {
    if (!settings) return;
    setSaving(true);
    const { data } = await supabase.from('company_settings').update({ [key]: value }).eq('company_id', settings.company_id).select('*').maybeSingle();
    if (data) setSettings(data as Settings);
    setSaving(false);
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading settings…</div>;

  const isAdmin = profile?.role === 'admin';

  return (
    <div>
      <PageHeader
        title="Settings & Data Privacy"
        subtitle="Control how your company's data is stored, processed, and shared."
      />

      {/* Data & Privacy */}
      <div className="card p-5 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-forest-700" />
          <h3 className="font-serif text-lg font-semibold text-slate-900">Data & Privacy Controls</h3>
          {saving && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-400 ml-auto">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…
            </span>
          )}
        </div>

        <div className="space-y-4">
          {/* AI categorization consent */}
          <div className="flex items-start justify-between gap-4 p-4 rounded-md border border-slate-200">
            <div className="flex items-start gap-3">
              <Brain className="w-5 h-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-slate-800">AI-assisted expense categorization</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md">
                  When enabled, only vendor names and bucketed amount ranges (e.g. "$1,000–5,000") are sent to the AI for category prediction.
                  Exact figures, account numbers, and vendor contact details are never sent. Raw expense files are never transmitted to external APIs.
                </p>
              </div>
            </div>
            <Toggle
              checked={settings?.ai_categorization_consent ?? false}
              disabled={!isAdmin || saving}
              onChange={(v) => updateSetting('ai_categorization_consent', v)}
            />
          </div>

          {/* CSV retention */}
          <div className="flex items-start justify-between gap-4 p-4 rounded-md border border-slate-200">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-slate-800">Retain CSV copies in private storage</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md">
                  By default, uploaded CSV files are parsed and immediately discarded. Enable this to keep a copy in private, RLS-protected storage accessible only to your company's admins.
                </p>
              </div>
            </div>
            <Toggle
              checked={settings?.retain_csv_copies ?? false}
              disabled={!isAdmin || saving}
              onChange={(v) => updateSetting('retain_csv_copies', v)}
            />
          </div>

          {/* Data retention */}
          <div className="p-4 rounded-md border border-slate-200">
            <div className="flex items-start gap-3 mb-3">
              <Trash2 className="w-5 h-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-slate-800">Data retention period</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md">
                  Expense records and evidence are retained for this many days. Older records may be archived or deleted per your company policy.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 ml-8">
              <input
                type="number"
                className="input max-w-32"
                value={settings?.data_retention_days ?? 365}
                disabled={!isAdmin || saving}
                onChange={(e) => updateSetting('data_retention_days', parseInt(e.target.value) || 365)}
              />
              <span className="text-sm text-slate-500">days</span>
            </div>
          </div>
        </div>
      </div>

      {/* What we store */}
      <div className="card p-5 mb-6">
        <h3 className="font-serif text-lg font-semibold text-slate-900 mb-4">What EcoLedger Stores</h3>
        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-3">
            <Check className="w-4 h-4 text-forest-600 mt-0.5 flex-shrink-0" />
            <div>
              <span className="font-medium text-slate-800">Stored:</span>
              <span className="text-slate-600"> vendor name, category, amount, date, and estimated emissions for each expense record. Promise descriptions, evidence items, and employee action logs.</span>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Check className="w-4 h-4 text-forest-600 mt-0.5 flex-shrink-0" />
            <div>
              <span className="font-medium text-slate-800">Sent to AI (only with consent):</span>
              <span className="text-slate-600"> vendor name and bucketed amount range for category prediction. Promise text for extraction. Listing title/description for buyer matching.</span>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Check className="w-4 h-4 text-clay-600 mt-0.5 flex-shrink-0" />
            <div>
              <span className="font-medium text-slate-800">Never stored or sent:</span>
              <span className="text-slate-600"> raw CSV file contents (unless retention enabled), account numbers, vendor contact details, exact financial figures sent to AI.</span>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Check className="w-4 h-4 text-forest-600 mt-0.5 flex-shrink-0" />
            <div>
              <span className="font-medium text-slate-800">Privacy-scoped:</span>
              <span className="text-slate-600"> employees see only their own action logs. Managers see team-level aggregates only, never individual logs. Expense data is restricted to admin and finance roles.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Team management */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-5 h-5 text-slate-400" />
          <h3 className="font-serif text-lg font-semibold text-slate-900">Team Members</h3>
        </div>
        <div className="space-y-2">
          {teamMembers.map((m) => (
            <div key={m.id} className="flex items-center justify-between p-3 rounded-md border border-slate-200">
              <div>
                <p className="text-sm font-medium text-slate-800">{m.full_name}</p>
                <p className="text-xs text-slate-500">{m.email}</p>
              </div>
              <span className="badge bg-slate-100 text-slate-600 capitalize">{(m.role as Role).replace('_', ' ')}</span>
            </div>
          ))}
          {teamMembers.length === 0 && <p className="text-sm text-slate-400 text-center py-4">No team members yet.</p>}
        </div>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled: boolean }) {
  return (
    <button
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-forest-600' : 'bg-slate-300'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}
