import { forwardColeta } from "@/lib/coleta-documentos-proxy";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  const { id } = await params;
  return forwardColeta(id, "/pendentes", { method: "POST" });
}
