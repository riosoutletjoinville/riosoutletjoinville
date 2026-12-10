// src/app/api/clientes/auth/me/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { clienteAuthService } from '@/lib/cliente-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('cliente_token')?.value;
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Token não fornecido' },
        { status: 401 }
      );
    }

    const { cliente } = await clienteAuthService.verificarSessao(token);
    if (!cliente || !cliente.ativo || !cliente.ativo_login) {
      return NextResponse.json(
        { success: false, error: 'Token inválido ou expirado' },
        { status: 401 }
      );
    }
    return NextResponse.json({ success: true, user: cliente });
  } catch (error) {
    console.error('Erro ao buscar dados do cliente:', error);
    return NextResponse.json(
      { success: false, error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}

// Também suportar POST para compatibilidade
export async function POST(request: NextRequest) {
  return GET(request);
}