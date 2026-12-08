import { fetchUpstream } from "@/lib/upstream";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request) {
  const body = await request.json();
  const response = await fetchUpstream(`${apiBaseUrl}/api/auth/requestLoginBy2fa`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    return NextResponse.json(
      { message: payload.message ?? "E-mail ou senha inválidos." },
      { status: response.status === 401 ? 401 : 502 },
    );
  }
  return NextResponse.json({ ok: true });
}
