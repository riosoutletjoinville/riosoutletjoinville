import { NextRequest, NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-access";
import {
  exchangeMercadoLivreCode,
  getMercadoLivreUser,
  saveMercadoLivreTokens,
} from "@/lib/mercadolivre-oauth";

const stateCookie = "ml_oauth_state";

function dashboardUrl(request: NextRequest, result: string) {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    request.nextUrl.origin;
  return new URL(`/dashboard/mercado-livre/auth?${result}`, baseUrl);
}

function clearStateCookie(response: NextResponse) {
  response.cookies.set(stateCookie, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/mercadolibre",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get("state");
  const storedState = request.cookies.get(stateCookie)?.value;
  const code = request.nextUrl.searchParams.get("code");
  const authorizationError = request.nextUrl.searchParams.get("error");

  if (!state || !storedState || state !== storedState) {
    return clearStateCookie(
      NextResponse.redirect(dashboardUrl(request, "ml_error=invalid_state")),
    );
  }

  const actor = await getAdminActor();
  if (actor.status !== 200) {
    return clearStateCookie(
      NextResponse.redirect(
        dashboardUrl(request, `ml_error=${actor.status === 401 ? "session_missing" : "unauthorized"}`),
      ),
    );
  }

  if (authorizationError) {
    return clearStateCookie(
      NextResponse.redirect(dashboardUrl(request, "ml_error=auth_failed")),
    );
  }

  if (!code) {
    return clearStateCookie(
      NextResponse.redirect(dashboardUrl(request, "ml_error=no_code")),
    );
  }

  try {
    const tokens = await exchangeMercadoLivreCode(code);
    const user = await getMercadoLivreUser(tokens.access_token);
    await saveMercadoLivreTokens(actor.user.id, tokens, user);

    return clearStateCookie(
      NextResponse.redirect(dashboardUrl(request, "ml_success=connected")),
    );
  } catch (error) {
    console.error("Mercado Livre OAuth callback failed", error);
    return clearStateCookie(
      NextResponse.redirect(dashboardUrl(request, "ml_error=internal_error")),
    );
  }
}
