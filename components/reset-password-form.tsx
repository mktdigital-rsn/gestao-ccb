"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";

import { AuthStepHeader } from "@/components/auth-step-header";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/password-field";

export function ResetPasswordForm({ brandName, token }: { brandName: string; token: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    if (newPassword !== confirmNewPassword) {
      setError("As senhas digitadas não coincidem.");
      return;
    }

    setPending(true);
    const response = await fetch(`/api/session/recuperar-senha/${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword, confirmNewPassword }),
    });

    const result = await response.json().catch(() => ({}));
    setPending(false);

    if (!response.ok) {
      setError(result.message ?? "Não foi possível alterar a senha.");
      return;
    }

    setDone(true);
  }

  if (done) {
    return (
      <div className="auth-content">
        <AuthStepHeader title="Senha alterada" subtitle={`Sua senha de acesso a ${brandName} foi atualizada.`} />

        <div className="flex flex-col items-center gap-6">
          <div className="grid size-12 place-items-center rounded-full bg-emerald-400/10 text-emerald-300">
            <CheckCircle2 aria-hidden="true" className="size-6" />
          </div>
          <Button asChild className="auth-submit">
            <Link href="/login">Ir para o login</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-content">
      <AuthStepHeader title="Definir nova senha" subtitle={`Escolha uma nova senha para acessar ${brandName}`} />

      <form onSubmit={submit} className="space-y-6">
        <PasswordField label="Nova senha" name="newPassword" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />

        <PasswordField
          label="Confirmar nova senha"
          name="confirmNewPassword"
          value={confirmNewPassword}
          onChange={setConfirmNewPassword}
          autoComplete="new-password"
        />

        {error && (
          <p role="alert" aria-live="polite" className="text-sm text-red-400">
            {error}
          </p>
        )}

        <Button type="submit" className="auth-submit" disabled={pending}>
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Alterar senha
        </Button>
      </form>
    </div>
  );
}
