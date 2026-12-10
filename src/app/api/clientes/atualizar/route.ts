import { NextRequest, NextResponse } from "next/server";
import { clienteAuthService } from "@/lib/cliente-auth";
import { getAdminClient } from "@/lib/supabase-admin";

const editableFields = new Set([
  "nome",
  "sobrenome",
  "telefone",
  "cpf",
  "razao_social",
  "nome_fantasia",
  "cnpj",
  "inscricao_estadual",
  "inscricao_municipal",
  "endereco",
  "numero",
  "complemento",
  "bairro",
  "cidade",
  "estado",
  "cep",
  "tipo_cliente",
]);

export async function PUT(request: NextRequest) {
  try {
    const token = request.cookies.get("cliente_token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Sessão inválida" }, { status: 401 });
    }

    const { cliente } = await clienteAuthService.verificarSessao(token);
    if (!cliente || !cliente.ativo || !cliente.ativo_login) {
      return NextResponse.json({ error: "Sessão inválida" }, { status: 401 });
    }

    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    const changes = Object.fromEntries(
      Object.entries(body).filter(([key, value]) =>
        editableFields.has(key) && typeof value === "string"
      ),
    );

    if (Object.keys(changes).length === 0 || Object.keys(changes).length !== Object.keys(body).length) {
      return NextResponse.json({ error: "Campos de perfil inválidos" }, { status: 400 });
    }

    const { data: updated, error } = await getAdminClient()
      .from("clientes")
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq("id", cliente.id)
      .select("id, nome, sobrenome, email, telefone, cpf, razao_social, nome_fantasia, cnpj, inscricao_estadual, inscricao_municipal, endereco, numero, complemento, bairro, cidade, estado, cep, tipo_cliente, ativo, ativo_login")
      .single();

    if (error) throw error;

    return NextResponse.json({ cliente: updated });
  } catch (error) {
    console.error("Erro ao atualizar perfil do cliente:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o perfil" }, { status: 500 });
  }
}
