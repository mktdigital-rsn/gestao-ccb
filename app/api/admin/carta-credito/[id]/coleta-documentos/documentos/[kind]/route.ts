import { NextResponse } from "next/server";

import { forwardColeta } from "@/lib/coleta-documentos-proxy";

type Params = { params: Promise<{ id: string; kind: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id, kind } = await params;
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ reason: "EMPTY_FILE", message: "Escolha um arquivo para enviar." }, { status: 400 });
  }
  const body = new FormData();
  body.append("file", file, file instanceof File ? file.name : "documento");
  return forwardColeta(id, `/documentos/${encodeURIComponent(kind)}`, { method: "POST", body });
}
