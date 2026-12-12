import { NextRequest, NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-access";
import { getAdminClient } from "@/lib/supabase-admin";

const userTypes = new Set(["admin", "usuario", "vendedor", "contador"]);

const userHistoryReferences = [
  { table: "baixas_estoque", column: "usuario_id" },
  { table: "certificados_a3", column: "usuario_id" },
  { table: "clientes", column: "created_by" },
  { table: "configuracoes_fiscais", column: "usuario_id" },
  { table: "financeiro", column: "usuario_id" },
  { table: "mercado_livre_tokens", column: "user_id" },
  { table: "notifications", column: "user_id" },
  { table: "parcela_negociacoes", column: "usuario_id" },
  { table: "parcela_pagamentos", column: "usuario_id" },
  { table: "pedidos", column: "usuario_id" },
  { table: "pre_pedidos", column: "usuario_id" },
] as const;

function isEmail(value: unknown): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function findUserHistoryReferences(
  adminClient: ReturnType<typeof getAdminClient>,
  userId: string,
) {
  const results = await Promise.all(
    userHistoryReferences.map(async ({ table, column }) => {
      const { count, error } = await adminClient
        .from(table)
        .select(column, { count: "exact", head: true })
        .eq(column, userId);

      if (error) throw error;

      return count ? table : null;
    }),
  );

  return results.filter(
    (table): table is (typeof userHistoryReferences)[number]["table"] => table !== null,
  );
}

async function updateUserActive(
  adminClient: ReturnType<typeof getAdminClient>,
  userId: string,
  active: boolean,
) {
  if (active) {
    const { error: authError } = await adminClient.auth.admin.updateUserById(userId, {
      ban_duration: "none",
    });
    if (authError) throw authError;
  }

  const { error: profileError } = await adminClient
    .from("usuarios")
    .update({ ativo: active, updated_at: new Date().toISOString() })
    .eq("id", userId);

  if (profileError) throw profileError;
}

async function ensureAnotherActiveAdmin(
  adminClient: ReturnType<typeof getAdminClient>,
  userType: string,
  active: boolean,
  currentlyActive: boolean,
) {
  if (userType !== "admin" || active || !currentlyActive) return true;

  const { count, error } = await adminClient
    .from("usuarios")
    .select("id", { count: "exact", head: true })
    .eq("tipo", "admin")
    .eq("ativo", true);

  if (error) throw error;
  return (count ?? 0) > 1;
}

export async function GET() {
  try {
    const actor = await getAdminActor();
    if (!actor.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: actor.status });
    }

    const adminClient = getAdminClient();
    const [{ data: authData, error: authError }, { data: profiles, error: profileError }] =
      await Promise.all([
        adminClient.auth.admin.listUsers({ perPage: 1000 }),
        adminClient
          .from("usuarios")
          .select("id, nome, email, tipo, ativo, created_at, updated_at, phone")
          .order("created_at", { ascending: false }),
      ]);

    if (authError) throw authError;
    if (profileError) throw profileError;

    return NextResponse.json({
      users: authData.users,
      usuarios: profiles || [],
    });
  } catch (error) {
    console.error("Erro ao listar usuários administrativos:", error);
    return NextResponse.json({ error: "Não foi possível listar usuários" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await getAdminActor();
    if (!actor.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: actor.status });
    }

    const body = await request.json();
    const adminClient = getAdminClient();

    if (body.action === "create") {
      if (!isEmail(body.email) || typeof body.password !== "string" || body.password.length < 8) {
        return NextResponse.json({ error: "Email ou senha inválidos" }, { status: 400 });
      }

      const { data, error } = await adminClient.auth.admin.createUser({
        email: body.email.trim().toLowerCase(),
        password: body.password,
        email_confirm: true,
        user_metadata: { created_via: "admin_dashboard" },
      });
      if (error) throw error;

      const { error: profileError } = await adminClient.from("usuarios").upsert({
        id: data.user.id,
        email: data.user.email,
        nome: "",
        tipo: "usuario",
        ativo: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" });

      if (profileError) {
        const { error: rollbackError } = await adminClient.auth.admin.deleteUser(data.user.id);
        if (rollbackError) console.error("Erro ao desfazer criação de usuário:", rollbackError);
        throw profileError;
      }

      return NextResponse.json({ success: true });
    }

    if (body.action === "update") {
      const { id, email, name, phone, password, tipo } = body;
      if (
        password !== undefined &&
        password !== "" &&
        (typeof password !== "string" || password.length < 8)
      ) {
        return NextResponse.json(
          { error: "A nova senha deve ter pelo menos 8 caracteres" },
          { status: 400 },
        );
      }

      if (
        typeof id !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(id) ||
        !isEmail(email) ||
        typeof name !== "string" ||
        typeof phone !== "string" ||
        !userTypes.has(tipo)
      ) {
        return NextResponse.json({ error: "Dados do usuário inválidos" }, { status: 400 });
      }

      const updateData: {
        email: string;
        user_metadata: Record<string, unknown>;
        password?: string;
      } = {
        email: email.trim().toLowerCase(),
        user_metadata: { name: name.trim(), phone: phone.trim() },
      };
      if (typeof password === "string" && password.length > 0) {
        updateData.password = password;
      }

      const { data: currentProfile, error: currentProfileError } = await adminClient
        .from("usuarios")
        .select("tipo, ativo")
        .eq("id", id)
        .maybeSingle();

      if (currentProfileError) throw currentProfileError;
      if (!currentProfile) {
        return NextResponse.json(
          { error: "O usuário não possui perfil interno para atualizar" },
          { status: 404 },
        );
      }

      if (
        currentProfile.tipo === "admin" &&
        currentProfile.ativo &&
        tipo !== "admin" &&
        !(await ensureAnotherActiveAdmin(adminClient, "admin", false, true))
      ) {
        return NextResponse.json(
          { error: "Não é possível remover o último administrador ativo" },
          { status: 409 },
        );
      }

      const { error: authError } = await adminClient.auth.admin.updateUserById(id, updateData);
      if (authError) throw authError;

      const { error: profileError } = await adminClient
        .from("usuarios")
        .update({
          email: updateData.email,
          nome: name.trim(),
          phone: phone.trim(),
          tipo,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (profileError) throw profileError;

      return NextResponse.json({ success: true });
    }

    if (body.action === "set_active") {
      const { id, active } = body;
      if (
        typeof id !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(id) ||
        typeof active !== "boolean" ||
        (!active && id === actor.user.id)
      ) {
        return NextResponse.json({ error: "Dados de status inválidos" }, { status: 400 });
      }

      const { data: profile, error: profileError } = await adminClient
        .from("usuarios")
        .select("tipo, ativo")
        .eq("id", id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile) {
        return NextResponse.json(
          { error: "O usuário não possui perfil interno para alterar o acesso" },
          { status: 404 },
        );
      }

      if (
        !(await ensureAnotherActiveAdmin(
          adminClient,
          profile.tipo,
          active,
          profile.ativo,
        ))
      ) {
        return NextResponse.json(
          { error: "Não é possível desativar o último administrador ativo" },
          { status: 409 },
        );
      }

      await updateUserActive(adminClient, id, active);
      return NextResponse.json({ success: true, active });
    }

    if (body.action === "delete") {
      if (
        typeof body.id !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(body.id) ||
        body.id === actor.user.id
      ) {
        return NextResponse.json({ error: "Usuário inválido" }, { status: 400 });
      }

      const { data: profile, error: profileLookupError } = await adminClient
        .from("usuarios")
        .select("*")
        .eq("id", body.id)
        .maybeSingle();

      if (profileLookupError) throw profileLookupError;
      if (!profile) {
        return NextResponse.json(
          { error: "O usuário não possui perfil interno e não pode ser excluído por aqui" },
          { status: 404 },
        );
      }

      if (
        !(await ensureAnotherActiveAdmin(
          adminClient,
          profile.tipo,
          false,
          profile.ativo,
        ))
      ) {
        return NextResponse.json(
          { error: "Não é possível excluir o último administrador ativo" },
          { status: 409 },
        );
      }

      const historyReferences = await findUserHistoryReferences(adminClient, body.id);
      if (historyReferences.length > 0) {
        await updateUserActive(adminClient, body.id, false);
        return NextResponse.json({
          success: true,
          deactivated: true,
          message:
            "Este usuário possui pedidos ou outros registros vinculados. A conta foi desativada para preservar o histórico.",
        });
      }

      const { error: deleteProfileError } = await adminClient
        .from("usuarios")
        .delete()
        .eq("id", body.id);
      if (deleteProfileError) throw deleteProfileError;

      const { error: deleteAuthError } = await adminClient.auth.admin.deleteUser(body.id);
      if (deleteAuthError) {
        const { error: restoreProfileError } = await adminClient
          .from("usuarios")
          .upsert(
            {
              ...profile,
              ativo: false,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "id" },
          );
        if (restoreProfileError) {
          console.error("Erro ao restaurar perfil após falha ao excluir usuário:", restoreProfileError);
          throw restoreProfileError;
        }

        console.error(
          "Não foi possível excluir o usuário no Supabase Auth; perfil desativado:",
          deleteAuthError,
        );
        return NextResponse.json({
          success: true,
          deleted: false,
          deactivated: true,
          message:
            "A exclusão definitiva falhou no serviço de autenticação. A conta foi desativada no sistema; tente excluir novamente mais tarde.",
        });
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  } catch (error) {
    console.error("Erro na API de usuários administrativos:", error);
    return NextResponse.json(
      { error: "Não foi possível concluir a operação de usuários" },
      { status: 500 },
    );
  }
}
