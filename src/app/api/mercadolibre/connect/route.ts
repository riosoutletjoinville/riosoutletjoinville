import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-access";
import { getMercadoLivreOAuthConfig } from "@/lib/mercadolivre-oauth";

export async function GET(request: NextRequest) {
  const actor = await getAdminActor();
  if (actor.status === 401) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (actor.status !== 200) {
    return NextResponse.redirect(
      new URL("/dashboard/mercado-livre/auth?ml_error=unauthorized", request.url),
    );
  }

  try {
    const { appId, redirectUri } = getMercadoLivreOAuthConfig();
    const state = randomUUID();
    const authorizationUrl = new URL(
      "https://auth.mercadolivre.com.br/authorization",
    );
    authorizationUrl.searchParams.set("response_type", "code");
    authorizationUrl.searchParams.set("client_id", appId);
    authorizationUrl.searchParams.set("redirect_uri", redirectUri);
    authorizationUrl.searchParams.set("scope", "offline_access read write");
    authorizationUrl.searchParams.set("state", state);

    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set("ml_oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/mercadolibre",
      maxAge: 300,
    });
    return response;
  } catch (error) {
    console.error("Mercado Livre OAuth configuration error", error);
    return NextResponse.redirect(
      new URL("/dashboard/mercado-livre/auth?ml_error=config_error", request.url),
    );
  }
}
