import { NextRequest, NextResponse } from "next/server";
import { getStaffActor } from "@/lib/admin-access";
import { clienteAuthService } from "@/lib/cliente-auth";
import { getAdminClient } from "@/lib/supabase-admin";

function storagePath(value: unknown, bucket: "nfe-xml" | "nfe-danfe"): string | null {
  if (typeof value !== "string" || !value) return null;

  let path = value;
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      const base = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (!base || url.origin !== new URL(base).origin) return null;

      const prefixes = [
        `/storage/v1/object/public/${bucket}/`,
        `/storage/v1/object/${bucket}/`,
      ];
      const prefix = prefixes.find((candidate) => url.pathname.startsWith(candidate));
      if (!prefix) return null;
      path = decodeURIComponent(url.pathname.slice(prefix.length));
    } catch {
      return null;
    }
  }

  if (
    !path ||
    path.startsWith("/") ||
    path.split("/").some((part) => !part || part === "." || part === "..")
  ) {
    return null;
  }
  return path;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return NextResponse.json({ error: "Nota fiscal inválida" }, { status: 400 });
    }

    const kind = request.nextUrl.searchParams.get("tipo");
    if (kind !== "xml" && kind !== "danfe") {
      return NextResponse.json({ error: "Documento inválido" }, { status: 400 });
    }

    const adminClient = getAdminClient();
    const { data: invoice, error } = await adminClient
      .from("notas_fiscais")
      .select("id, numero_nf, xml, xml_nf, caminho_xml, caminho_danfe, danfe_url, pedidos!inner(cliente_id)")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    if (!invoice) return NextResponse.json({ error: "Nota fiscal não encontrada" }, { status: 404 });

    const customerToken = request.cookies.get("cliente_token")?.value;
    if (customerToken) {
      const { cliente } = await clienteAuthService.verificarSessao(customerToken);
      const relatedOrder = Array.isArray(invoice.pedidos) ? invoice.pedidos[0] : invoice.pedidos;
      if (
        !cliente ||
        !cliente.ativo ||
        !cliente.ativo_login ||
        !relatedOrder ||
        relatedOrder.cliente_id !== cliente.id
      ) {
        return NextResponse.json({ error: "Não autorizado" }, { status: 403 });
      }
    } else {
      const actor = await getStaffActor(["admin", "contador"]);
      if (!actor.user) {
        return NextResponse.json({ error: "Não autorizado" }, { status: actor.status });
      }
    }

    const fileNameBase = String(invoice.numero_nf || invoice.id.slice(0, 8)).replace(/[^a-zA-Z0-9_-]/g, "");
    if (kind === "xml" && (invoice.xml || invoice.xml_nf)) {
      return new NextResponse(invoice.xml || invoice.xml_nf, {
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Content-Disposition": `attachment; filename="nfe_${fileNameBase}.xml"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    const bucket = kind === "xml" ? "nfe-xml" : "nfe-danfe";
    const path = kind === "xml"
      ? storagePath(invoice.caminho_xml, bucket)
      : storagePath(invoice.caminho_danfe, bucket) || storagePath(invoice.danfe_url, bucket);

    if (!path) {
      return NextResponse.json({ error: "Documento não disponível" }, { status: 404 });
    }

    const { data: file, error: downloadError } = await adminClient.storage.from(bucket).download(path);
    if (downloadError) throw downloadError;

    return new NextResponse(await file.arrayBuffer(), {
      headers: {
        "Content-Type": kind === "xml" ? "application/xml" : "application/pdf",
        "Content-Disposition": `attachment; filename="nfe_${fileNameBase}.${kind === "xml" ? "xml" : "pdf"}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Erro ao acessar documento fiscal:", error);
    return NextResponse.json({ error: "Não foi possível acessar o documento" }, { status: 500 });
  }
}
