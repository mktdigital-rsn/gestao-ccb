"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { LoaderCircle, MailCheck } from "lucide-react";

import { AuthStepHeader } from "@/components/auth-step-header";
import { Button } from "@/components/ui/button";

export function ForgotPasswordForm({ brandName }: { brandName: string }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setPending(true);

    const response = await fetch("/api/session/recuperar-senha", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    const result = await response.json().catch(() => ({}));
    setPending(false);

    if (!response.ok) {
      setError(result.message ?? "Não foi possível concluir a solicitação.");
      return;
    }

    setSent(true);
  }

  if (sent) {
    return (
      <div className="auth-content">
        <AuthStepHeader title="Verifique seu e-mail" subtitle={`Enviamos um link de recuperação para ${email}.`} />

        <div className="space-y-6">
          <div className="rounded-[2px] border border-white/5 bg-white/[0.02] p-4 text-sm leading-relaxed text-neutral-300">
            Se <span className="font-bold text-white">{email}</span> estiver cadastrado em {brandName}, você vai
            receber um e-mail com um link para definir uma nova senha em instantes.
          </div>

          <Button asChild className="auth-secondary" variant="outline">
            <Link href="/login">
              <MailCheck aria-hidden="true" className="size-4" />
              Voltar para o login
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-content">
      <AuthStepHeader title="Recuperar senha" subtitle={`Informe o e-mail cadastrado em ${brandName}`} />

      <form onSubmit={submit} className="space-y-6">
        <label className="auth-label">
          E-mail
          <input
            className="auth-input"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            spellCheck={false}
            required
          />
        </label>

        {error && (
          <p role="alert" aria-live="polite" className="text-sm text-red-400">
            {error}
          </p>
        )}

        <Button type="submit" className="auth-submit" disabled={pending}>
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Enviar link de recuperação
        </Button>

        <Button asChild className="auth-secondary" variant="outline">
          <a href="/login">Voltar para o login</a>
        </Button>
      </form>
    </div>
  );
}
