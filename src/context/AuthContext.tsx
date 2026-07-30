import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Profile, Role } from '@/types';
import { seedDemoData } from '@/lib/seedData';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, role: Role, companyId: string, companyName?: string, industry?: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (!data.session) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (!newSession) {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (!cancelled) {
        if (error) console.error('Failed to load profile:', error.message);
        if (data) setProfile(data as Profile);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const signUp: AuthContextValue['signUp'] = async (email, password, fullName, role, companyId, companyName, industry) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: error.message };
    if (!data.user) return { error: 'Sign up failed. Please try again.' };

    let finalCompanyId = companyId;
    if (companyId === 'new' && companyName) {
      const { data: company, error: companyErr } = await supabase
        .from('companies')
        .insert({ name: companyName, industry: industry || null })
        .select()
        .single();
      if (companyErr) return { error: companyErr.message };
      finalCompanyId = company.id;
    }

    const { error: profileErr } = await supabase
      .from('profiles')
      .insert({
        id: data.user.id,
        company_id: finalCompanyId,
        role,
        full_name: fullName,
        email,
      });
    if (profileErr) return { error: profileErr.message };

    await supabase.from('company_settings').insert({ company_id: finalCompanyId });

    // Seed demo data for new companies
    if (companyId === 'new') {
      try { await seedDemoData(finalCompanyId, data.user.id); } catch { /* non-fatal */ }
    }

    return { error: null };
  };

  const signIn: AuthContextValue['signIn'] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ session, user, profile, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
