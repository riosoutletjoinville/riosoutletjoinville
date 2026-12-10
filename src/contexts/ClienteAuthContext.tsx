// src/contexts/ClienteAuthContext.tsx
'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

interface Cliente {
  id: string;
  nome?: string;
  sobrenome?: string;
  email?: string;
  telefone?: string;
  cpf?: string;
  razao_social?: string;
  nome_fantasia?: string;
  cnpj?: string;
  inscricao_estadual?: string;
  inscricao_municipal?: string;
  endereco?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  tipo_cliente: "fisica" | "juridica";
  ativo: boolean;
  ativo_login: boolean;
}

interface ClienteAuthContextType {
  cliente: Cliente | null;
  loading: boolean;
  login: (email: string, senha: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  atualizarCliente: (dados: Partial<Cliente>) => Promise<{ success: boolean; error?: string }>;
}

const ClienteAuthContext = createContext<ClienteAuthContextType | undefined>(undefined);

export function ClienteAuthProvider({ children }: { children: React.ReactNode }) {
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedCliente = localStorage.getItem("cliente_auth");
    if (storedCliente) {
      try {
        setCliente(JSON.parse(storedCliente));
      } catch (error) {
        console.error("Erro ao carregar cliente:", error);
        localStorage.removeItem("cliente_auth");
      }
    }

    const loadSession = async () => {
      try {
        const response = await fetch("/api/clientes/auth/sessao", { cache: "no-store" });
        if (!response.ok) throw new Error("Falha ao carregar sessão");
        const data = await response.json();
        if (data.cliente) {
          setCliente(data.cliente);
          localStorage.setItem("cliente_auth", JSON.stringify(data.cliente));
        } else {
          setCliente(null);
          localStorage.removeItem("cliente_auth");
        }
      } catch (error) {
        console.error("Erro ao validar sessão do cliente:", error);
        setCliente(null);
        localStorage.removeItem("cliente_auth");
      } finally {
        setLoading(false);
      }
    };

    void loadSession();
  }, []);

  const login = useCallback(async (email: string, senha: string) => {
    try {
      const response = await fetch("/api/clientes/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, senha }),
      });
      const data = await response.json();
      if (!response.ok || !data.user) {
        return { success: false, error: data.error || "Email ou senha inválidos" };
      }

      setCliente(data.user);
      localStorage.setItem("cliente_auth", JSON.stringify(data.user));

      return { success: true };
    } catch (error) {
      console.error("Erro no login:", error);
      return { success: false, error: "Erro interno. Tente novamente mais tarde." };
    }
  }, []);

  const logout = useCallback(async () => {
  try {
    // Chamar API de logout para limpar cookie
    await fetch('/api/clientes/auth/logout', {
      method: 'POST',
    });
  } catch (error) {
    console.error("Erro ao chamar API de logout:", error);
  } finally {
    // Limpar estado local
    setCliente(null);
    localStorage.removeItem("cliente_auth");
    
    // Redirecionar usando window.location para garantir
    window.location.href = '/';
  }
}, []);

  const atualizarCliente = useCallback(async (dados: Partial<Cliente>) => {
    try {
      if (!cliente) {
        return { success: false, error: "Usuário não autenticado" };
      }

      const response = await fetch("/api/clientes/atualizar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
      });
      const result = await response.json();
      if (!response.ok || !result.cliente) {
        return { success: false, error: result.error || "Erro ao atualizar perfil" };
      }

      // Atualizar o estado local
      const clienteAtualizado = result.cliente as Cliente;
      setCliente(clienteAtualizado);
      localStorage.setItem("cliente_auth", JSON.stringify(clienteAtualizado));

      return { success: true };
    } catch (error) {
      console.error("Erro ao atualizar cliente:", error);
      return { success: false, error: "Erro interno ao atualizar" };
    }
  }, [cliente]);

  const value = {
    cliente,
    loading,
    login,
    logout,
    isAuthenticated: !!cliente,
    atualizarCliente,
  };

  return (
    <ClienteAuthContext.Provider value={value}>
      {children}
    </ClienteAuthContext.Provider>
  );
}

export function useClienteAuth() {
  const context = useContext(ClienteAuthContext);
  if (context === undefined) {
    throw new Error("useClienteAuth deve ser usado dentro de um ClienteAuthProvider");
  }
  return context;
}