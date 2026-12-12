import { NextRequest, NextResponse } from "next/server";
import { getStaffActor } from "@/lib/admin-access";
import { getAdminClient } from "@/lib/supabase-admin";

const editableStringFields = [
  "emitente_cnpj",
  "emitente_razao_social",
  "emitente_nome_fantasia",
  "emitente_ie",
  "emitente_regime_tributario",
  "emitente_crt",
  "emitente_cnae",
  "emitente_logradouro",
  "emitente_numero",
  "emitente_complemento",
  "emitente_bairro",
  "emitente_cep",
  "emitente_cidade",
  "emitente_estado",
  "emitente_telefone",
  "emitente_email",
  "emitente_codigo_municipio",
  "ambiente_nfe",
  "senha_certificado",
  "validade_certificado",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateConfigPayload(
  body: unknown,
  requireIdentity: boolean,
): { values?: Record<string, string | number | null>; error?: string } {
  if (!isRecord(body)) return { error: "Dados inválidos" };

  const values: Record<string, string | number | null> = {};
  for (const field of editableStringFields) {
    if (!(field in body)) continue;
    const value = body[field];
    if (value === null) {
      if (field !== "senha_certificado") values[field] = null;
      continue;
    }
    if (typeof value !== "string") {
      return { error: `Campo inválido: ${field}` };
    }

    if (field === "senha_certificado" && value === "") continue;
    values[field] = value;
  }

  if ("sequencia_nfe" in body) {
    const sequence = body.sequencia_nfe;
    if (!Number.isInteger(sequence) || Number(sequence) < 1) {
      return { error: "Sequência da NF-e inválida" };
    }
    values.sequencia_nfe = Number(sequence);
  }

  if ("emitente_cnpj" in values) {
    const cnpj = String(values.emitente_cnpj).replace(/\D/g, "");
    if (cnpj.length !== 14) return { error: "CNPJ inválido" };
    values.emitente_cnpj = cnpj;
  }

  if ("emitente_razao_social" in values) {
    const companyName = String(values.emitente_razao_social).trim();
    if (!companyName) return { error: "Razão social obrigatória" };
    values.emitente_razao_social = companyName;
  }

  if (
    "ambiente_nfe" in values &&
    values.ambiente_nfe !== "homologacao" &&
    values.ambiente_nfe !== "producao"
  ) {
    return { error: "Ambiente da NF-e inválido" };
  }

  if (
    requireIdentity &&
    (!("emitente_cnpj" in values) || !("emitente_razao_social" in values))
  ) {
    return { error: "CNPJ e razão social são obrigatórios" };
  }

  return { values };
}

async function getAuthorizedActor() {
  const actor = await getStaffActor(["admin", "contador"]);
  if (actor.status !== 200) {
    return {
      response: NextResponse.json(
        { error: "Não autorizado" },
        { status: actor.status },
      ),
    };
  }
  return { actor };
}

export async function GET() {
  const authorization = await getAuthorizedActor();
  if ("response" in authorization) return authorization.response;

  try {
    const { data, error } = await getAdminClient()
      .from("configuracoes_fiscais")
      .select(
        "id, emitente_cnpj, emitente_razao_social, emitente_nome_fantasia, emitente_ie, emitente_regime_tributario, emitente_crt, emitente_cnae, emitente_logradouro, emitente_numero, emitente_complemento, emitente_bairro, emitente_cep, emitente_cidade, emitente_estado, emitente_telefone, emitente_email, emitente_codigo_municipio, ambiente_nfe, sequencia_nfe, senha_certificado, certificado_digital, certificado_a3_id, validade_certificado",
      )
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    const configFiscal = data
      ? {
          id: data.id,
          emitente_cnpj: data.emitente_cnpj,
          emitente_razao_social: data.emitente_razao_social,
          emitente_nome_fantasia: data.emitente_nome_fantasia,
          emitente_ie: data.emitente_ie,
          emitente_regime_tributario: data.emitente_regime_tributario,
          emitente_crt: data.emitente_crt,
          emitente_cnae: data.emitente_cnae,
          emitente_logradouro: data.emitente_logradouro,
          emitente_numero: data.emitente_numero,
          emitente_complemento: data.emitente_complemento,
          emitente_bairro: data.emitente_bairro,
          emitente_cep: data.emitente_cep,
          emitente_cidade: data.emitente_cidade,
          emitente_estado: data.emitente_estado,
          emitente_telefone: data.emitente_telefone,
          emitente_email: data.emitente_email,
          emitente_codigo_municipio: data.emitente_codigo_municipio,
          ambiente_nfe: data.ambiente_nfe,
          sequencia_nfe: data.sequencia_nfe,
          validade_certificado: data.validade_certificado,
          senha_certificado: "",
          certificado_configurado: Boolean(
            data.senha_certificado ||
              data.certificado_digital ||
              data.certificado_a3_id,
          ),
        }
      : null;

    return NextResponse.json({ configFiscal });
  } catch (error) {
    console.error("Failed to load fiscal configuration", error);
    return NextResponse.json(
      { error: "Não foi possível carregar as configurações fiscais" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const authorization = await getAuthorizedActor();
  if ("response" in authorization) return authorization.response;

  try {
    const body: unknown = await request.json();
    const validation = validateConfigPayload(body, true);
    if (validation.error || !validation.values) {
      return NextResponse.json(
        { error: validation.error || "Dados inválidos" },
        { status: 400 },
      );
    }

    const { data, error } = await getAdminClient()
      .from("configuracoes_fiscais")
      .insert({
        ...validation.values,
        usuario_id: authorization.actor.user.id,
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (error) throw error;
    return NextResponse.json({ id: data.id }, { status: 201 });
  } catch (error) {
    console.error("Failed to create fiscal configuration", error);
    return NextResponse.json(
      { error: "Não foi possível salvar as configurações fiscais" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const authorization = await getAuthorizedActor();
  if ("response" in authorization) return authorization.response;

  try {
    const body: unknown = await request.json();
    if (!isRecord(body) || typeof body.id !== "string" || !body.id) {
      return NextResponse.json(
        { error: "Identificador da configuração inválido" },
        { status: 400 },
      );
    }

    const validation = validateConfigPayload(body, true);
    if (validation.error || !validation.values) {
      return NextResponse.json(
        { error: validation.error || "Dados inválidos" },
        { status: 400 },
      );
    }

    const { data, error } = await getAdminClient()
      .from("configuracoes_fiscais")
      .update({
        ...validation.values,
        updated_at: new Date().toISOString(),
      })
      .eq("id", body.id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json(
        { error: "Configuração fiscal não encontrada" },
        { status: 404 },
      );
    }

    return NextResponse.json({ id: data.id });
  } catch (error) {
    console.error("Failed to update fiscal configuration", error);
    return NextResponse.json(
      { error: "Não foi possível atualizar as configurações fiscais" },
      { status: 500 },
    );
  }
}
