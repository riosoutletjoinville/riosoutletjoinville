import { NextRequest, NextResponse } from "next/server";
import { mercadoPagoService } from "@/lib/mercadopago";
import { clienteAuthService } from "@/lib/cliente-auth";
import { getAdminClient } from "@/lib/supabase-admin";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const pedidoId = typeof body.pedido_id === "string" ? body.pedido_id : "";
    if (!pedidoId || !/^[0-9a-f-]{36}$/i.test(pedidoId)) {
      return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
    }

    const adminClient = getAdminClient();
    const { data: pedido, error } = await adminClient
      .from("pedidos")
      .select(`
        id, total, status, payment_id, payment_method, qr_code, qr_code_base64,
        pix_expiration, cliente_id, tipo_checkout,
        clientes:cliente_id (
          id, email, nome, sobrenome, cpf, cnpj, tipo_cliente, razao_social
        )
      `)
      .eq("id", pedidoId)
      .maybeSingle();

    if (error) throw error;
    if (!pedido) {
      return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
    }

    const token = request.cookies.get("cliente_token")?.value;
    if (token) {
      const { cliente } = await clienteAuthService.verificarSessao(token);
      if (!cliente || cliente.id !== pedido.cliente_id) {
        return NextResponse.json({ error: "Pedido não pertence à sessão" }, { status: 403 });
      }
    } else if (pedido.tipo_checkout !== "guest") {
      return NextResponse.json({ error: "Autenticação necessária" }, { status: 401 });
    }

    if (["pago", "approved", "cancelado", "reembolsado"].includes(pedido.status)) {
      return NextResponse.json({ error: "Pedido não aceita novo pagamento" }, { status: 409 });
    }

    if (
      pedido.qr_code &&
      pedido.qr_code_base64 &&
      pedido.pix_expiration &&
      new Date(pedido.pix_expiration).getTime() > Date.now()
    ) {
      return NextResponse.json({
        success: true,
        qr_code: pedido.qr_code,
        qr_code_base64: pedido.qr_code_base64,
        payment_id: pedido.payment_id,
        status: pedido.status,
      });
    }

    const amount = Number(pedido.total);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Total do pedido inválido" }, { status: 409 });
    }

    const customer = pedido.clientes as {
      email?: string;
      nome?: string;
      sobrenome?: string;
      cpf?: string;
      cnpj?: string;
      tipo_cliente?: string;
      razao_social?: string;
    } | null;
    if (!customer?.email) {
      return NextResponse.json({ error: "Cliente do pedido não encontrado" }, { status: 409 });
    }

    const isCompany = customer.tipo_cliente === "juridica";
    const document = (isCompany ? customer.cnpj : customer.cpf)?.replace(/\D/g, "");
    const response = await mercadoPagoService.createPixPayment({
      transaction_amount: Math.round(amount * 100) / 100,
      description: `Pedido #${pedido.id}`,
      payer: {
        email: customer.email,
        ...(document && {
          identification: {
            type: isCompany ? "CNPJ" : "CPF",
            number: document,
          },
        }),
        name: isCompany
          ? customer.razao_social || undefined
          : `${customer.nome || ""} ${customer.sobrenome || ""}`.trim() || undefined,
      },
      external_reference: pedido.id,
    });

    const transactionData = response.point_of_interaction?.transaction_data;
    if (!transactionData?.qr_code || !transactionData.qr_code_base64) {
      throw new Error("Mercado Pago não retornou os dados do PIX");
    }

    const { error: updateError } = await adminClient
      .from("pedidos")
      .update({
        payment_id: String(response.id),
        payment_method: "pix",
        status: "aguardando_pagamento",
        qr_code: transactionData.qr_code,
        qr_code_base64: transactionData.qr_code_base64,
        pix_expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", pedido.id);

    if (updateError) throw updateError;

    return NextResponse.json({
      success: true,
      qr_code: transactionData.qr_code,
      qr_code_base64: transactionData.qr_code_base64,
      ticket_url: transactionData.ticket_url,
      payment_id: response.id,
      status: response.status,
    });
  } catch (error) {
    console.error("Erro ao criar pagamento PIX:", error);
    return NextResponse.json(
      { success: false, error: "Erro ao gerar PIX" },
      { status: 500 },
    );
  }
}
