import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

const mercadoLivreApiOrigin = "https://api.mercadolibre.com";

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }

  const body =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};
  const topic =
    request.headers.get("x-topic") ??
    (typeof body.topic === "string" ? body.topic : null);
  const resource =
    request.headers.get("x-resource") ??
    (typeof body.resource === "string" ? body.resource : null);
  const mlUserId =
    request.headers.get("x-user-id") ??
    (typeof body.user_id === "number" || typeof body.user_id === "string"
      ? String(body.user_id)
      : null);

  if (!topic || !resource || !mlUserId) {
    return NextResponse.json(
      { error: "Cabeçalhos necessários ausentes" },
      { status: 400 },
    );
  }

  if (topic !== "items") {
    return NextResponse.json({ received: true });
  }

  let resourceUrl: URL;
  try {
    resourceUrl = new URL(resource, mercadoLivreApiOrigin);
  } catch {
    return NextResponse.json({ error: "Recurso inválido" }, { status: 400 });
  }

  const itemMatch = resourceUrl.pathname.match(/^\/items\/([A-Z0-9]+)$/i);
  if (resourceUrl.origin !== mercadoLivreApiOrigin || !itemMatch) {
    return NextResponse.json({ error: "Recurso inválido" }, { status: 400 });
  }

  const itemId = itemMatch[1];
  const signature = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id");
  const clientSecret = process.env.MERCADO_LIVRE_CLIENT_SECRET;
  const parsedSignature = signature?.match(/^ts=(\d+),v1=([a-f\d]{64})$/i);
  const signedItemId = request.nextUrl.searchParams.get("data.id");

  if (!parsedSignature || !requestId || !signedItemId || signedItemId !== itemId) {
    return NextResponse.json({ error: "Webhook não autorizado" }, { status: 401 });
  }
  if (!clientSecret) {
    console.error("Mercado Livre webhook signature secret is not configured");
    return NextResponse.json(
      { error: "Webhook indisponível" },
      { status: 500 },
    );
  }

  const [, timestamp, receivedSignature] = parsedSignature;
  const manifest = `id:${signedItemId};request-id:${requestId};ts:${timestamp};`;
  const expectedSignature = createHmac("sha256", clientSecret)
    .update(manifest)
    .digest();
  const receivedSignatureBuffer = Buffer.from(receivedSignature, "hex");
  if (
    receivedSignatureBuffer.length !== expectedSignature.length ||
    !timingSafeEqual(receivedSignatureBuffer, expectedSignature)
  ) {
    return NextResponse.json({ error: "Webhook não autorizado" }, { status: 401 });
  }

  if (!/^\d+$/.test(mlUserId)) {
    return NextResponse.json({ error: "Webhook não autorizado" }, { status: 401 });
  }

  const adminClient = getAdminClient();
  const { data: token, error: tokenError } = await adminClient
    .from("mercado_livre_tokens")
    .select("ml_user_id, access_token")
    .eq("ml_user_id", mlUserId)
    .maybeSingle();

  if (tokenError) {
    console.error("Failed to load Mercado Livre webhook credentials", tokenError);
    return NextResponse.json(
      { error: "Não foi possível validar o webhook" },
      { status: 500 },
    );
  }
  if (!token) {
    return NextResponse.json({ error: "Webhook não autorizado" }, { status: 403 });
  }

  try {
    const itemResponse = await fetch(
      new URL(`/items/${encodeURIComponent(itemId)}`, mercadoLivreApiOrigin),
      { headers: { Authorization: `Bearer ${token.access_token}` } },
    );
    if (!itemResponse.ok) {
      return NextResponse.json(
        { error: "Não foi possível verificar o recurso" },
        { status: 502 },
      );
    }

    const item: unknown = await itemResponse.json();
    if (
      !item ||
      typeof item !== "object" ||
      !("id" in item) ||
      String(item.id) !== itemId ||
      !("seller_id" in item) ||
      String(item.seller_id) !== String(token.ml_user_id) ||
      !("status" in item) ||
      typeof item.status !== "string"
    ) {
      return NextResponse.json(
        { error: "Resposta inválida do Mercado Livre" },
        { status: 502 },
      );
    }

    const { error: updateError } = await adminClient
      .from("produtos")
      .update({
        ml_status: item.status,
        updated_at: new Date().toISOString(),
      })
      .eq("ml_item_id", itemId);

    if (updateError) throw updateError;

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Mercado Livre item webhook processing failed", error);
    return NextResponse.json(
      { error: "Falha ao processar o webhook" },
      { status: 500 },
    );
  }
}

export async function GET() {
  return NextResponse.json({ status: "ok" });
}
