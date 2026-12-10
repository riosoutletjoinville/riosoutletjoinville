import { NextRequest, NextResponse } from "next/server";
import { mercadoPagoService } from "@/lib/mercadopago";
import { clienteAuthService } from "@/lib/cliente-auth";
import { getAdminClient } from "@/lib/supabase-admin";
import {
  CheckoutValidationError,
  calculateItemsSubtotal,
  priceCheckoutItems,
  resolveShipping,
} from "@/lib/checkout-pricing";

const baseUrl = process.env.NEXTAUTH_URL || "https://riosoutlet.com.br";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("cliente_token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Autenticação necessária" }, { status: 401 });
    }

    const { cliente } = await clienteAuthService.verificarSessao(token);
    if (!cliente || !cliente.ativo || !cliente.ativo_login) {
      return NextResponse.json({ error: "Sessão inválida" }, { status: 401 });
    }

    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Dados do checkout inválidos" }, { status: 400 });
    }

    const items = await priceCheckoutItems(body.itens);
    const subtotal = calculateItemsSubtotal(items);
    const customer = cliente as typeof cliente & {
      cep?: string;
      email?: string;
      nome?: string;
      sobrenome?: string;
      razao_social?: string;
      cpf?: string;
      cnpj?: string;
      tipo_cliente?: string;
    };
    const shipping = await resolveShipping(request.url, {
      cep: customer.cep || "",
      subtotal,
      items,
      selectedName: typeof body.frete_nome === "string" ? body.frete_nome : undefined,
      selectedDeliveryTime: typeof body.frete_prazo === "string" ? body.frete_prazo : undefined,
    });
    const total = Math.round((subtotal + shipping.value) * 100) / 100;
    const method = body.metodo_pagamento === "pix" ? "pix" : "cartao";
    const installments = body.installments === undefined ? 1 : Number(body.installments);

    if (!Number.isInteger(installments) || installments < 1 || installments > 12) {
      return NextResponse.json({ error: "Número de parcelas inválido" }, { status: 400 });
    }

    const adminClient = getAdminClient();
    let orderId: string;

    if (typeof body.pedido_existente_id === "string") {
      const { data: existingOrder, error } = await adminClient
        .from("pedidos")
        .select("id, total, status, payment_method, payment_id, qr_code, qr_code_base64, pix_expiration")
        .eq("id", body.pedido_existente_id)
        .eq("cliente_id", cliente.id)
        .maybeSingle();

      if (error) throw error;
      if (
        !existingOrder ||
        existingOrder.status === "pago" ||
        Math.round(Number(existingOrder.total) * 100) !== Math.round(total * 100)
      ) {
        return NextResponse.json({ error: "Pedido não encontrado ou carrinho alterado" }, { status: 409 });
      }

      orderId = existingOrder.id;
      if (
        method === "pix" &&
        existingOrder.qr_code &&
        existingOrder.qr_code_base64 &&
        existingOrder.pix_expiration &&
        new Date(existingOrder.pix_expiration).getTime() > Date.now()
      ) {
        return NextResponse.json({
          success: true,
          pedido_id: orderId,
          preference_id: null,
          metodo_pagamento: "pix",
          qr_code: existingOrder.qr_code,
          qr_code_base64: existingOrder.qr_code_base64,
          payment_id: existingOrder.payment_id,
        });
      }
    } else {
      const now = new Date().toISOString();
      const { data: order, error } = await adminClient
        .from("pedidos")
        .insert({
          cliente_id: cliente.id,
          total,
          status: method === "pix" ? "aguardando_pagamento" : "pendente",
          data_pedido: now,
          condicao_pagamento: method === "pix" ? "PIX" : "Mercado Pago",
          origem_pedido: "ecommerce",
          tipo_checkout: "logado",
          frete_valor: shipping.value,
          frete_gratis: shipping.value === 0,
          cep_entrega: customer.cep || null,
          opcao_frete: shipping.name,
          prazo_entrega: shipping.deliveryTime,
          installments,
          payment_method: method,
          created_at: now,
          updated_at: now,
        })
        .select("id")
        .single();
      if (error) throw error;

      orderId = order.id;
      const { error: itemsError } = await adminClient.from("pedido_itens").insert(
        items.map((item) => ({
          pedido_id: orderId,
          produto_id: item.produto_id,
          variacao_id: item.variacao_id,
          quantidade: item.quantidade,
          preco_unitario: item.preco_unitario,
          subtotal: Math.round(item.preco_unitario * item.quantidade * 100) / 100,
        })),
      );
      if (itemsError) throw itemsError;
    }

    if (method === "pix") {
      const identificationType = customer.tipo_cliente === "juridica" ? "CNPJ" : "CPF";
      const identificationNumber = (customer.tipo_cliente === "juridica" ? customer.cnpj : customer.cpf)
        ?.replace(/\D/g, "");
      const payerName = customer.tipo_cliente === "juridica"
        ? customer.razao_social || ""
        : `${customer.nome || ""} ${customer.sobrenome || ""}`.trim();

      const pix = await mercadoPagoService.createPixPayment({
        transaction_amount: total,
        description: `Pedido #${orderId}`,
        payer: {
          email: customer.email || "",
          ...(identificationNumber && {
            identification: { type: identificationType, number: identificationNumber },
          }),
          name: payerName || undefined,
        },
        external_reference: orderId,
      });

      const transactionData = pix.point_of_interaction?.transaction_data;
      if (!transactionData?.qr_code || !transactionData.qr_code_base64) {
        throw new Error("Mercado Pago não retornou os dados do PIX");
      }

      const { error } = await adminClient
        .from("pedidos")
        .update({
          payment_id: String(pix.id),
          payment_method: "pix",
          status: "aguardando_pagamento",
          qr_code: transactionData.qr_code,
          qr_code_base64: transactionData.qr_code_base64,
          pix_expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .eq("cliente_id", cliente.id);
      if (error) throw error;

      return NextResponse.json({
        success: true,
        pedido_id: orderId,
        preference_id: null,
        metodo_pagamento: "pix",
        qr_code: transactionData.qr_code,
        qr_code_base64: transactionData.qr_code_base64,
        payment_id: pix.id,
      });
    }

    const preferenceItems = items.map((item) => ({
      id: item.variacao_id || item.produto_id,
      title: item.titulo.substring(0, 255),
      quantity: item.quantidade,
      currency_id: "BRL" as const,
      unit_price: item.preco_unitario,
    }));
    if (shipping.value > 0) {
      preferenceItems.push({
        id: "frete",
        title: `Frete - ${shipping.name || "Entrega"}`,
        quantity: 1,
        currency_id: "BRL" as const,
        unit_price: shipping.value,
      });
    }

    const preference = await mercadoPagoService.createPreference({
      items: preferenceItems,
      payer: { email: customer.email || "" },
      back_urls: {
        success: `${baseUrl}/checkout/sucesso?pedido_id=${orderId}&tipo=logado`,
        failure: `${baseUrl}/checkout/erro?pedido_id=${orderId}`,
        pending: `${baseUrl}/checkout/pendente?pedido_id=${orderId}`,
      },
      auto_return: "approved",
      notification_url: `${baseUrl}/api/mercadopago/webhook`,
      external_reference: orderId,
      statement_descriptor: "RIOSOUTLET",
    });

    if (!preference?.id) throw new Error("Falha ao criar preferência de pagamento");

    return NextResponse.json({
      success: true,
      pedido_id: orderId,
      preference_id: preference.id,
      metodo_pagamento: "cartao",
    });
  } catch (error) {
    console.error("Erro no checkout logado:", error);
    if (error instanceof CheckoutValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Erro ao processar checkout" }, { status: 500 });
  }
}
