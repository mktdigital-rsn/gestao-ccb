import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";

import type { ColetaDocumentosState } from "@/lib/coleta-documentos";
import { apiBaseUrl } from "@/lib/server-api";

/** Estado inicial da coleta documental para a página de detalhe (renderizada no servidor). */
export async function getColetaDocumentos(proposalId: string | number): Promise<ColetaDocumentosState | null> {
  const token = (await cookies()).get("user-jwt")?.value;
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/${encodeURIComponent(String(proposalId))}/coleta-documentos`, {
    headers: token ? { Cookie: `user-jwt=${token}` } : {},
  }).catch(() => null);
  if (!response?.ok) return null;
  return (await response.json().catch(() => null)) as ColetaDocumentosState | null;
}
