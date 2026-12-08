import Image from "next/image";
import type { ReactNode } from "react";

import "./auth.css";

type AuthShellBrand = {
  shortName: string;
  logoOfficial: string;
};

export function AuthShell({ brand, children }: { brand: AuthShellBrand; children: ReactNode }) {
  return (
    <div className="auth-scene">
      <div className="auth-layout">
        <header className="auth-intro">
          <Image className="auth-brand" alt={brand.shortName} src={brand.logoOfficial} width={1024} height={423} priority />
          <div className="auth-intro-copy">
            <p>Operações de crédito</p>
            <h1>Painel CCB</h1>
            <p>Simulação de crédito e acompanhamento de solicitações e cédulas.</p>
          </div>
        </header>
        <main className="auth-glass">{children}</main>
      </div>
    </div>
  );
}
