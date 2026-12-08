import { fetchUpstream } from "@/lib/upstream";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";

import { AuthShell } from "@/components/auth-shell";
import { AuthStepHeader } from "@/components/auth-step-header";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { Button } from "@/components/ui/button";
import { getBrand } from "@/lib/brand";
import { apiBaseUrl } from "@/lib/server-api";

async function isTokenValid(token: string) {
  try {
    const response = await fetchUpstream(`${apiBaseUrl}/api/admin/auth/recuperar-senha/${encodeURIComponent(token)}`, {
    });
    if (!response.ok) return false;
    const payload = (await response.json()) as { valid?: boolean };
    return Boolean(payload.valid);
  } catch {
    return false;
  }
}

export default async function RecuperarSenhaTokenPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [brand, valid] = await Promise.all([getBrand(), isTokenValid(token)]);

  return (
    <AuthShell brand={brand}>
      {valid ? (
        <ResetPasswordForm brandName={brand.name} token={token} />
      ) : (
        <div className="auth-content">
          <AuthStepHeader title="Link inválido ou expirado" />

          <div className="flex flex-col items-center gap-6 text-center">
            <div className="grid size-12 place-items-center rounded-full bg-rose-400/10 text-rose-300">
              <ShieldAlert aria-hidden="true" className="size-6" />
            </div>
            <p className="text-sm text-neutral-300">
              Esse link de recuperação de senha não é mais válido. Solicite um novo link para continuar.
            </p>
            <Button asChild className="auth-submit">
              <Link href="/recuperar-senha">Solicitar novo link</Link>
            </Button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
