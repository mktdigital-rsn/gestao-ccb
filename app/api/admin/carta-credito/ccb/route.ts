import { CcbApiError, listProviderCcbs } from "@/lib/ccb-api";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  try {
    const page = await listProviderCcbs({ status: query.get("status") || undefined, cursor: query.get("cursor") || undefined });
    return Response.json(page, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const failure = error instanceof CcbApiError ? error : new CcbApiError(502);
    return Response.json({ message: failure.message, providerStatus: failure.providerStatus }, { status: failure.status, headers: { "Cache-Control": "no-store" } });
  }
}
