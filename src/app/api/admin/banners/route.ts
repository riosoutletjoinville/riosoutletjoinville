import { NextRequest, NextResponse } from "next/server";
import { getAdminActor } from "@/lib/admin-access";
import { getAdminClient } from "@/lib/supabase-admin";

interface BannerInput {
  id?: string;
  titulo: string;
  subtitulo?: string;
  link?: string;
  texto_botao?: string;
  ativo: boolean;
  ordem: number;
  imagem_url: string;
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);
}

function storagePathFromPublicUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const baseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!baseUrl || url.origin !== new URL(baseUrl).origin) return null;

    const prefix = "/storage/v1/object/public/banners/";
    return url.pathname.startsWith(prefix) ? decodeURIComponent(url.pathname.slice(prefix.length)) : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await getAdminActor();
    if (!actor.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: actor.status });
    }

    const body = await request.json();
    const adminClient = getAdminClient();

    if (body.action === "save") {
      const banner = body.banner as BannerInput;
      if (
        !banner ||
        typeof banner.titulo !== "string" ||
        !banner.titulo.trim() ||
        typeof banner.imagem_url !== "string" ||
        typeof banner.ativo !== "boolean" ||
        !Number.isInteger(banner.ordem) ||
        (banner.id !== undefined && !isUuid(banner.id))
      ) {
        return NextResponse.json({ error: "Dados do banner inválidos" }, { status: 400 });
      }

      const values = {
        titulo: banner.titulo.trim(),
        subtitulo: typeof banner.subtitulo === "string" ? banner.subtitulo : "",
        link: typeof banner.link === "string" ? banner.link : "",
        texto_botao: typeof banner.texto_botao === "string" ? banner.texto_botao : "",
        ativo: banner.ativo,
        ordem: banner.ordem,
        imagem_url: banner.imagem_url,
      };

      const query = banner.id
        ? adminClient.from("banners").update(values).eq("id", banner.id)
        : adminClient.from("banners").insert([values]);
      const { error } = await query;
      if (error) throw error;

      return NextResponse.json({ success: true });
    }

    if (body.action === "delete") {
      if (!isUuid(body.id)) {
        return NextResponse.json({ error: "Banner inválido" }, { status: 400 });
      }

      const { data: banner, error: readError } = await adminClient
        .from("banners")
        .select("imagem_url")
        .eq("id", body.id)
        .single();
      if (readError) throw readError;

      const path = storagePathFromPublicUrl(banner.imagem_url);
      if (path) {
        const { error } = await adminClient.storage.from("banners").remove([path]);
        if (error) throw error;
      }

      const { error } = await adminClient.from("banners").delete().eq("id", body.id);
      if (error) throw error;

      return NextResponse.json({ success: true });
    }

    if (body.action === "reorder") {
      if (
        !Array.isArray(body.items) ||
        body.items.some((item: { id?: unknown; ordem?: unknown }) =>
          !isUuid(item?.id) || !Number.isInteger(item.ordem)
        )
      ) {
        return NextResponse.json({ error: "Ordem inválida" }, { status: 400 });
      }

      const ids = body.items.map((item: { id: string }) => item.id);
      if (new Set(ids).size !== ids.length) {
        return NextResponse.json({ error: "Banners duplicados" }, { status: 400 });
      }

      for (const item of body.items as Array<{ id: string; ordem: number }>) {
        const { error } = await adminClient
          .from("banners")
          .update({ ordem: item.ordem })
          .eq("id", item.id);
        if (error) throw error;
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  } catch (error) {
    console.error("Erro na API de banners:", error);
    return NextResponse.json({ error: "Não foi possível atualizar os banners" }, { status: 500 });
  }
}
