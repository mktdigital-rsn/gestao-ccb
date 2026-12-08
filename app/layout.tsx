import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getBrand } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: "Painel CCB",
  description: "Solicitações de crédito e Gestão CCB",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const brand = await getBrand();

  return (
    <html lang="pt-BR" className={`h-full antialiased ${brand.themeClass}`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
