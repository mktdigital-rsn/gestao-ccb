"use client";

import Link from "next/link";
import {
  type RefObject,
  useEffect,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { LoaderCircle } from "lucide-react";

import { AuthStepHeader } from "@/components/auth-step-header";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/password-field";

type Phase = "credentials" | "verification";

export function LoginForm({ brandName }: { brandName: string }) {
  const [phase, setPhase] = useState<Phase>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [pendingResend, setPendingResend] = useState(false);
  const tokenInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (phase === "verification") {
      tokenInputRef.current?.focus();
    }
  }, [phase]);

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setMessage(undefined);
    setPendingSubmit(true);

    const response = await fetch("/api/session/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const result = await response.json().catch(() => ({}));
    setPendingSubmit(false);

    if (!response.ok) {
      setError(resolveErrorMessage(result.message, "credentials"));
      return;
    }

    setPhase("verification");
    setMessage("PIN enviado. Se ele vencer, use o botão Reenviar token.");
    setToken("");
  }

  async function submitToken(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setMessage(undefined);
    setPendingSubmit(true);

    const response = await fetch("/api/session/verify-2fa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, token }),
    });

    const result = await response.json().catch(() => ({}));
    setPendingSubmit(false);

    if (!response.ok) {
      setError(resolveErrorMessage(result.message, "verification"));
      setToken("");
      tokenInputRef.current?.focus();
      return;
    }

    window.location.assign(result.redirectTo ?? "/dashboard/credito/solicitacoes");
  }

  async function resendToken() {
    setError(undefined);
    setMessage(undefined);
    setPendingResend(true);

    const response = await fetch("/api/session/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const result = await response.json().catch(() => ({}));
    setPendingResend(false);

    if (!response.ok) {
      setError(result.message ?? "Não foi possível reenviar o token.");
      return;
    }

    setToken("");
    setMessage("Novo PIN enviado. Verifique a caixa de entrada e tente novamente.");
    tokenInputRef.current?.focus();
  }

  if (phase === "credentials") {
    return (
      <div className="auth-content">
        <AuthStepHeader title="Acesse o painel" subtitle={`Acesso restrito à equipe do ${brandName}.`} />

        <form onSubmit={submitCredentials} className="space-y-5">
          <div className="space-y-4">
            <Field label="E-mail" name="email" type="email" placeholder="nome@empresa.com" value={email} onChange={setEmail} autoComplete="email" spellCheck={false} />

            <div className="grid gap-3">
              <PasswordField label="Senha" name="password" value={password} onChange={setPassword} autoComplete="current-password" />
              <div className="text-right">
                <Link href="/recuperar-senha" className="auth-link">
                  Esqueci minha senha
                </Link>
              </div>
            </div>
          </div>

          {error && <ErrorText>{error}</ErrorText>}

          <Button
            type="submit"
            className="auth-submit"
            disabled={pendingSubmit || !email || !password}
          >
            {pendingSubmit && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            Entrar
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="auth-content">
      <AuthStepHeader
        title="Verificação em duas etapas"
        subtitle={`Enviamos o código para ${email || "o e-mail cadastrado"}`}
        onBack={() => setPhase("credentials")}
      />

      <form onSubmit={submitToken} className="space-y-6">
        <PinField
          inputRef={tokenInputRef}
          label="PIN de acesso"
          name="token"
          inputMode="numeric"
          value={token}
          onChange={setToken}
          autoComplete="one-time-code"
          spellCheck={false}
          maxLength={6}
          pattern="[0-9]*"
          sanitize={(value) => value.replace(/\D/g, "").slice(0, 6)}
        />

        {message && !error && <p aria-live="polite" className="text-sm font-medium text-[var(--auth-amber)]">{message}</p>}
        {error && <ErrorText>{error}</ErrorText>}

        <Button
          type="submit"
          className="auth-submit"
          disabled={pendingSubmit || pendingResend || token.length !== 6}
        >
          {pendingSubmit && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Confirmar código
        </Button>

        <button
          type="button"
          onClick={resendToken}
          disabled={pendingSubmit || pendingResend}
          className="auth-link w-full text-center disabled:opacity-50"
        >
          {pendingResend && <LoaderCircle aria-hidden="true" className="mr-1 inline size-3 animate-spin" />}
          Reenviar token
        </button>
      </form>
    </div>
  );
}

function resolveErrorMessage(message: string | undefined, phase: Phase) {
  if (!message) {
    return phase === "verification"
      ? "Não foi possível validar o PIN. Verifique se ele não expirou e tente novamente."
      : "Não foi possível concluir a solicitação.";
  }

  const normalized = message.toLowerCase();
  if (phase === "verification") {
    if (normalized.includes("expir")) {
      return "Seu PIN expirou. Clique em Reenviar token para solicitar outro código.";
    }

    if (normalized.includes("invál") || normalized.includes("inval") || normalized.includes("código") || normalized.includes("codigo")) {
      return "Código inválido. Limpe o PIN e tente novamente.";
    }

    return message;
  }

  return message;
}

function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" aria-live="polite" className="text-sm text-red-400">
      {children}
    </p>
  );
}

function Field({
  label,
  onChange,
  sanitize,
  className,
  ...props
}: Omit<ComponentProps<"input">, "onChange"> & {
  label: string;
  onChange: (value: string) => void;
  sanitize?: (value: string) => string;
}) {
  return (
    <label className="auth-label">
      {label}
      <input
        className={
          className ??
          "auth-input"
        }
        onChange={(event) => onChange(sanitize ? sanitize(event.target.value) : event.target.value)}
        required
        {...props}
      />
    </label>
  );
}

function PinField({
  label,
  value,
  onChange,
  inputRef,
  sanitize,
  ...props
}: Omit<ComponentProps<"input">, "onChange" | "value"> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  sanitize?: (value: string) => string;
}) {
  const [visibleIndex, setVisibleIndex] = useState<number | null>(null);
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? "");
  const activeIndex = visibleIndex === null ? Math.min(value.length, 5) : visibleIndex;

  function update(nextValue: string) {
    onChange(sanitize ? sanitize(nextValue) : nextValue);
  }

  return (
    <label className="auth-label">
      {label}
      <div className="relative">
        <input
          ref={inputRef}
          className="absolute inset-0 h-full w-full cursor-text rounded-[2px] border-0 bg-transparent text-transparent outline-none caret-transparent"
          onChange={(event) => {
            const input = event.currentTarget;
            const caret = input.selectionStart ?? input.value.length;
            const digitsBeforeCaret = input.value.slice(0, caret).replace(/\D/g, "").length;
            setVisibleIndex(digitsBeforeCaret ? Math.min(digitsBeforeCaret - 1, 5) : null);
            update(input.value);
          }}
          onBlur={() => setVisibleIndex(null)}
          value={value}
          required
          aria-label={label}
          {...props}
        />

        <div
          className="pointer-events-none flex w-full items-center justify-center gap-2 sm:gap-3"
          aria-hidden="true"
        >
          {digits.map((digit, index) => {
            const active = activeIndex === index;
            return (
              <span
                key={index}
                className={`grid h-13 min-w-0 flex-1 place-items-center rounded-lg border text-xl font-bold transition-colors ${
                  active
                    ? "border-[var(--auth-amber)] bg-white/10 text-white"
                    : digit
                      ? "border-white/45 bg-white/10 text-white"
                      : "border-white/25 bg-slate-950/45 text-white/45"
                }`}
              >
                {digit && (visibleIndex === index ? digit : "*")}
              </span>
            );
          })}
        </div>
      </div>
    </label>
  );
}
