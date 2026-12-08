import { forwardColeta } from "@/lib/coleta-documentos-proxy";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  return forwardColeta(id, "", { method: "GET" });
}

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  return forwardColeta(id, "", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      documents: Array.isArray(body?.documents) ? body.documents : [],
      requestData: body?.requestData === true,
      requestIdentity: body?.requestIdentity === true,
    }),
  });
}
