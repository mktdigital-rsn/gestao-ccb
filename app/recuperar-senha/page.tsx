import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { getBrand } from "@/lib/brand";

export default async function RecuperarSenhaPage() {
  const brand = await getBrand();

  return (
    <AuthShell brand={brand}>
      <ForgotPasswordForm brandName={brand.name} />
    </AuthShell>
  );
}
