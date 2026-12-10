import { NextRequest, NextResponse } from "next/server";
import { clienteAuthService } from "@/lib/cliente-auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email : "";
    const senha = typeof body.senha === "string" ? body.senha : "";

    if (!email || !senha) {
      return NextResponse.json(
        { success: false, error: "Email e senha são obrigatórios" },
        { status: 400 },
      );
    }

    const result = await clienteAuthService.loginCliente({ email, senha });
    if (!result.success || !result.token || !result.cliente) {
      return NextResponse.json(
        { success: false, error: result.error || "Email ou senha inválidos" },
        { status: 401 },
      );
    }

    const response = NextResponse.json({
      success: true,
      user: result.cliente,
    });

    response.cookies.set("cliente_token", result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error("Erro no login de cliente:", error);
    return NextResponse.json(
      { success: false, error: "Erro interno do servidor" },
      { status: 500 },
    );
  }
}
