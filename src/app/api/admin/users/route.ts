import { NextRequest, NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-access";
import { getAdminClient } from "@/lib/supabase-admin";

const userTypes = new Set(["admin", "usuario", "vendedor", "contador"]);

function isEmail(value: unknown): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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
        typeof id !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(id) ||
        !isEmail(email) ||
        typeof name !== "string" ||
        typeof phone !== "string" ||
        !userTypes.has(tipo) ||
        (password !== undefined && (typeof password !== "string" || password.length < 8))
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
      if (password) updateData.password = password;

      const { error: authError } = await adminClient.auth.admin.updateUserById(id, updateData);
      if (authError) throw authError;

      const { error: profileError } = await adminClient.from("usuarios").upsert({
        id,
        email: updateData.email,
        nome: name.trim(),
        phone: phone.trim(),
        tipo,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" });
      if (profileError) throw profileError;

      return NextResponse.json({ success: true });
    }

    if (body.action === "delete") {
      if (
        typeof body.id !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(body.id) ||
        body.id === actor.user.id
      ) {
        return NextResponse.json({ error: "Usuário inválido" }, { status: 400 });
      }

      const { error } = await adminClient.auth.admin.deleteUser(body.id);
      if (error) throw error;

      const { error: profileError } = await adminClient.from("usuarios").delete().eq("id", body.id);
      if (profileError) throw profileError;

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  } catch (error) {
    console.error("Erro na API de usuários administrativos:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o usuário" }, { status: 500 });
  }
}
