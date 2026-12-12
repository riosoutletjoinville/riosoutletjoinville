import { NextRequest, NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-access";
import { getAdminClient } from "@/lib/supabase-admin";
import { getMercadoLivreUser } from "@/lib/mercadolivre-oauth";

export async function GET(request: NextRequest) {
  const actor = await getAdminActor();
  if (actor.status !== 200) {
    return NextResponse.json(
      { error: "Não autorizado" },
      { status: actor.status },
    );
  }

  const { data: token, error } = await getAdminClient()
    .from("mercado_livre_tokens")
    .select("access_token, ml_user_id, ml_nickname, updated_at, expires_in")
    .eq("user_id", actor.user.id)
    .maybeSingle();

  if (error) {
    console.error("Failed to load Mercado Livre connection metadata", error);
    return NextResponse.json(
      { error: "Não foi possível verificar a conexão" },
      { status: 500 },
    );
  }

  if (!token) {
    return NextResponse.json({ isConnected: false, connectionInfo: null });
  }

  if (request.nextUrl.searchParams.get("test") === "1") {
    try {
      const user = await getMercadoLivreUser(token.access_token);
      return NextResponse.json({
        isConnected: true,
        connectionInfo: {
          user_id: actor.user.id,
          ml_user_id: user.id,
          ml_nickname: user.nickname,
          updated_at: token.updated_at,
          expires_in: token.expires_in,
        },
      });
    } catch (error) {
      console.error("Mercado Livre connection test failed", error);
      return NextResponse.json(
        { error: "Não foi possível testar a conexão" },
        { status: 502 },
      );
    }
  }

  return NextResponse.json({
    isConnected: true,
    connectionInfo: {
      user_id: actor.user.id,
      ml_user_id: token.ml_user_id,
      ml_nickname: token.ml_nickname,
      updated_at: token.updated_at,
      expires_in: token.expires_in,
    },
  });
}

export async function DELETE() {
  const actor = await getAdminActor();
  if (actor.status !== 200) {
    return NextResponse.json(
      { error: "Não autorizado" },
      { status: actor.status },
    );
  }

  const { error } = await getAdminClient()
    .from("mercado_livre_tokens")
    .delete()
    .eq("user_id", actor.user.id);

  if (error) {
    console.error("Failed to disconnect Mercado Livre account", error);
    return NextResponse.json(
      { error: "Não foi possível desconectar" },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true });
}
