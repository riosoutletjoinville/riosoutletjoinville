import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    redirectUri:
      process.env.MERCADO_LIVRE_REDIRECT_URI ||
      process.env.NEXT_PUBLIC_MERCADO_LIVRE_REDIRECT_URI ||
      "",
    baseUrl: process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "",
    appId:
      process.env.MERCADO_LIVRE_APP_ID ||
      process.env.NEXT_PUBLIC_MERCADO_LIVRE_APP_ID ||
      "",
    clientSecretConfigured: Boolean(process.env.MERCADO_LIVRE_CLIENT_SECRET),
  });
}

export async function POST() {
  return NextResponse.json(
    { error: "As configurações são gerenciadas no ambiente do servidor" },
    { status: 405, headers: { Allow: "GET" } },
  );
}