import { NextRequest, NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-access";
import {
  exchangeMercadoLivreCode,
  getMercadoLivreUser,
  saveMercadoLivreTokens,
} from "@/lib/mercadolivre-oauth";

export async function POST(request: NextRequest) {
  const actor = await getAdminActor();
  if (actor.status !== 200) {
    return NextResponse.json(
      { error: "Não autorizado" },
      { status: actor.status },
    );
  }

  const body: unknown = await request.json();
  if (
    !body ||
    typeof body !== "object" ||
    !("code" in body) ||
    typeof body.code !== "string" ||
    !("state" in body) ||
    typeof body.state !== "string"
  ) {
    return NextResponse.json(
      { error: "Código ou state inválido" },
      { status: 400 },
    );
  }

  const storedState = request.cookies.get("ml_oauth_state")?.value;
  if (!storedState || body.state !== storedState) {
    return NextResponse.json({ error: "State inválido" }, { status: 403 });
  }

  try {
    const tokens = await exchangeMercadoLivreCode(body.code);
    const user = await getMercadoLivreUser(tokens.access_token);
    await saveMercadoLivreTokens(actor.user.id, tokens, user);

    const response = NextResponse.json({
      success: true,
      user: { id: user.id, nickname: user.nickname },
    });
    response.cookies.set("ml_oauth_state", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/mercadolibre",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    console.error("Mercado Livre authorization failed", error);
    return NextResponse.json(
      { error: "Falha na autenticação com Mercado Livre" },
      { status: 502 },
    );
  }
}
