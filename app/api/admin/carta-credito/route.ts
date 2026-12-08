import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request) {
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });
  try {
    const body = await request.text();
    const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/search`, {
      method: "POST", body, headers: { Cookie: `user-jwt=${token}`, "Content-Type": "application/json" },
    });
    const responseBody = await response.text();
    return new Response(responseBody, { status: response.status, headers: { "Content-Type": response.headers.get("content-type") ?? "application/json", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Não foi possível carregar as solicitações." }, { status: 502 });
  }
}
