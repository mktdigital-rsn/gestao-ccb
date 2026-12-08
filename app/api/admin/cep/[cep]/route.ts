import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const VIACEP_TIMEOUT_MS = 8_000;

export async function GET(_request: Request, { params }: { params: Promise<{ cep: string }> }) {
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });

  const { cep } = await params;
  if (!/^\d{8}$/.test(cep)) return NextResponse.json({ message: "Informe um CEP com 8 dígitos." }, { status: 400 });

  try {
    const response = await fetchUpstream(`https://viacep.com.br/ws/${encodeURIComponent(cep)}/json/`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(VIACEP_TIMEOUT_MS),
    });
    const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok || !payload || payload.erro) {
      return NextResponse.json({ message: "Não encontramos esse CEP. Preencha o endereço manualmente." }, { status: 404 });
    }
    return NextResponse.json(
      {
        street: String(payload.logradouro ?? ""),
        neighborhood: String(payload.bairro ?? ""),
        city: String(payload.localidade ?? ""),
        state: String(payload.uf ?? ""),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ message: "Não conseguimos buscar o CEP agora. Preencha o endereço manualmente." }, { status: 502 });
  }
}
