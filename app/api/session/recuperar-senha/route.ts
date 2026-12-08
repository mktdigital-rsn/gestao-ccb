import { fetchUpstream } from "@/lib/upstream";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request) {
  const body = await request.json();
  const origin = process.env.PANEL_PUBLIC_ORIGIN ?? new URL(request.url).origin;
  const forwardedFor = request.headers.get("x-forwarded-for");
  const userAgent = request.headers.get("user-agent");

  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/auth/recuperar-senha`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Origin": origin,
      ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}),
      ...(userAgent ? { "User-Agent": userAgent } : {}),
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) return NextResponse.json({ message: "Não foi possível enviar o e-mail de recuperação." }, { status: 502 });
  return NextResponse.json({ ok: true });
}
