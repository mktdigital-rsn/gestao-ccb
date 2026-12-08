import { forwardColeta } from "@/lib/coleta-documentos-proxy";

type Params = { params: Promise<{ id: string; kind: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id, kind } = await params;
  const body = await request.json().catch(() => null);
  return forwardColeta(id, `/documentos/${encodeURIComponent(kind)}/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: typeof body?.status === "string" ? body.status : null }),
  });
}
