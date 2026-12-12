import { NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-access";
import { getAdminClient } from "@/lib/supabase-admin";
import { refreshMercadoLivreTokens } from "@/lib/mercadolivre-oauth";

export async function POST() {
  const actor = await getAdminActor();
  if (actor.status !== 200) {
    return NextResponse.json(
      { error: "Não autorizado" },
      { status: actor.status },
    );
  }

  const adminClient = getAdminClient();
  const { data: currentTokens, error: readError } = await adminClient
    .from("mercado_livre_tokens")
    .select("refresh_token")
    .eq("user_id", actor.user.id)
    .maybeSingle();

  if (readError) {
    console.error("Failed to load Mercado Livre refresh token", readError);
    return NextResponse.json(
      { error: "Não foi possível renovar a conexão" },
      { status: 500 },
    );
  }
  if (!currentTokens?.refresh_token) {
    return NextResponse.json(
      { error: "Conexão com Mercado Livre não encontrada" },
      { status: 404 },
    );
  }

  try {
    const refreshedTokens = await refreshMercadoLivreTokens(
      currentTokens.refresh_token,
    );
    const { error: updateError } = await adminClient
      .from("mercado_livre_tokens")
      .update({
        access_token: refreshedTokens.access_token,
        refresh_token: refreshedTokens.refresh_token,
        expires_in: refreshedTokens.expires_in,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", actor.user.id);

    if (updateError) throw updateError;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Mercado Livre token refresh failed", error);
    return NextResponse.json(
      { error: "Não foi possível renovar a conexão" },
      { status: 502 },
    );
  }
}
