//src/app/api/clientes/auth/cadastro/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { clienteAuthService } from '@/lib/cliente-auth';
import type { ClienteCadastroData } from '@/lib/cliente-auth';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Dados de cadastro inválidos" }, { status: 400 });
    }
    const input = body as Record<string, unknown>;

    const camposObrigatorios = ["email", "senha", "nome", "sobrenome", "cpf"];
    for (const campo of camposObrigatorios) {
      if (typeof input[campo] !== "string" || !input[campo].trim()) {
        return NextResponse.json(
          { error: `Campo ${campo} é obrigatório` },
          { status: 400 },
        );
      }
    }

    const email = (input.email as string).trim().toLowerCase();
    const senha = input.senha as string;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "E-mail inválido" }, { status: 400 });
    }
    if (senha.length < 8 || senha.length > 128) {
      return NextResponse.json(
        { error: "A senha deve ter entre 8 e 128 caracteres" },
        { status: 400 },
      );
    }
    if (input.tipo_cliente !== undefined && !["fisica", "juridica"].includes(String(input.tipo_cliente))) {
      return NextResponse.json({ error: "Tipo de cliente inválido" }, { status: 400 });
    }

    const dados: ClienteCadastroData = {
      email,
      senha,
      nome: (input.nome as string).trim(),
      sobrenome: (input.sobrenome as string).trim(),
      cpf: (input.cpf as string).trim(),
      telefone: typeof input.telefone === "string" ? input.telefone.trim() : "",
      tipo_cliente: input.tipo_cliente === "juridica" ? "juridica" : "fisica",
    };
    const result = await clienteAuthService.cadastrarCliente(dados);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    // VERIFICAÇÃO DO TOKEN
    if (!result.token) {
      return NextResponse.json(
        { error: 'Token não gerado' },
        { status: 500 }
      );
    }

    const response = NextResponse.json({
      success: true,
      cliente: result.cliente,
    });

    response.cookies.set('cliente_token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60
    });

    return response;
  } catch (error) {
    console.error('Erro no cadastro:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}