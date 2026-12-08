"use client";

import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";

export default function ProposalsError({ reset }: { reset: () => void }) {
  return <AdminShell>
    <p role="alert" className="mb-4">Não foi possível carregar a solicitação.</p>
    <Button onClick={reset}>Tentar novamente</Button>
  </AdminShell>;
}
