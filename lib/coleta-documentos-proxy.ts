import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function forwardColeta(id: string, suffix: string, init: RequestInit) {
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });

  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/${encodeURIComponent(id)}/coleta-documentos${suffix}`, {
    ...init,
    headers: { ...(init.headers ?? {}), Cookie: `user-jwt=${token}` },
  }).catch(() => null);

  if (!response) {
    return NextResponse.json({ message: "Não foi possível falar com o servidor de crédito." }, { status: 502 });
  }
  const payload = await readResponsePayload(response);
  return NextResponse.json(payload, { status: response.status, headers: { "Cache-Control": "no-store" } });
}

async function readResponsePayload(response: Response) {
  const text = await response.text().catch(() => "");
  try {
    return text ? JSON.parse(text) : { ok: response.ok };
  } catch {
    return text ? { message: text } : { ok: response.ok };
  }
}
