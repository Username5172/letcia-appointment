import { useState, useEffect, createContext, useContext, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  role: "admin" | "client" | null;
  profile: { nome: string; email: string; telefone: string | null } | null;
  signIn: (telefone: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (nomeCompleto: string, telefone: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<"admin" | "client" | null>(null);
  const [profile, setProfile] = useState<{ nome: string; email: string; telefone: string | null } | null>(null);

  const fetchUserData = async (userId: string) => {
    const [rolesRes, profileRes] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("profiles").select("nome, email, telefone").eq("user_id", userId).single(),
    ]);
    
    if (rolesRes.data && rolesRes.data.length > 0) {
      setRole(rolesRes.data[0].role as "admin" | "client");
    }
    if (profileRes.data) {
      setProfile(profileRes.data);
    }
  };

  const normalizePhone = (telefone: string) => {
    // Keep only digits to make phone->email mapping stable.
    return (telefone || "").replace(/\D/g, "");
  };

  const emailFromPhone = (telefone: string) => {
    const digits = normalizePhone(telefone);
    // Domain is arbitrary; it only needs to be consistent.
    return `${digits}@leticia.local`;
  };

  const ADMIN_PHONE = "1998908-3955";
  const ADMIN_PASSWORD = "14082012";

  const maybeBootstrapAdmin = async (telefone: string, password: string) => {
    // If the configured admin logs in with the configured password,
    // promote the current user to admin via a security-definer RPC.
    if (normalizePhone(telefone) !== normalizePhone(ADMIN_PHONE)) return;
    if (password !== ADMIN_PASSWORD) return;

    // RPC is expected to exist (see supabase migration).
    await supabase.rpc("bootstrap_admin", { secret: password });
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setTimeout(() => fetchUserData(session.user.id), 0);
      } else {
        setRole(null);
        setProfile(null);
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserData(session.user.id);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (telefone: string, password: string) => {
    const email = emailFromPhone(telefone);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) {
      // Best-effort; don't block login on this.
      try {
        await maybeBootstrapAdmin(telefone, password);
        // Refresh role after bootstrap.
        const sessionRes = await supabase.auth.getSession();
        const userId = sessionRes.data.session?.user?.id;
        if (userId) await fetchUserData(userId);
      } catch {
        // ignore
      }
    }
    return { error: error as Error | null };
  };

  const signUp = async (nomeCompleto: string, telefone: string, password: string) => {
    const email = emailFromPhone(telefone);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { nome: nomeCompleto, telefone },
      },
    });

    // If this is the configured admin, try to promote immediately.
    if (!error) {
      try {
        await maybeBootstrapAdmin(telefone, password);
      } catch {
        // ignore
      }
    }

    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, role, profile, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
