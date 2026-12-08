import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/login-form";
import { getBrand } from "@/lib/brand";

export default async function LoginPage() {
  const brand = await getBrand();

  return (
    <AuthShell brand={brand}>
      <LoginForm brandName={brand.name} />
    </AuthShell>
  );
}
