import { NextRequest, NextResponse } from "next/server";
import { getStaffActor } from "@/lib/admin-access";
import { getAdminClient } from "@/lib/supabase-admin";

const bucketLimits = {
  produtos: 5 * 1024 * 1024,
  banners: 5 * 1024 * 1024,
  "images-marcas": 2 * 1024 * 1024,
} as const;

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(request: NextRequest) {
  try {
    const body = await request.formData();
    const bucket = body.get("bucket");
    const actor = await getStaffActor(bucket === "produtos" ? ["admin", "vendedor"] : ["admin"]);
    if (!actor.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: actor.status });
    }

    const file = body.get("file");
    const productId = body.get("productId");
    const prefix = body.get("prefix");

    if (
      typeof bucket !== "string" ||
      !(bucket in bucketLimits) ||
      !(file instanceof File)
    ) {
      return NextResponse.json({ error: "Arquivo ou bucket inválido" }, { status: 400 });
    }

    if (!allowedTypes.has(file.type) || file.size === 0 || file.size > bucketLimits[bucket as keyof typeof bucketLimits]) {
      return NextResponse.json({ error: "Tipo ou tamanho de imagem inválido" }, { status: 400 });
    }

    const extension = file.type === "image/jpeg" ? "jpg" : file.type.slice("image/".length);
    const fileName = `${crypto.randomUUID()}.${extension}`;
    let path: string;

    if (bucket === "produtos") {
      if (typeof productId !== "string" || !/^[0-9a-f-]{36}$/i.test(productId)) {
        return NextResponse.json({ error: "Produto inválido" }, { status: 400 });
      }
      path = `${productId}/${fileName}`;
    } else if (bucket === "images-marcas") {
      if (typeof prefix !== "string" || !/^[a-z0-9-]{1,100}$/i.test(prefix)) {
        return NextResponse.json({ error: "Marca inválida" }, { status: 400 });
      }
      path = `brands/${prefix}-${fileName}`;
    } else {
      path = `banner-${fileName}`;
    }

    const adminClient = getAdminClient();
    const { error } = await adminClient.storage
      .from(bucket)
      .upload(path, file, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (error) throw error;

    const { data: { publicUrl } } = adminClient.storage.from(bucket).getPublicUrl(path);
    return NextResponse.json({ path, publicUrl });
  } catch (error) {
    console.error("Erro no upload administrativo:", error);
    return NextResponse.json({ error: "Não foi possível enviar a imagem" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { bucket, path } = body;
    const actor = await getStaffActor(bucket === "produtos" ? ["admin", "vendedor"] : ["admin"]);
    if (!actor.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: actor.status });
    }

    if (
      typeof bucket !== "string" ||
      !(bucket in bucketLimits) ||
      typeof path !== "string" ||
      !path ||
      path.split("/").some((part: string) => !part || part === "." || part === "..")
    ) {
      return NextResponse.json({ error: "Arquivo inválido" }, { status: 400 });
    }

    const { error } = await getAdminClient().storage.from(bucket).remove([path]);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro na exclusão administrativa de imagem:", error);
    return NextResponse.json({ error: "Não foi possível excluir a imagem" }, { status: 500 });
  }
}
