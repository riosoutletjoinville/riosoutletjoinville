// src/app/dashboard/admin/users/page.tsx
"use client";
export const dynamic = 'force-dynamic';

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase, useAuth } from "@/contexts/AuthContext";
import { formatPhone, unformatPhone } from "@/utils/formatPhone";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Edit,
  Trash2,
  Eye,
  Ban,
  CheckCircle,
  Mail,
  User,
  Key,
} from "lucide-react";
import Swal from "sweetalert2";

interface Usuario {
  id: string;
  nome: string;
  email: string;
  tipo: "admin" | "usuario" | "vendedor" | "contador";
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

interface UserMetadata {
  name?: string;
  phone?: string;
}

interface AppMetadata {
  provider?: string;
  providers?: string[];
  [key: string]: unknown;
}

interface User {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at?: string;
  ativo: boolean;
  hasProfile: boolean;
  user_metadata?: UserMetadata;
  app_metadata?: AppMetadata;
  phone?: string;
  tipo?: "admin" | "usuario" | "vendedor" | "contador";
}

interface SupabaseUser {
  id: string;
  email?: string;
  created_at: string;
  last_sign_in_at?: string;
  user_metadata?: {
    name?: string;
    phone?: string;
  };
  app_metadata?: {
    provider?: string;
    providers?: string[];
    [key: string]: unknown;
  };
  phone?: string;
}

function UsersTableSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">Carregando usuários...</span>
      <div aria-hidden="true" className="space-y-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="animate-pulse rounded-lg border bg-white p-3 xl:grid xl:grid-cols-6 xl:items-center xl:gap-4 xl:p-4"
          >
            <div className="mb-3 space-y-2 xl:mb-0">
              <div className="h-4 w-40 rounded bg-gray-200" />
              <div className="h-3 w-28 rounded bg-gray-200 xl:hidden" />
            </div>
            <div className="mb-3 flex items-center justify-between xl:mb-0">
              <div className="h-3 w-16 rounded bg-gray-200 xl:hidden" />
              <div className="h-6 w-24 rounded bg-gray-200" />
            </div>
            <div className="mb-3 flex items-center justify-between xl:mb-0">
              <div className="h-3 w-20 rounded bg-gray-200 xl:hidden" />
              <div className="h-4 w-24 rounded bg-gray-200" />
            </div>
            <div className="mb-3 flex items-center justify-between xl:mb-0">
              <div className="h-3 w-24 rounded bg-gray-200 xl:hidden" />
              <div className="h-4 w-24 rounded bg-gray-200" />
            </div>
            <div className="mb-3 flex items-center justify-between xl:mb-0">
              <div className="h-3 w-16 rounded bg-gray-200 xl:hidden" />
              <div className="h-6 w-20 rounded bg-gray-200" />
            </div>
            <div className="flex items-center justify-between xl:justify-end">
              <div className="h-3 w-16 rounded bg-gray-200 xl:hidden" />
              <div className="flex gap-2">
                {Array.from({ length: 4 }, (_, actionIndex) => (
                  <div
                    key={actionIndex}
                    className="h-9 w-9 rounded-md bg-gray-200"
                  />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminUsersContent() {
  const { user: authenticatedUser, logout } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [newUser, setNewUser] = useState({ email: "", password: "" });
  const [error, setError] = useState<string>("");
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setUsersLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/users");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro ao carregar usuários");
      const profiles = (data.usuarios || []) as Usuario[];
      const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
      const mappedUsers: User[] = (data.users || []).map(
        (supabaseUser: SupabaseUser) => ({
          id: supabaseUser.id,
          email: supabaseUser.email || "",
          created_at: supabaseUser.created_at,
          last_sign_in_at: supabaseUser.last_sign_in_at,
          ativo: profilesById.get(supabaseUser.id)?.ativo ?? false,
          hasProfile: profilesById.has(supabaseUser.id),
          user_metadata: supabaseUser.user_metadata,
          app_metadata: supabaseUser.app_metadata,
          phone: supabaseUser.phone,
        })
      );
      setUsers(mappedUsers);
      setUsuarios(profiles);
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      console.error("Erro ao carregar usuários:", error);
      setError(`Erro ao carregar usuários: ${errorMessage}`);
    } finally {
      setUsersLoading(false);
    }
  };

  const getUserTipo = (userId: string, userEmail: string): string => {
    const usuarioById = usuarios.find((u) => u.id === userId);
    if (usuarioById) {
      return usuarioById.tipo;
    }

    const usuarioByEmail = usuarios.find((u) => u.email === userEmail);
    if (usuarioByEmail) {
      return usuarioByEmail.tipo;
    }

    return "usuario";
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", ...newUser }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro ao criar usuário");
      setNewUser({ email: "", password: "" });
      loadUsers();

      Swal.fire({
        icon: "success",
        title: "Sucesso!",
        text: "Usuário criado com sucesso!",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      console.error("Erro ao criar usuário:", error);
      setError(`Erro ao criar usuário: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const handleEditUser = async (user: User) => {
    const userTipo = getUserTipo(user.id, user.email);
    const currentPhone = user.user_metadata?.phone || user.phone || "";

    const result = await Swal.fire({
      title: "Editar Usuário",
      html: `<div class="space-y-4 text-left">
      <div>
        <label class="block text-sm font-medium mb-1">Email</label>
        <input 
          id="swal-email" 
          type="email" 
          value="${user.email}" 
          class="swal2-input" 
          placeholder="Email"
        >
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Nome</label>
        <input 
          id="swal-name" 
          type="text" 
          value="${user.user_metadata?.name || ""}" 
          class="swal2-input" 
          placeholder="Nome completo"
        >
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Telefone</label>
        <input 
          id="swal-phone" 
          type="tel" 
          value="${formatPhone(currentPhone)}" 
          class="swal2-input" 
          placeholder="(11) 99999-9999"
          oninput="this.value = this.value.replace(/[^0-9() -]/g, '').slice(0, 20)"
        >
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Nova Senha (opcional)</label>
        <input 
          id="swal-password" 
          type="password" 
          class="swal2-input" 
          placeholder="Opcional; mínimo de 8 caracteres"
        >
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Tipo de Usuário</label>
        <select id="swal-tipo" class="swal2-input">
          <option value="admin" ${
            userTipo === "admin" ? "selected" : ""
          }>Administrador</option>
          <option value="vendedor" ${
            userTipo === "vendedor" ? "selected" : ""
          }>Vendedor</option>
          <option value="contador" ${
            userTipo === "contador" ? "selected" : ""
          }>Contador</option>
          <option value="usuario" ${
            userTipo === "usuario" ? "selected" : ""
          }>Usuário</option>
        </select>
      </div>
    </div>`,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Salvar Alterações",
      cancelButtonText: "Cancelar",
      preConfirm: () => {
        const email = (
          document.getElementById("swal-email") as HTMLInputElement
        ).value;
        const name = (document.getElementById("swal-name") as HTMLInputElement)
          .value;
        const phone = (
          document.getElementById("swal-phone") as HTMLInputElement
        ).value;
        const password = (
          document.getElementById("swal-password") as HTMLInputElement
        ).value;
        const tipo = (document.getElementById("swal-tipo") as HTMLSelectElement)
          .value as "admin" | "usuario" | "vendedor" | "contador";

        if (!email) {
          Swal.showValidationMessage("Email é obrigatório");
          return false;
        }

        if (password.length > 0 && password.length < 8) {
          Swal.showValidationMessage(
            "A nova senha deve ter pelo menos 8 caracteres"
          );
          return false;
        }

        const phoneClean = unformatPhone(phone);

        return { email, name, phone: phoneClean, password, tipo };
      },
    });

    if (result.isConfirmed && result.value) {
      try {
        const formValues = result.value;
        const response = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update", id: user.id, ...formValues }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Erro ao atualizar usuário");

        if (authenticatedUser?.id === user.id) {
          let sessionRefreshed = false;
          try {
            const { data: sessionData, error: sessionError } =
              await supabase.auth.refreshSession();
            if (sessionError) throw sessionError;
            sessionRefreshed = sessionData.session !== null;
          } catch (error) {
            console.error(
              "Erro ao atualizar a sessão após editar a própria conta:",
              error,
            );
          }

          if (!sessionRefreshed) {
            await Swal.fire({
              icon: "success",
              title: "Alterações salvas",
              text: "Sua sessão expirou. Entre novamente com as credenciais atualizadas.",
            });
            await logout();
            router.replace("/login");
            return;
          }
        }

        Swal.fire({
          icon: "success",
          title: "Sucesso!",
          text: "Usuário atualizado com sucesso!",
          timer: 2000,
          showConfirmButton: false,
        });

        await loadUsers();
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : "Erro desconhecido";
        console.error("Erro ao atualizar usuário:", error);
        Swal.fire(
          "Erro",
          `Erro ao atualizar usuário: ${errorMessage}`,
          "error"
        );
      }
    }
  };

  const handleDeleteUser = async (user: User) => {
    if (!user.hasProfile) return;

    const result = await Swal.fire({
      title: "Tem certeza?",
      text: `Você está prestes a excluir ${user.email}. Se houver pedidos ou outros registros vinculados, a conta será desativada para preservar o histórico.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Sim, excluir!",
      cancelButtonText: "Cancelar",
      reverseButtons: true,
    });

    if (result.isConfirmed) {
      try {
        const response = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", id: user.id }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Erro ao excluir usuário");

        if (data.deactivated) {
          await loadUsers();
          Swal.fire({
            icon: "warning",
            title: "Conta desativada",
            text: data.message,
            confirmButtonText: "Entendi",
          });
          return;
        }

        Swal.fire({
          icon: "success",
          title: "Excluído!",
          text: "Usuário excluído com sucesso!",
          timer: 2000,
          showConfirmButton: false,
        });

        await loadUsers();
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : "Erro desconhecido";
        console.error("Erro ao excluir usuário:", error);
        Swal.fire("Erro", `Erro ao excluir usuário: ${errorMessage}`, "error");
      }
    }
  };

  const handleViewUser = (user: User) => {
    const userTipo = getUserTipo(user.id, user.email);
    const currentPhone = user.user_metadata?.phone || user.phone || "";

    Swal.fire({
      title: "Detalhes do Usuário",
      html: `
      <div class="text-left space-y-3">
        <div>
          <strong>ID:</strong><br>
          <span class="text-sm">${user.id}</span>
        </div>
        <div>
          <strong>Email:</strong><br>
          ${user.email}
        </div>
        <div>
          <strong>Nome:</strong><br>
          ${user.user_metadata?.name || "Não informado"}
        </div>
        <div>
          <strong>Telefone:</strong><br>
          ${currentPhone ? formatPhone(currentPhone) : "Não informado"}
        </div>
        <div>
          <strong>Tipo:</strong><br>
          <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            userTipo === "admin"
              ? "bg-purple-100 text-purple-800"
              : userTipo === "vendedor"
              ? "bg-blue-100 text-blue-800"
              : userTipo === "contador"
              ? "bg-green-100 text-green-800"
              : "bg-gray-100 text-gray-800"
          }">
            ${userTipo === "contador" ? "Contador" : userTipo}
          </span>
        </div>
        <div>
          <strong>Criado em:</strong><br>
          ${new Date(user.created_at).toLocaleString("pt-BR")}
        </div>
        <div>
          <strong>Último acesso:</strong><br>
          ${
            user.last_sign_in_at
              ? new Date(user.last_sign_in_at).toLocaleString("pt-BR")
              : "Nunca acessou"
          }
        </div>
        <div>
          <strong>Status:</strong><br>
          <span class="${
            user.ativo ? "text-green-600" : "text-gray-600"
          }">
            ${user.ativo ? "Ativo" : "Desativado"}
          </span>
        </div>
      </div>
    `,
      icon: "info",
      confirmButtonText: "Fechar",
      width: "600px",
    });
  };

  const handleToggleUserStatus = async (user: User) => {
    if (!user.hasProfile) return;

    const newStatus = !user.ativo;
    const action = newStatus ? "ativar" : "desativar";

    const result = await Swal.fire({
      title: `Confirmar ${action} usuário?`,
      text: newStatus
        ? `Deseja reativar ${user.email}?`
        : `Deseja desativar ${user.email}? O acesso será bloqueado e o histórico preservado.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: `Sim, ${action}`,
      cancelButtonText: "Cancelar",
    });

    if (result.isConfirmed) {
      try {
        const response = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "set_active", id: user.id, active: newStatus }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Erro ao ${action} usuário`);

        await loadUsers();
        Swal.fire({
          icon: "success",
          title: newStatus ? "Usuário reativado" : "Usuário desativado",
          text: newStatus
            ? "O acesso do usuário foi reativado."
            : "O acesso foi bloqueado e o histórico foi preservado.",
          timer: 2500,
          showConfirmButton: false,
        });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : "Erro desconhecido";
        console.error(`Erro ao ${action} usuário:`, error);
        Swal.fire(
          "Erro",
          `Erro ao ${action} usuário: ${errorMessage}`,
          "error"
        );
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pl-12 lg:pl-0">
        <h1 className="text-2xl font-bold sm:text-3xl">Gerenciar Usuários</h1>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Adicionar Novo Usuário</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  type="email"
                  placeholder="Email"
                  value={newUser.email}
                  onChange={(e) =>
                    setNewUser({ ...newUser, email: e.target.value })
                  }
                  required
                  className="pl-10"
                />
              </div>
              <div className="relative">
                <Key className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  type="password"
                  placeholder="Senha (mínimo 8 caracteres)"
                  value={newUser.password}
                  onChange={(e) =>
                    setNewUser({ ...newUser, password: e.target.value })
                  }
                  required
                  minLength={8}
                  className="pl-10"
                />
              </div>
            </div>
            <Button type="submit" disabled={loading} className="gap-2">
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Criando...
                </>
              ) : (
                <>
                  <User className="h-4 w-4" />
                  Criar Usuário
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Usuários do Sistema {!usersLoading && `(${users.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {usersLoading && <UsersTableSkeleton />}
          <div
            className={`rounded-md xl:border ${usersLoading ? "hidden" : ""}`}
          >
            <Table className="block w-full xl:table">
              <TableHeader className="hidden xl:table-header-group">
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Criado em</TableHead>
                  <TableHead>Último acesso</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="block xl:table-row-group">
                {users.map((user) => {
                  const userTipo = getUserTipo(user.id, user.email);
                  return (
                    <TableRow
                      key={user.id}
                      className="mb-3 block rounded-lg border bg-white px-3 py-2 shadow-sm transition-colors hover:bg-gray-50 xl:mb-0 xl:table-row xl:rounded-none xl:border-0 xl:bg-transparent xl:p-0 xl:shadow-none"
                    >
                      <TableCell className="flex min-w-0 flex-col items-start gap-1 border-b py-2 whitespace-normal last:border-0 xl:table-cell xl:border-0 xl:px-2 xl:py-2 xl:whitespace-nowrap">
                        <span className="text-xs font-medium uppercase text-gray-500 xl:hidden">
                          Usuário
                        </span>
                        <div className="flex w-full min-w-0 flex-col text-left">
                          <span className="break-words font-semibold">
                            {user.email}
                          </span>
                          {user.user_metadata?.name && (
                            <span className="break-words text-sm text-gray-600">
                              {user.user_metadata.name}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="flex items-start justify-between gap-3 border-b py-2 whitespace-normal last:border-0 xl:table-cell xl:border-0 xl:px-2 xl:py-2 xl:whitespace-nowrap">
                        <span className="w-20 shrink-0 pt-1 text-xs font-medium uppercase text-gray-500 xl:hidden">
                          Tipo
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            userTipo === "admin"
                              ? "bg-purple-100 text-purple-800"
                              : userTipo === "vendedor"
                              ? "bg-blue-100 text-blue-800"
                              : userTipo === "contador"
                              ? "bg-green-100 text-green-800"
                              : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {userTipo === "contador" ? "Contador" : userTipo}
                        </span>
                      </TableCell>
                      <TableCell className="flex items-start justify-between gap-3 border-b py-2 whitespace-normal last:border-0 xl:table-cell xl:border-0 xl:px-2 xl:py-2 xl:whitespace-nowrap">
                        <span className="w-20 shrink-0 pt-1 text-xs font-medium uppercase text-gray-500 xl:hidden">
                          Criado em
                        </span>
                        <div className="flex flex-1 flex-col text-right xl:text-left">
                          <span>
                            {new Date(user.created_at).toLocaleDateString(
                              "pt-BR"
                            )}
                          </span>
                          <span className="text-sm text-gray-500">
                            {new Date(user.created_at).toLocaleTimeString(
                              "pt-BR"
                            )}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="flex items-start justify-between gap-3 border-b py-2 whitespace-normal last:border-0 xl:table-cell xl:border-0 xl:px-2 xl:py-2 xl:whitespace-nowrap">
                        <span className="w-20 shrink-0 pt-1 text-xs font-medium uppercase text-gray-500 xl:hidden">
                          Último acesso
                        </span>
                        {user.last_sign_in_at ? (
                          <div className="flex flex-1 flex-col text-right xl:text-left">
                            <span>
                              {new Date(
                                user.last_sign_in_at
                              ).toLocaleDateString("pt-BR")}
                            </span>
                            <span className="text-sm text-gray-500">
                              {new Date(
                                user.last_sign_in_at
                              ).toLocaleTimeString("pt-BR")}
                            </span>
                          </div>
                        ) : (
                          <span className="flex-1 text-right text-gray-400 italic xl:text-left">
                            Nunca acessou
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="flex items-start justify-between gap-3 border-b py-2 whitespace-normal last:border-0 xl:table-cell xl:border-0 xl:px-2 xl:py-2 xl:whitespace-nowrap">
                        <span className="w-20 shrink-0 pt-1 text-xs font-medium uppercase text-gray-500 xl:hidden">
                          Status
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            user.ativo
                              ? "bg-green-100 text-green-800"
                              : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {!user.hasProfile
                            ? "Sem perfil interno"
                            : user.ativo
                            ? "Ativo"
                            : "Desativado"}
                        </span>
                      </TableCell>
                      <TableCell className="flex flex-col items-start gap-1 py-2 whitespace-normal xl:table-cell xl:px-2 xl:py-2 xl:whitespace-nowrap">
                        <span className="text-xs font-medium uppercase text-gray-500 xl:hidden">
                          Ações
                        </span>
                        <div className="flex w-full min-w-0 flex-wrap justify-start gap-1 xl:w-auto xl:flex-nowrap xl:justify-end">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleViewUser(user)}
                            aria-label="Visualizar usuário"
                            title="Visualizar usuário"
                            className="h-10 w-10 xl:h-8 xl:w-8"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEditUser(user)}
                            aria-label="Editar usuário"
                            title="Editar usuário"
                            className="h-10 w-10 xl:h-8 xl:w-8"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleToggleUserStatus(user)}
                            title={
                              user.ativo
                                ? "Desativar usuário"
                                : "Ativar usuário"
                            }
                            aria-label={
                              user.ativo
                                ? "Desativar usuário"
                                : "Ativar usuário"
                            }
                            className="h-10 w-10 xl:h-8 xl:w-8"
                            disabled={!user.hasProfile}
                          >
                            {user.ativo ? (
                              <Ban className="h-4 w-4" />
                            ) : (
                              <CheckCircle className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteUser(user)}
                            aria-label="Excluir usuário"
                            title="Excluir usuário"
                            className="h-10 w-10 text-red-600 hover:text-red-700 hover:bg-red-50 xl:h-8 xl:w-8"
                            disabled={!user.hasProfile}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {!usersLoading && users.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <User className="h-12 w-12 mx-auto text-gray-300 mb-4" />
              <p>Nenhum usuário encontrado</p>
              <p className="text-sm">
                Crie seu primeiro usuário usando o formulário acima
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}