// src/app/api/frete/auth/callback/route.ts
import { NextRequest, NextResponse } from 'next/server';


const NEXTAUTH_URL = process.env.NEXTAUTH_URL || 'https://www.riosoutlet.joinville.br';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const MELHOR_ENVIO_URL = process.env.MELHOR_ENVIO_URL || 'https://sandbox.melhorenvio.com.br';
    if (error) {
      return NextResponse.redirect(`${NEXTAUTH_URL}/dashboard?error=auth_failed`);
    }

    if (!code) {
      return NextResponse.redirect(`${NEXTAUTH_URL}/dashboard?error=no_code`);
    }

    // Trocar o código pelo access token
    const tokenResponse = await fetch(`${MELHOR_ENVIO_URL}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: process.env.MELHOR_ENVIO_CLIENT_ID,
        client_secret: process.env.MELHOR_ENVIO_CLIENT_SECRET,
        redirect_uri: `${NEXTAUTH_URL}/api/frete/auth/callback`,
        code: code,
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error('Melhor Envio token exchange failed:', tokenResponse.status);
      return NextResponse.redirect(`${NEXTAUTH_URL}/dashboard?error=token_failed`);
    }

    if (!tokenData.access_token) {
      return NextResponse.redirect(`${NEXTAUTH_URL}/dashboard?error=token_failed`);
    }

    return NextResponse.redirect(
      `${NEXTAUTH_URL}/dashboard?error=token_storage_unavailable`,
    );

  } catch {
    console.error('Melhor Envio OAuth callback failed');
    return NextResponse.redirect(`${NEXTAUTH_URL}/dashboard?error=callback_error`);
  }
}