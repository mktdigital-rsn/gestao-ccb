import type { ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";

import { HashScrollFix } from "@/components/hash-scroll-fix";
import { Button } from "@/components/ui/button";

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-background">
      <a href="#main-content" className="sr-only focus:not-sr-only">Pular para o conteúdo</a>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
          <span className="font-bold">Painel CCB</span>
          <nav aria-label="Área de crédito" className="flex flex-wrap items-center gap-1">
            <Button variant="ghost" asChild>
              <Link href="/dashboard/credito/solicitacoes">Solicitações</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link href="/dashboard/credito/recebiveis">Gestão CCB</Link>
            </Button>
          </nav>
          <form action="/api/session/logout" method="post">
            <Button variant="ghost" type="submit"><LogOut aria-hidden="true" className="size-4" />Sair</Button>
          </form>
        </div>
      </header>
      <main id="main-content" className="admin-main mx-auto max-w-screen-2xl">
        <HashScrollFix />
        {children}
      </main>
    </div>
  );
}
