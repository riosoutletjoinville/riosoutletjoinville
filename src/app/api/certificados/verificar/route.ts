// src/app/api/certificados/verificar/route.ts
import { NextResponse } from "next/server";
import { getStaffActor } from "@/lib/admin-access";
import { getAdminClient } from "@/lib/supabase-admin";

export async function GET(request: Request) {
  try {
    const actor = await getStaffActor(["admin", "usuario", "vendedor", "contador"]);
    if (!actor.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: actor.status });
    }

    const { searchParams } = new URL(request.url);
    const ativo = searchParams.get('ativo');
    const validade = searchParams.get('validade');

    let query = getAdminClient()
      .from('certificados_a3')
      .select('id');

    if (ativo !== null) {
      query = query.eq('ativo', ativo === 'true');
    }

    if (validade) {
      query = query.gte('validade', validade);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return NextResponse.json({ 
      certificadoValido: data?.length > 0,
    });

  } catch (error) {
    console.error('Erro ao verificar certificados:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}