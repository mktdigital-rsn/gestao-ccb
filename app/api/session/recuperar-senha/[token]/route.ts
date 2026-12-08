import { fetchUpstream } from "@/lib/upstream";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const body = await request.json();

  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/auth/recuperar-senha/${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const message = await response.text().catch(() => "");
  if (!response.ok) return NextResponse.json({ message: message || "Não foi possível alterar a senha." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
