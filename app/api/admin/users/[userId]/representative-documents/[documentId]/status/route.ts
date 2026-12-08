import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request, { params }: { params: Promise<{ userId: string; documentId: string }> }) {
  const { userId, documentId } = await params;
  const token = (await cookies()).get("user-jwt")?.value;
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/users/${encodeURIComponent(userId)}/representative-documents/${encodeURIComponent(documentId)}/status`, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Cookie: `user-jwt=${token}` } : {}) }, body: await request.text() });
  return new NextResponse(await response.text(), { status: response.status, headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" } });
}
