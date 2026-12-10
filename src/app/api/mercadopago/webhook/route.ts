import { NextRequest, NextResponse } from "next/server";
import { mercadoPagoService } from "@/lib/mercadopago";
import { getAdminClient } from "@/lib/supabase-admin";

const statusMap: Record<string, string> = {
  approved: "pago",
  pending: "pendente",
  in_process: "processando",
  authorized: "autorizado",
  in_mediation: "em_mediacao",
  rejected: "recusado",
  cancelled: "cancelado",
  refunded: "reembolsado",
  charged_back: "estornado",
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const paymentId = body?.type === "payment" && body?.data?.id
      ? String(body.data.id)
      : "";

    if (!paymentId || !/^\d+$/.test(paymentId)) {
      return NextResponse.json({ received: true });
    }

    const payment = await mercadoPagoService.getPayment(paymentId);
    if (!payment.external_reference || !/^[0-9a-f-]{36}$/i.test(payment.external_reference)) {
      console.warn("Notificação de pagamento sem referência de pedido válida", { payment_id: paymentId });
      return NextResponse.json({ received: true });
    }

    const adminClient = getAdminClient();
    const { data: order, error: orderError } = await adminClient
      .from("pedidos")
      .select("id, total, status, payment_id")
      .eq("id", payment.external_reference)
      .maybeSingle();

    if (orderError) throw orderError;
    if (!order) {
      console.warn("Pagamento recebido para pedido inexistente", { payment_id: paymentId });
      return NextResponse.json({ received: true });
    }

    const expectedCents = Math.round(Number(order.total) * 100);
    const receivedCents = Math.round(Number(payment.transaction_amount) * 100);
    if (
      payment.external_reference !== order.id ||
      payment.currency_id !== "BRL" ||
      !Number.isFinite(expectedCents) ||
      expectedCents <= 0 ||
      receivedCents !== expectedCents
    ) {
      console.error("Pagamento não corresponde ao total persistido do pedido", {
        pedido_id: order.id,
        payment_id: paymentId,
        currency: payment.currency_id,
      });
      return NextResponse.json({ received: true });
    }

    const nextStatus = statusMap[payment.status] || "pendente";
    const { error: updateError } = await adminClient
      .from("pedidos")
      .update({
        status: nextStatus,
        payment_id: paymentId,
        payment_method: payment.payment_method_id,
        installments: payment.installments,
        status_detail: payment.status_detail,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (updateError) throw updateError;

    if (payment.status === "approved" && order.status !== "pago") {
      const { data: orderItems, error: itemsError } = await adminClient
        .from("pedido_itens")
        .select("produto_id, variacao_id, quantidade, preco_unitario")
        .eq("pedido_id", order.id);
      if (itemsError) throw itemsError;

      const { data: existingFinanceiro, error: financeLookupError } = await adminClient
        .from("financeiro")
        .select("id")
        .eq("pedido_id", order.id)
        .maybeSingle();
      if (financeLookupError) throw financeLookupError;

      if (!existingFinanceiro) {
        const { error } = await adminClient.from("financeiro").insert({
          tipo: "entrada",
          descricao: `Pagamento Pedido #${order.id}`,
          valor: payment.transaction_amount,
          categoria: "vendas",
          data_movimento: new Date().toISOString().split("T")[0],
          pedido_id: order.id,
          tipo_movimento: "entrada",
          status: "confirmado",
          payment_id: paymentId,
        });
        if (error) throw error;
      }

      const { data: existingStockEntries, error: stockLookupError } = await adminClient
        .from("baixas_estoque")
        .select("id")
        .eq("pedido_id", order.id)
        .limit(1);
      if (stockLookupError) throw stockLookupError;

      if (!existingStockEntries?.length) {
        for (const item of orderItems || []) {
          const { error } = await adminClient.from("baixas_estoque").insert({
            produto_id: item.produto_id,
            variacao_id: item.variacao_id,
            quantidade: item.quantidade,
            motivo: "venda",
            preco_unitario: item.preco_unitario,
            pedido_id: order.id,
            tipo_ajuste: "saida",
            created_at: new Date().toISOString(),
          });
          if (error) throw error;
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Erro no webhook de pagamento:", error);
    return NextResponse.json(
      { received: false, error: "Falha ao processar notificação" },
      { status: 500 },
    );
  }
}
