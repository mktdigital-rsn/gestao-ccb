import { fetchUpstream } from "@/lib/upstream";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request, { params }: { params: Promise<{ userId: string; documentId: string }> }) {
  const { userId, documentId } = await params;
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/users/${encodeURIComponent(userId)}/documents/${encodeURIComponent(documentId)}/status`, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: `user-jwt=${token}` }, body: await request.text(),
  });
  if (!response.ok) return NextResponse.json({ message: "Não foi possível atualizar o documento." }, { status: response.status });
  return NextResponse.json({ ok: true });
}
