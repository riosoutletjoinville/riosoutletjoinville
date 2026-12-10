import { NextRequest, NextResponse } from "next/server";
import { clienteAuthService } from "@/lib/cliente-auth";
import { getAdminClient } from "@/lib/supabase-admin";
import { getStaffActor } from "@/lib/admin-access";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> } 
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }

  const adminClient = getAdminClient();
  const customerToken = request.cookies.get("cliente_token")?.value;
  let query = adminClient
    .from("pedidos")
    .select("status, payment_method")
    .eq("id", id);

  if (customerToken) {
    const { cliente } = await clienteAuthService.verificarSessao(customerToken);
    if (!cliente || !cliente.ativo || !cliente.ativo_login) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
    query = query.eq("cliente_id", cliente.id);
  } else {
    const actor = await getStaffActor(["admin", "usuario", "vendedor", "contador"]);
    if (!actor.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: actor.status });
    }
  }

  const { data: pedido, error } = await query.maybeSingle();
  if (error) {
    console.error("Erro ao consultar status do pedido:", error);
    return NextResponse.json({ error: "Não foi possível consultar o pedido" }, { status: 500 });
  }
  if (!pedido) {
    return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  }

  return NextResponse.json({
    status: pedido.status,
    payment_method: pedido.payment_method,
  });
}