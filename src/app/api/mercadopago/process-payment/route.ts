import { NextRequest, NextResponse } from "next/server";
import { mercadoPagoService } from "@/lib/mercadopago";
import { clienteAuthService } from "@/lib/cliente-auth";
import { getAdminClient } from "@/lib/supabase-admin";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const externalReference = typeof body.external_reference === "string"
      ? body.external_reference
      : "";
    if (!/^[0-9a-f-]{36}$/i.test(externalReference)) {
      return NextResponse.json({ error: "Referência do pedido inválida" }, { status: 400 });
    }

    if (typeof body.token !== "string" || typeof body.payment_method_id !== "string") {
      return NextResponse.json({ error: "Dados de pagamento inválidos" }, { status: 400 });
    }

    const adminClient = getAdminClient();
    const { data: order, error: orderError } = await adminClient
      .from("pedidos")
      .select(`
        id, total, cliente_id, tipo_checkout, status, payment_id,
        clientes:cliente_id (email, cpf, cnpj, tipo_cliente)
      `)
      .eq("id", externalReference)
      .maybeSingle();

    if (orderError) throw orderError;
    if (!order) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
    if (["pago", "approved", "cancelado", "reembolsado"].includes(order.status)) {
      return NextResponse.json({ error: "Pedido não aceita pagamento" }, { status: 409 });
    }

    const sessionToken = request.cookies.get("cliente_token")?.value;
    if (sessionToken) {
      const { cliente } = await clienteAuthService.verificarSessao(sessionToken);
      if (!cliente || cliente.id !== order.cliente_id) {
        return NextResponse.json({ error: "Pedido não pertence à sessão" }, { status: 403 });
      }
    } else if (order.tipo_checkout !== "guest") {
      return NextResponse.json({ error: "Autenticação necessária" }, { status: 401 });
    }

    const customer = order.clientes as {
      email?: string;
      cpf?: string;
      cnpj?: string;
      tipo_cliente?: string;
    } | null;
    if (!customer?.email) {
      return NextResponse.json({ error: "Cliente do pedido não encontrado" }, { status: 409 });
    }

    const installments = body.installments === undefined ? 1 : Number(body.installments);
    if (!Number.isInteger(installments) || installments < 1 || installments > 12) {
      return NextResponse.json({ error: "Número de parcelas inválido" }, { status: 400 });
    }

    const isCompany = customer.tipo_cliente === "juridica";
    const document = (isCompany ? customer.cnpj : customer.cpf)?.replace(/\D/g, "");
    const payment = await mercadoPagoService.processPayment({
      transaction_amount: Math.round(Number(order.total) * 100) / 100,
      token: body.token,
      payment_method_id: body.payment_method_id,
      installments,
      issuer_id: typeof body.issuer_id === "string" ? body.issuer_id : undefined,
      description: `Pedido #${order.id}`,
      external_reference: order.id,
      payer: {
        email: customer.email,
        ...(document && {
          identification: { type: isCompany ? "CNPJ" : "CPF", number: document },
        }),
      },
    });

    if (
      payment.external_reference !== order.id ||
      payment.currency_id !== "BRL" ||
      Math.round(Number(payment.transaction_amount) * 100) !== Math.round(Number(order.total) * 100)
    ) {
      console.error("Resposta do provedor não corresponde ao total do pedido", {
        pedido_id: order.id,
        payment_id: payment.id,
      });
      return NextResponse.json({ error: "Pagamento não corresponde ao pedido" }, { status: 409 });
    }

    if (payment.status === "approved" || payment.status === "pending") {
      const status = payment.status === "approved" ? "pago" : "pendente";
      const { error } = await adminClient
        .from("pedidos")
        .update({
          status,
          payment_id: String(payment.id),
          payment_method: payment.payment_method_id,
          installments: payment.installments,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);
      if (error) throw error;

      return NextResponse.json({
        success: true,
        payment_id: payment.id,
        status: payment.status,
      });
    }

    return NextResponse.json(
      { success: false, error: `Pagamento não aprovado: ${payment.status}`, status: payment.status },
      { status: 400 },
    );
  } catch (error) {
    console.error("Erro ao processar pagamento:", error);
    return NextResponse.json({ success: false, error: "Erro ao processar pagamento" }, { status: 500 });
  }
}
