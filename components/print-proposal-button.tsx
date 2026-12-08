"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

export function PrintProposalButton() {
  return (
    <Button type="button" variant="outline" className="mt-4 h-10 w-full rounded-md bg-white text-xs font-black uppercase tracking-wide" onClick={() => window.print()}>
      <Printer className="size-4" />
      Imprimir proposta
    </Button>
  );
}
