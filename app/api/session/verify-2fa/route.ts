import { fetchUpstream } from "@/lib/upstream";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

type LoginResponse = { data?: { accessToken?: string } };

export async function POST(request: Request) {
  const body = await request.json();
  const response = await fetchUpstream(`${apiBaseUrl}/api/auth/loginBy2fa`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as LoginResponse & { message?: string };
  const accessToken = payload.data?.accessToken;
  if (!response.ok || !accessToken) {
    return NextResponse.json(
      { message: payload.message ?? "Código de verificação inválido." },
      { status: response.status === 401 ? 401 : 502 },
    );
  }

  const nextResponse = NextResponse.json({ redirectTo: "/dashboard/credito/solicitacoes" });
  nextResponse.cookies.set("user-jwt", accessToken, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  return nextResponse;
}
