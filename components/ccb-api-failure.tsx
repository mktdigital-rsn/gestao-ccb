import Link from "next/link";
import { CcbApiError } from "@/lib/ccb-api";
import { CollectionRetryButton } from "@/components/collection-retry-button";

export function CcbApiFailure({ error }: { error: unknown }) {
  const known = error instanceof CcbApiError;
  return <div role="alert" className="space-y-4 rounded-xl border p-6">
    <h1 className="text-xl font-semibold">Consulta de CCBs indisponível</h1>
    <p className="text-sm text-muted-foreground">{known ? error.message : "A resposta da API de CCB não pôde ser carregada. Tente novamente."}</p>
    {known && error.status === 401 ? <Link className="underline" href="/login">Entrar novamente</Link> : <CollectionRetryButton />}
  </div>;
}
