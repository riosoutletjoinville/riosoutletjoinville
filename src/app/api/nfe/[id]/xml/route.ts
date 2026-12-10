import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "NF-e inválida" }, { status: 400 });
  }

  return NextResponse.redirect(
    new URL(`/api/nfe/${id}/documento?tipo=xml`, request.url),
  );
}
