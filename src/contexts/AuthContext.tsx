import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { clearSignedUrlCache } from '../lib/storage';
import type { Profile } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  isLoading: boolean;
  isAnonymous: boolean;
  /** Opens nickname modal if user has no session or display name yet. Resolves true if ready. */
  ensureIdentityWithNickname: () => Promise<boolean>;
  /** Opens nickname modal directly to update an existing display name */
  openNicknameEditor: () => void;
  /** Internal modal state */
  nicknameModalOpen: boolean;
  closeNicknameModal: () => void;
  submitNickname: (displayName: string) => Promise<void>;
  refreshAdminAndProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [nicknameModalOpen, setNicknameModalOpen] = useState(false);

  const pendingResolverRef = useRef<((ok: boolean) => void) | null>(null);
  const lastUserIdRef = useRef<string | null>(null);

  const fetchUserMeta = useCallback(async (activeSession: Session | null) => {
    if (!isSupabaseConfigured || !activeSession?.user) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }

    const userId = activeSession.user.id;
    const [profileRes, adminRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.rpc('is_admin'),
    ]);

    if (!profileRes.error && profileRes.data) {
      setProfile(profileRes.data as Profile);
    } else {
      setProfile(null);
    }

    if (!adminRes.error && typeof adminRes.data === 'boolean') {
      setIsAdmin(adminRes.data);
    } else {
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        lastUserIdRef.current = data.session?.user?.id ?? null;
        setSession(data.session);
        await fetchUserMeta(data.session);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (!mounted) return;
      const newUid = newSession?.user?.id ?? null;
      if (newUid !== lastUserIdRef.current) {
        clearSignedUrlCache();
        lastUserIdRef.current = newUid;
      }
      setSession(newSession);
      // Defer metadata fetch slightly to avoid auth deadlock inside listener
      window.setTimeout(() => {
        if (mounted) void fetchUserMeta(newSession);
      }, 0);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchUserMeta]);

  const refreshAdminAndProfile = useCallback(async () => {
    await fetchUserMeta(session);
  }, [fetchUserMeta, session]);

  const closeNicknameModal = useCallback(() => {
    setNicknameModalOpen(false);
    if (pendingResolverRef.current) {
      const resolve = pendingResolverRef.current;
      pendingResolverRef.current = null;
      resolve(false);
    }
  }, []);

  const ensureIdentityWithNickname = useCallback(async (): Promise<boolean> => {
    if (!isSupabaseConfigured) return false;
    if (session?.user && profile?.display_name?.trim()) {
      return true;
    }

    // If session already exists in Supabase, re-check profile once before prompting
    if (session?.user) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();
      if (data?.display_name?.trim()) {
        setProfile(data as Profile);
        return true;
      }
    }

    return new Promise<boolean>((resolve) => {
      pendingResolverRef.current = resolve;
      setNicknameModalOpen(true);
    });
  }, [profile, session]);

  const openNicknameEditor = useCallback(() => {
    if (!isSupabaseConfigured) return;
    setNicknameModalOpen(true);
  }, []);

  const submitNickname = useCallback(
    async (rawName: string) => {
      const trimmed = rawName.trim();
      if (!trimmed || trimmed.length > 50) {
        throw new Error('Display name must be between 1 and 50 characters.');
      }

      let activeSession = session;
      if (!activeSession?.user) {
        const { data: existing } = await supabase.auth.getSession();
        activeSession = existing.session;
      }

      if (!activeSession?.user) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error || !data.session) {
          throw error ?? new Error('Unable to create anonymous identity.');
        }
        activeSession = data.session;
        setSession(activeSession);
      }

      const userId = activeSession.user.id;
      const { data: savedProfile, error: profileError } = await supabase
        .from('profiles')
        .upsert(
          { id: userId, display_name: trimmed },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (profileError || !savedProfile) {
        throw profileError ?? new Error('Unable to save display name.');
      }

      setProfile(savedProfile as Profile);
      setNicknameModalOpen(false);
      if (pendingResolverRef.current) {
        const resolve = pendingResolverRef.current;
        pendingResolverRef.current = null;
        resolve(true);
      }
    },
    [session]
  );

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    clearSignedUrlCache();
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setIsAdmin(false);
  }, []);

  const user = session?.user ?? null;
  const isAnonymous = Boolean(user?.is_anonymous);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        isAdmin,
        isLoading,
        isAnonymous,
        ensureIdentityWithNickname,
        openNicknameEditor,
        nicknameModalOpen,
        closeNicknameModal,
        submitNickname,
        refreshAdminAndProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
