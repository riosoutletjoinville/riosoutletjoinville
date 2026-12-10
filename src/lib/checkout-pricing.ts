import "server-only";

import { getAdminClient } from "@/lib/supabase-admin";

export interface CheckoutItemInput {
  produto_id: string;
  variacao_id?: string | null;
  quantidade: number;
}

export interface PricedCheckoutItem {
  id: string;
  produto_id: string;
  variacao_id: string | null;
  titulo: string;
  quantidade: number;
  preco_unitario: number;
  peso?: number;
  largura?: number;
  altura?: number;
  comprimento?: number;
}

export class CheckoutValidationError extends Error {}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function priceCheckoutItems(input: unknown): Promise<PricedCheckoutItem[]> {
  if (!Array.isArray(input) || input.length === 0 || input.length > 50) {
    throw new CheckoutValidationError("Carrinho inválido");
  }

  const items = input as CheckoutItemInput[];
  for (const item of items) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.produto_id !== "string" ||
      !uuidPattern.test(item.produto_id) ||
      (item.variacao_id != null &&
        (typeof item.variacao_id !== "string" || !uuidPattern.test(item.variacao_id))) ||
      !Number.isInteger(item.quantidade) ||
      item.quantidade < 1 ||
      item.quantidade > 50
    ) {
      throw new CheckoutValidationError("Itens ou quantidades inválidos");
    }
  }

  const productIds = [...new Set(items.map((item) => item.produto_id))];
  const variationIds = [
    ...new Set(items.flatMap((item) => item.variacao_id ? [item.variacao_id] : [])),
  ];
  const adminClient = getAdminClient();

  const [{ data: products, error: productsError }, variationsResult] = await Promise.all([
    adminClient
      .from("produtos")
      .select("id, titulo, preco, estoque, ativo, peso, largura, altura, comprimento")
      .in("id", productIds),
    variationIds.length
      ? adminClient
          .from("produto_variacoes")
          .select("id, produto_id, preco, estoque")
          .in("id", variationIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (productsError) throw productsError;
  if (variationsResult.error) throw variationsResult.error;

  const productsById = new Map((products || []).map((product) => [product.id, product]));
  const variationsById = new Map((variationsResult.data || []).map((variation) => [variation.id, variation]));
  const quantitiesByInventory = new Map<string, number>();
  for (const item of items) {
    const inventoryId = item.variacao_id || item.produto_id;
    quantitiesByInventory.set(
      inventoryId,
      (quantitiesByInventory.get(inventoryId) || 0) + item.quantidade,
    );
  }

  return items.map((item) => {
    const product = productsById.get(item.produto_id);
    if (!product || product.ativo === false) {
      throw new CheckoutValidationError("Um produto do carrinho não está disponível");
    }

    const variation = item.variacao_id ? variationsById.get(item.variacao_id) : null;
    if (item.variacao_id && (!variation || variation.produto_id !== product.id)) {
      throw new CheckoutValidationError("Variação de produto inválida");
    }

    const stock = variation ? variation.estoque : product.estoque;
    const inventoryId = item.variacao_id || item.produto_id;
    const requestedQuantity = quantitiesByInventory.get(inventoryId) || item.quantidade;
    if (typeof stock === "number" && requestedQuantity > stock) {
      throw new CheckoutValidationError(`Estoque insuficiente para ${product.titulo}`);
    }

    const unitPrice = Number(variation?.preco ?? product.preco);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new CheckoutValidationError(`Preço inválido para ${product.titulo}`);
    }

    return {
      id: item.variacao_id || product.id,
      produto_id: product.id,
      variacao_id: item.variacao_id || null,
      titulo: product.titulo,
      quantidade: item.quantidade,
      preco_unitario: Math.round(unitPrice * 100) / 100,
      peso: product.peso,
      largura: product.largura,
      altura: product.altura,
      comprimento: product.comprimento,
    };
  });
}

export function calculateItemsSubtotal(items: PricedCheckoutItem[]): number {
  const cents = items.reduce(
    (sum, item) => sum + Math.round(item.preco_unitario * 100) * item.quantidade,
    0,
  );
  return cents / 100;
}

export async function resolveShipping(
  requestUrl: string,
  input: {
    cep: string;
    subtotal: number;
    items: PricedCheckoutItem[];
    selectedName?: string;
    selectedDeliveryTime?: string;
  },
): Promise<{ value: number; name: string | null; deliveryTime: string | null }> {
  if (input.subtotal >= 500) {
    return { value: 0, name: input.selectedName || null, deliveryTime: input.selectedDeliveryTime || null };
  }

  if (!/^\d{8}$/.test(input.cep.replace(/\D/g, ""))) {
    throw new CheckoutValidationError("CEP de entrega inválido");
  }

  const response = await fetch(new URL("/api/frete/calcular", requestUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({
      cep: input.cep.replace(/\D/g, ""),
      subtotal: input.subtotal,
      produtos: input.items,
    }),
  });

  const result = await response.json();
  if (!response.ok || !result.success || !Array.isArray(result.opcoes)) {
    throw new Error("Serviço de frete indisponível");
  }

  const name = input.selectedName?.trim();
  const deliveryTime = input.selectedDeliveryTime?.trim();
  if (!name) throw new CheckoutValidationError("Selecione uma opção de frete válida");

  const options = result.opcoes.filter((option: { nome?: unknown; prazo?: unknown; valor?: unknown }) =>
    typeof option.nome === "string" &&
    typeof option.prazo === "string" &&
    typeof option.valor === "number" &&
    option.nome.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR") &&
    (!deliveryTime || option.prazo === deliveryTime)
  );
  if (options.length === 0) throw new CheckoutValidationError("A opção de frete selecionada não é válida");

  const selected = options.reduce((cheapest: typeof options[number], option: typeof options[number]) =>
    option.valor < cheapest.valor ? option : cheapest
  );
  return { value: Math.round(selected.valor * 100) / 100, name: selected.nome, deliveryTime: selected.prazo };
}
