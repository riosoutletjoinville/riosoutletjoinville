// src/app/api/clientes/nfe/route.ts (versão alternativa)
import { NextRequest, NextResponse } from "next/server";
import { clienteAuthService } from "@/lib/cliente-auth";
import { getAdminClient } from "@/lib/supabase-admin";

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("cliente_token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { cliente } = await clienteAuthService.verificarSessao(token);
    if (!cliente || !cliente.ativo || !cliente.ativo_login) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const requestedCustomerId = searchParams.get("cliente_id");
    if (requestedCustomerId && requestedCustomerId !== cliente.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 403 });
    }

    const adminClient = getAdminClient();
    let pedidosQuery = adminClient
      .from("pedidos")
      .select("id, numero")
      .eq("cliente_id", cliente.id);
    const pedidoId = searchParams.get("pedido");
    if (pedidoId) pedidosQuery = pedidosQuery.eq("id", pedidoId);

    const { data: pedidos, error: pedidosError } = await pedidosQuery;
    if (pedidosError) throw pedidosError;
    if (!pedidos?.length) return NextResponse.json({ nfe: [] });

    const pedidosMap = new Map(pedidos.map((pedido) => [pedido.id, pedido]));
    const { data: invoices, error: nfeError } = await adminClient
      .from("notas_fiscais")
      .select("id, numero_nf, serie_nf, chave_acesso, status, data_emissao, valor_total, pedido_id, caminho_xml, caminho_danfe, xml, xml_nf, danfe_url")
      .in("pedido_id", pedidos.map((pedido) => pedido.id))
      .order("data_emissao", { ascending: false });
    if (nfeError) throw nfeError;

    const nfeFormatadas = (invoices || []).map((item) => ({
      id: item.id,
      numero_nf: item.numero_nf || "--",
      serie_nf: item.serie_nf || "1",
      chave_acesso: item.chave_acesso || "--",
      status: item.status || "pendente",
      data_emissao: item.data_emissao || new Date().toISOString(),
      valor_total: item.valor_total || 0,
      pedido_id: item.pedido_id,
      pedido_numero: pedidosMap.get(item.pedido_id)?.numero || `PED-${item.pedido_id.slice(0, 8)}`,
      danfe_url: item.caminho_danfe || item.danfe_url
        ? `/api/nfe/${item.id}/documento?tipo=danfe`
        : null,
      xml_url: item.caminho_xml || item.xml || item.xml_nf
        ? `/api/nfe/${item.id}/documento?tipo=xml`
        : null,
    }));

    return NextResponse.json({ nfe: nfeFormatadas });
  } catch (error) {
    console.error("Erro ao buscar notas fiscais do cliente:", error);
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 });
  }
}