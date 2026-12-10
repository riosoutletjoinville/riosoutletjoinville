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

function stringField(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Dados do checkout inválidos" }, { status: 400 });
    }

    const input = body as Record<string, unknown>;
    const email = stringField(input.cliente_email).toLowerCase();
    const customerName = stringField(input.cliente_nome);
    const customerData = input.cliente_dados && typeof input.cliente_dados === "object"
      ? input.cliente_dados as Record<string, unknown>
      : {};
    const checkoutType = input.tipo_checkout === "cadastro" || input.criar_conta === true
      ? "cadastro"
      : "guest";

    if (!validEmail(email) || !customerName) {
      return NextResponse.json({ error: "Dados do cliente inválidos" }, { status: 400 });
    }

    const items = await priceCheckoutItems(input.itens);
    const subtotal = calculateItemsSubtotal(items);
    const shipping = await resolveShipping(request.url, {
      cep: stringField(customerData.cep),
      subtotal,
      items,
      selectedName: stringField(input.frete_nome) || undefined,
      selectedDeliveryTime: stringField(input.frete_prazo) || undefined,
    });
    const total = Math.round((subtotal + shipping.value) * 100) / 100;
    const installments = input.installments === undefined
      ? 1
      : Number(input.installments);

    if (!Number.isInteger(installments) || installments < 1 || installments > 12) {
      return NextResponse.json({ error: "Número de parcelas inválido" }, { status: 400 });
    }

    const adminClient = getAdminClient();
    const { data: existingCustomer, error: existingCustomerError } = await adminClient
      .from("clientes")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (existingCustomerError) throw existingCustomerError;
    if (existingCustomer) {
      return NextResponse.json(
        { error: "Este e-mail já possui cadastro. Entre na sua conta para continuar." },
        { status: 409 },
      );
    }

    const type = customerData.tipo_cliente === "juridica" ? "juridica" : "fisica";
    const personName = stringField(customerData.nome) || customerName.split(" ")[0];
    const personSurname = stringField(customerData.sobrenome) ||
      customerName.split(" ").slice(1).join(" ");
    if (
      checkoutType === "cadastro" &&
      (!stringField(input.cliente_senha) || stringField(input.cliente_senha).length < 8)
    ) {
      return NextResponse.json({ error: "A senha deve ter ao menos 8 caracteres" }, { status: 400 });
    }

    const registeredCustomer = checkoutType === "cadastro"
      ? await clienteAuthService.cadastrarCliente({
          email,
          senha: stringField(input.cliente_senha),
          nome: personName,
          sobrenome: personSurname,
          cpf: stringField(customerData.cpf),
          telefone: stringField(customerData.telefone),
          tipo_cliente: type,
        })
      : null;

    if (checkoutType === "cadastro") {
      if (!registeredCustomer?.success || !registeredCustomer.cliente || !registeredCustomer.token) {
        return NextResponse.json(
          { error: registeredCustomer?.error || "Não foi possível criar a conta" },
          { status: 400 },
        );
      }
    }

    let customerId: string;
    let customerSessionToken: string | null = null;
    if (registeredCustomer?.success && registeredCustomer.cliente) {
      customerId = registeredCustomer.cliente.id;
      customerSessionToken = registeredCustomer.token || null;

      const { error } = await adminClient.from("clientes").update({
        endereco: stringField(customerData.logradouro),
        numero: stringField(customerData.numero),
        complemento: stringField(customerData.complemento),
        bairro: stringField(customerData.bairro),
        cidade: stringField(customerData.cidade),
        estado: stringField(customerData.estado),
        cep: stringField(customerData.cep),
        cnpj: stringField(customerData.cnpj) || null,
        razao_social: stringField(customerData.razao_social) || null,
        nome_fantasia: stringField(customerData.nome_fantasia) || null,
        inscricao_estadual: stringField(customerData.inscricao_estadual) || null,
        updated_at: new Date().toISOString(),
      }).eq("id", customerId);
      if (error) throw error;
    } else {
      const customer = {
        email,
        telefone: stringField(customerData.telefone) || null,
        endereco: stringField(customerData.logradouro) || null,
        numero: stringField(customerData.numero) || null,
        complemento: stringField(customerData.complemento) || null,
        bairro: stringField(customerData.bairro) || null,
        cidade: stringField(customerData.cidade) || null,
        estado: stringField(customerData.estado) || null,
        cep: stringField(customerData.cep) || null,
        tipo_cliente: type,
        nome: type === "fisica" ? personName : "",
        sobrenome: type === "fisica" ? personSurname : "",
        cpf: type === "fisica" ? stringField(customerData.cpf) || null : null,
        razao_social: type === "juridica" ? stringField(customerData.razao_social) || customerName : "",
        nome_fantasia: type === "juridica" ? stringField(customerData.nome_fantasia) || customerName : "",
        cnpj: type === "juridica" ? stringField(customerData.cnpj) || null : null,
        inscricao_estadual: type === "juridica" ? stringField(customerData.inscricao_estadual) || null : null,
        senha: null,
        ativo: true,
        ativo_login: false,
        cliente_temporario: true,
        origem_cadastro: "ecommerce",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const { data, error } = await adminClient
        .from("clientes")
        .insert(customer)
        .select("id")
        .single();
      if (error) throw error;
      customerId = data.id;
    }

    const now = new Date().toISOString();
    const { data: order, error: orderError } = await adminClient
      .from("pedidos")
      .insert({
        cliente_id: customerId,
        total,
        status: "pendente",
        data_pedido: now,
        condicao_pagamento: "Mercado Pago",
        created_at: now,
        updated_at: now,
        origem_pedido: "ecommerce",
        tipo_checkout: checkoutType,
        frete_valor: shipping.value,
        frete_gratis: shipping.value === 0,
        opcao_frete: shipping.name,
        prazo_entrega: shipping.deliveryTime,
        cep_entrega: stringField(customerData.cep) || null,
        installments,
        payment_method: input.metodo_pagamento === "pix" ? "pix" : "cartao",
      })
      .select("id")
      .single();
    if (orderError) throw orderError;

    const orderItems = items.map((item) => ({
      pedido_id: order.id,
      produto_id: item.produto_id,
      variacao_id: item.variacao_id,
      quantidade: item.quantidade,
      preco_unitario: item.preco_unitario,
      subtotal: Math.round(item.preco_unitario * item.quantidade * 100) / 100,
    }));
    const { error: itemsError } = await adminClient.from("pedido_itens").insert(orderItems);
    if (itemsError) throw itemsError;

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
      payer: { email },
      back_urls: {
        success: `${baseUrl}/checkout/sucesso?pedido_id=${order.id}&tipo=${checkoutType}&criou_conta=${checkoutType === "cadastro"}`,
        failure: `${baseUrl}/checkout/erro?pedido_id=${order.id}`,
        pending: `${baseUrl}/checkout/pendente?pedido_id=${order.id}`,
      },
      auto_return: "approved",
      notification_url: `${baseUrl}/api/mercadopago/webhook`,
      external_reference: order.id,
      statement_descriptor: "RIOSOUTLET",
    });

    if (!preference?.id) throw new Error("Falha ao criar preferência de pagamento");

    const response = NextResponse.json({
      success: true,
      preference_id: preference.id,
      init_point: preference.init_point,
      pedido_id: order.id,
    });
    if (customerSessionToken) {
      response.cookies.set("cliente_token", customerSessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return response;
  } catch (error) {
    console.error("Erro no checkout:", error);
    if (error instanceof CheckoutValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Erro ao processar checkout" }, { status: 500 });
  }
}
