import "server-only";

import { getAdminClient } from "@/lib/supabase-admin";

interface MercadoLivreTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

interface MercadoLivreUser {
  id: number;
  nickname: string;
}

export function getMercadoLivreOAuthConfig() {
  const appId =
    process.env.MERCADO_LIVRE_APP_ID ||
    process.env.NEXT_PUBLIC_MERCADO_LIVRE_APP_ID;
  const clientSecret = process.env.MERCADO_LIVRE_CLIENT_SECRET;
  const redirectUri =
    process.env.MERCADO_LIVRE_REDIRECT_URI ||
    process.env.NEXT_PUBLIC_MERCADO_LIVRE_REDIRECT_URI;

  if (!appId || !clientSecret || !redirectUri) {
    throw new Error("Mercado Livre server configuration is incomplete");
  }

  return { appId, clientSecret, redirectUri };
}

export async function exchangeMercadoLivreCode(
  code: string,
): Promise<MercadoLivreTokens> {
  const { appId, clientSecret, redirectUri } = getMercadoLivreOAuthConfig();
  const response = await fetch("https://api.mercadolibre.com/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: appId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    throw new Error(`Mercado Livre token exchange failed (${response.status})`);
  }

  const tokens: unknown = await response.json();
  if (
    !tokens ||
    typeof tokens !== "object" ||
    !("access_token" in tokens) ||
    typeof tokens.access_token !== "string" ||
    !("refresh_token" in tokens) ||
    typeof tokens.refresh_token !== "string" ||
    !("expires_in" in tokens) ||
    typeof tokens.expires_in !== "number"
  ) {
    throw new Error("Mercado Livre returned an invalid token response");
  }

  return tokens as MercadoLivreTokens;
}

export async function refreshMercadoLivreTokens(
  refreshToken: string,
): Promise<MercadoLivreTokens> {
  const { appId, clientSecret } = getMercadoLivreOAuthConfig();
  const response = await fetch("https://api.mercadolibre.com/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: appId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    throw new Error(`Mercado Livre token refresh failed (${response.status})`);
  }

  const tokens: unknown = await response.json();
  if (
    !tokens ||
    typeof tokens !== "object" ||
    !("access_token" in tokens) ||
    typeof tokens.access_token !== "string" ||
    !("refresh_token" in tokens) ||
    typeof tokens.refresh_token !== "string" ||
    !("expires_in" in tokens) ||
    typeof tokens.expires_in !== "number"
  ) {
    throw new Error("Mercado Livre returned an invalid token response");
  }

  return tokens as MercadoLivreTokens;
}

export async function getMercadoLivreUser(
  accessToken: string,
): Promise<MercadoLivreUser> {
  const response = await fetch("https://api.mercadolibre.com/users/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(`Mercado Livre user lookup failed (${response.status})`);
  }

  const user: unknown = await response.json();
  if (
    !user ||
    typeof user !== "object" ||
    !("id" in user) ||
    typeof user.id !== "number" ||
    !("nickname" in user) ||
    typeof user.nickname !== "string"
  ) {
    throw new Error("Mercado Livre returned invalid user information");
  }

  return { id: user.id, nickname: user.nickname };
}

export async function saveMercadoLivreTokens(
  userId: string,
  tokens: MercadoLivreTokens,
  user: MercadoLivreUser,
): Promise<void> {
  const { error } = await getAdminClient()
    .from("mercado_livre_tokens")
    .upsert(
      {
        user_id: userId,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_in: tokens.expires_in,
        ml_user_id: user.id,
        ml_nickname: user.nickname,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

  if (error) throw error;
}
