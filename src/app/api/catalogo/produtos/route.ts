import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const page = Number(request.nextUrl.searchParams.get("page") ?? "1");
  const limit = Number(request.nextUrl.searchParams.get("limit") ?? "12");

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 24
  ) {
    return NextResponse.json(
      { error: "Parâmetros de paginação inválidos." },
      { status: 400 },
    );
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const { data, error, count } = await supabase
    .from("catalogo_produtos")
    .select(
      `
      *,
      categoria:categorias(nome),
      marca:marcas(nome),
      imagens:produto_imagens(*),
      variacoes:produto_variacoes(id, estoque)
    `,
      { count: "exact" },
    )
    .eq("ativo", true)
    .eq("visivel", true)
    .gt("estoque", 0)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    console.error("Erro ao consultar catálogo público:", error.message);
    return NextResponse.json(
      { error: "Não foi possível carregar os produtos." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    produtos: data ?? [],
    totalCount: count ?? 0,
  });
}
