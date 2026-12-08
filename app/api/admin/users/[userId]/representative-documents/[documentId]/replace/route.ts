import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request, { params }: { params: Promise<{ userId: string; documentId: string }> }) {
  const { userId, documentId } = await params;
  const token = (await cookies()).get("user-jwt")?.value;

  if (!token) {
    return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ message: "Selecione um arquivo para substituir o documento." }, { status: 400 });
  }

  const response = await fetchUpstream(`${apiBaseUrl}/ajax/compliance/representative-document/${encodeURIComponent(documentId)}/substitute`, {
    method: "POST",
    headers: {
      Cookie: `user-jwt=${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const message = payload && typeof payload.message === "string" ? payload.message : "Não foi possível substituir o documento.";
    return NextResponse.json({ message }, { status: response.status });
  }

  return NextResponse.json({ ok: true });
}
