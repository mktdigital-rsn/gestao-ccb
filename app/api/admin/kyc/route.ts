import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request) {
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { taxIdNumber?: unknown; birthDate?: unknown } | null;
  const taxIdNumber = typeof body?.taxIdNumber === "string" ? body.taxIdNumber.replace(/\D/g, "") : "";
  const birthDate = typeof body?.birthDate === "string" ? body.birthDate.trim() : "";
  if (taxIdNumber.length !== 11 || !/^\d{2}\/\d{2}\/\d{4}$/.test(birthDate)) {
    return NextResponse.json({ message: "Informe o CPF e a data de nascimento (dd/mm/aaaa)." }, { status: 400 });
  }

  const session = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/stats`, {
    headers: { Cookie: `user-jwt=${token}` },
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null);
  await session?.body?.cancel().catch(() => undefined);
  if (session?.status === 401 || session?.status === 403) {
    return NextResponse.json({ message: "Sessão sem acesso administrativo." }, { status: session.status });
  }
  if (!session?.ok) return NextResponse.json({ message: "Não foi possível validar a sessão." }, { status: 502 });

  const response = await fetchUpstream(`${apiBaseUrl}/api/kyc/check-data`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ taxIdNumber, birthDate }),
  }).catch(() => null);

  if (!response) return NextResponse.json({ message: "Não foi possível falar com o servidor de KYC." }, { status: 502 });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    return NextResponse.json({ message: payload?.message ?? "Não foi possível consultar o KYC." }, { status: response.ok ? 502 : response.status });
  }
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}
