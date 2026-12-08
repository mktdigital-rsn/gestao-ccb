import "server-only";

export async function fetchUpstream(input: string | URL, init?: RequestInit) {
  const response = await fetch(input, { ...init, cache: "no-store", redirect: "manual" });
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    return new Response(null, { status: 502 });
  }
  return response;
}
