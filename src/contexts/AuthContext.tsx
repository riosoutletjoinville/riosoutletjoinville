// contexts/AuthContext.tsx - COM CACHE E OTIMIZAÇÕES
"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export { supabase };

interface UsuarioPerfil {
  id: string;
  nome: string;
  email: string;
  tipo: 'admin' | 'usuario' | 'vendedor' | 'contador';
  ativo: boolean;
  local_trabalho?: string;
  phone?: string;
}

interface AuthContextType {
  user: User | null;
  perfil: UsuarioPerfil | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  signOut: () => Promise<void>;
  hasPermission: (permissoes: string | string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Cache de perfis para evitar múltiplas buscas
const perfilCache = new Map<string, UsuarioPerfil>();

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [perfil, setPerfil] = useState<UsuarioPerfil | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const initialCheckDone = useRef(false);

  const buscarPerfilUsuario = useCallback(async (userId: string) => {
    // Verificar cache primeiro
    if (perfilCache.has(userId)) {
      return perfilCache.get(userId)!;
    }

    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        console.error('Erro ao buscar perfil:', error);
        return null;
      }

      // Armazenar no cache
      perfilCache.set(userId, data as UsuarioPerfil);
      return data as UsuarioPerfil;
    } catch (error) {
      console.error('Erro ao buscar perfil:', error);
      return null;
    }
  }, []);

  const redirectBasedOnRole = useCallback((perfilData: UsuarioPerfil | null) => {
    if (!perfilData) {
      router.replace('/');
      return;
    }

    if (perfilData.tipo === 'contador') {
      router.replace('/dashboard/contador');
    } else {
      router.replace('/dashboard');
    }
  }, [router]);

  useEffect(() => {
    if (initialCheckDone.current) return;

    const initializeAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error("Erro ao verificar sessão:", error);
        }

        const currentUser = session?.user ?? null;
        setUser(currentUser);
        
        if (currentUser?.id) {
          const perfilData = await buscarPerfilUsuario(currentUser.id);
          if (perfilData && !perfilData.ativo) {
            perfilCache.delete(currentUser.id);
            const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
            if (signOutError) {
              console.error("Erro ao encerrar sessão de usuário inativo:", signOutError);
            }
            setUser(null);
            setPerfil(null);
          } else {
            setPerfil(perfilData);
          }
        }
      } catch (error) {
        console.error("Erro ao inicializar auth:", error);
      } finally {
        setLoading(false);
        initialCheckDone.current = true;
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      const newUser = session?.user ?? null;
      setUser(newUser);
      
      if (newUser?.id) {
        const perfilData = await buscarPerfilUsuario(newUser.id);
        setPerfil(perfilData);
        
        if (
          perfilData?.ativo &&
          event === "SIGNED_IN" &&
          window.location.pathname === "/login"
        ) {
          redirectBasedOnRole(perfilData);
        }
      } else {
        setPerfil(null);
        if (event === "SIGNED_OUT") {
          perfilCache.clear(); // Limpar cache no logout
          if (window.location.pathname !== "/login") {
            router.replace("/");
          }
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [buscarPerfilUsuario, redirectBasedOnRole, router]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password.trim(),
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user?.id) {
        const perfilData = await buscarPerfilUsuario(data.user.id);
        if (perfilData && !perfilData.ativo) {
          perfilCache.delete(data.user.id);
          const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
          if (signOutError) {
            console.error("Erro ao encerrar sessão de usuário inativo:", signOutError);
          }
          setUser(null);
          setPerfil(null);
          return {
            success: false,
            error: "Esta conta está desativada. Contate o administrador.",
          };
        }

        setPerfil(perfilData);
        redirectBasedOnRole(perfilData);
      }

      return { success: true };
    } catch (error) {
      return { success: false, error: "Erro ao fazer login" };
    }
  }, [buscarPerfilUsuario, redirectBasedOnRole]);

  const logout = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) console.error("Erro no logout:", error);
      
      setUser(null);
      setPerfil(null);
      perfilCache.clear();
      router.replace("/");
    } catch (error) {
      console.error("Erro no logout:", error);
      setUser(null);
      setPerfil(null);
      router.replace("/");
    }
  }, [router]);

  const signOut = logout;

  const hasPermission = useCallback((permissoes: string | string[]): boolean => {
    if (!perfil?.ativo) return false;
    if (perfil.tipo === 'admin') return true;
    
    const permissoesArray = Array.isArray(permissoes) ? permissoes : [permissoes];
    
    switch (perfil.tipo) {
      case 'contador':
        return permissoesArray.every(p => 
          p === 'contador' || p === 'financeiro' || p === 'relatorios' || p === 'nfe'
        );
      case 'vendedor':
        return permissoesArray.every(p => 
          p === 'vendedor' || p === 'produtos' || p === 'pedidos'
        );
      case 'usuario':
        return permissoesArray.every(p => p === 'usuario' || p === 'basico');
      default:
        return false;
    }
  }, [perfil]);

  const value = {
    user,
    perfil,
    loading,
    login,
    logout,
    signOut,
    hasPermission,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth deve ser usado dentro de um AuthProvider");
  }
  return context;
}