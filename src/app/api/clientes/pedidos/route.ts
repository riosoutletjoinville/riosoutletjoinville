import { NextRequest, NextResponse } from "next/server";
import { clienteAuthService } from "@/lib/cliente-auth";
import { getAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("cliente_token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Autenticação necessária" }, { status: 401 });
    }

    const { cliente } = await clienteAuthService.verificarSessao(token);
    if (!cliente || !cliente.ativo || !cliente.ativo_login) {
      return NextResponse.json({ error: "Sessão inválida" }, { status: 401 });
    }

    const { data: pedidos, error } = await getAdminClient()
      .from("pedidos")
      .select("id, total, status, data_pedido")
      .eq("cliente_id", cliente.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({
      pedidos: (pedidos || []).map((pedido) => ({
        id: pedido.id,
        numero: `#${pedido.id.slice(-8).toUpperCase()}`,
        total: pedido.total,
        status: pedido.status,
        data_pedido: pedido.data_pedido,
      })),
    });
  } catch (error) {
    console.error("Erro ao buscar pedidos do cliente:", error);
    return NextResponse.json({ error: "Não foi possível buscar pedidos" }, { status: 500 });
  }
}
