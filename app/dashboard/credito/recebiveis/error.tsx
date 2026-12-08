"use client";

export default function CcbError({ reset }: { reset: () => void }) {
  return <div className="space-y-4 rounded-xl border p-6" role="alert">
    <h2 className="text-xl font-semibold">Não foi possível consultar as CCBs</h2>
    <p className="text-sm text-muted-foreground">Verifique sua sessão e a disponibilidade da integração CCB no servidor e tente novamente.</p>
    <button className="rounded-md border px-4 py-2" onClick={reset}>Tentar novamente</button>
  </div>;
}
