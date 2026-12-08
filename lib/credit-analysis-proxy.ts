import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function proxyCreditAnalysis(target: "users" | "carta-credito", id: string, method: "GET" | "POST") {
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });

  try {
    const response = await fetchUpstream(`${apiBaseUrl}/api/admin/${target}/${encodeURIComponent(id)}/analise-credito`, {
      method,
      headers: { Cookie: `user-jwt=${token}` },
      redirect: "manual",
    });
    const headers = { "Cache-Control": "no-store" };
    if (response.status === 401) {
      // Spring can answer 401 for an unmapped route through its protected /error handler.
      // Check a stable route with the same credentials before claiming the session expired.
      const sessionCheckPath = target === "users" ? `/api/admin/users/${encodeURIComponent(id)}` : "/api/admin/carta-credito";
      const sessionCheck = await fetchUpstream(`${apiBaseUrl}${sessionCheckPath}`, {
        headers: { Cookie: `user-jwt=${token}` },
        redirect: "manual",
      });
      if (sessionCheck.ok) {
        return NextResponse.json({ message: "A rota de análise de crédito não está disponível no backend. Atualize e reinicie a aplicação do servidor." }, { status: 503, headers });
      }
      return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401, headers });
    }
    if (response.status >= 300 && response.status < 400) {
      return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401, headers });
    }
    if (response.status === 204) return new Response(null, { status: 204, headers });
    const text = await response.text();
    let payload: unknown;
    try {
      payload = text ? JSON.parse(text) : { message: "O serviço retornou uma resposta vazia." };
    } catch {
      payload = { message: "Não foi possível obter a análise de crédito." };
    }
    return NextResponse.json(payload, { status: response.status, headers });
  } catch {
    return NextResponse.json({ message: "Serviço de análise indisponível. Tente novamente." }, { status: 502 });
  }
}
