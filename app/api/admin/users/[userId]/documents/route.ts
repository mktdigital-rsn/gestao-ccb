import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });

  const formData = await request.formData();
  const file = formData.get("file");
  const kind = formData.get("kind");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ message: "Selecione um arquivo para enviar." }, { status: 400 });
  if (typeof kind !== "string" || !kind) return NextResponse.json({ message: "Tipo de documento inválido." }, { status: 400 });

  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/users/${encodeURIComponent(userId)}/documents`, {
    method: "POST",
    headers: { Cookie: `user-jwt=${token}` },
    body: formData,
  });
  if (!response.ok) return NextResponse.json({ message: "Não foi possível adicionar o documento." }, { status: response.status });
  return NextResponse.json({ ok: true });
}
