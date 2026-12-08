import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function DELETE(_request: Request, { params }: { params: Promise<{ userId: string; documentId: string }> }) {
  const { userId, documentId } = await params;
  const token = (await cookies()).get("user-jwt")?.value;

  if (!token) {
    return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });
  }

  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/users/${encodeURIComponent(userId)}/representative-documents/${encodeURIComponent(documentId)}`, {
    method: "DELETE",
    headers: {
      Cookie: `user-jwt=${token}`,
    },
  });

  if (!response.ok) {
    return NextResponse.json({ message: "Não foi possível excluir o documento." }, { status: response.status });
  }

  return NextResponse.json({ ok: true });
}
