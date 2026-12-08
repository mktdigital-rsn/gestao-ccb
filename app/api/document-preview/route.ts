import { fetchUpstream } from "@/lib/upstream";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { apiBaseUrl } from "@/lib/server-api";

const inlineTypes = new Set(["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"]);

export async function GET(request: NextRequest) {
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) return Response.json({ message: "Sessão expirada. Entre novamente." }, { status: 401 });

  const src = request.nextUrl.searchParams.get("src");
  if (!src) return Response.json({ message: "Arquivo não informado." }, { status: 400 });

  let source: URL;
  try {
    source = new URL(src, apiBaseUrl);
  } catch {
    return Response.json({ message: "Arquivo inválido." }, { status: 400 });
  }

  const apiOrigin = new URL(apiBaseUrl).origin;
  const trustedOrigins = (process.env.BANKWHITELABEL_DOCUMENT_ORIGINS ?? "")
    .split(",").map((origin) => origin.trim());
  const fromApi = source.origin === apiOrigin;
  const trustedStorage = source.protocol === "https:" && trustedOrigins.includes(source.origin);
  if ((!fromApi && !trustedStorage) || source.username || source.password) {
    return Response.json({ message: "A origem do arquivo não está autorizada." }, { status: 400 });
  }

  const upstream = await fetchUpstream(source, {
    headers: { Accept: "application/pdf, image/*", ...(fromApi ? { Cookie: `user-jwt=${token}` } : {}) },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);

  if (!upstream?.ok || !upstream.body) {
    return Response.json({ message: "Não foi possível carregar o arquivo." }, { status: upstream?.status || 502 });
  }

  const type = upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!type || !inlineTypes.has(type)) {
    return Response.json({ message: "Formato indisponível para pré-visualização." }, { status: 415 });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
