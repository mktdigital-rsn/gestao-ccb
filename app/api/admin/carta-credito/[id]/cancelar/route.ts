import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });

  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/${encodeURIComponent(id)}/cancelar`, {
    method: "POST",
    headers: { Cookie: `user-jwt=${token}` },
  });

  const payload = await readResponsePayload(response);
  return NextResponse.json(payload, { status: response.status });
}

async function readResponsePayload(response: Response) {
  const text = await response.text().catch(() => "");
  try {
    return text ? JSON.parse(text) : { ok: response.ok };
  } catch {
    return text ? { message: text } : { ok: response.ok };
  }
}
