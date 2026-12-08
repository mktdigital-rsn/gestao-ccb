"use client";

import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, PencilLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ColetaDocumentosState, DadosCadastrais } from "@/lib/coleta-documentos";

const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
const ESTADOS_CIVIS = ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Separado(a)", "Viúvo(a)"];

type Form = {
  zipCode: string;
  street: string;
  streetNumber: string;
  streetComplement: string;
  neighborhood: string;
  city: string;
  state: string;
  maritalStatus: string;
  nationality: string;
  occupation: string;
  admissionDate: string;
  pep: "" | "sim" | "nao";
  releaseBank: string;
  releaseBranch: string;
  releaseAccount: string;
  releasePixKey: string;
};

type MissingField = { field: keyof Form; label: string };

const REQUIRED_FIELDS: MissingField[] = [
  { field: "street", label: "endereço" },
  { field: "streetNumber", label: "número" },
  { field: "neighborhood", label: "bairro" },
  { field: "city", label: "cidade" },
  { field: "state", label: "UF" },
  { field: "maritalStatus", label: "estado civil" },
  { field: "nationality", label: "nacionalidade" },
  { field: "occupation", label: "cargo ou profissão" },
  { field: "releaseBank", label: "banco" },
  { field: "releaseBranch", label: "agência" },
  { field: "releaseAccount", label: "conta" },
  { field: "releasePixKey", label: "chave Pix" },
];

function formatCep(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

function toForm(data: DadosCadastrais | null | undefined): Form {
  return {
    zipCode: formatCep(data?.zipCode ?? ""),
    street: data?.street ?? "",
    streetNumber: data?.streetNumber ?? "",
    streetComplement: data?.streetComplement ?? "",
    neighborhood: data?.neighborhood ?? "",
    city: data?.city ?? "",
    state: (data?.state ?? "").toUpperCase(),
    maritalStatus: data?.maritalStatus ?? "",
    nationality: data?.nationality ?? "Brasileira",
    occupation: data?.occupation ?? "",
    admissionDate: data?.admissionDate ?? "",
    pep: data?.pep === true ? "sim" : data?.pep === false ? "nao" : "",
    releaseBank: data?.releaseBank ?? "",
    releaseBranch: data?.releaseBranch ?? "",
    releaseAccount: data?.releaseAccount ?? "",
    releasePixKey: data?.releasePixKey ?? "",
  };
}

function missingFields(form: Form): MissingField[] {
  const missing: MissingField[] = [];
  if (form.zipCode.replace(/\D/g, "").length !== 8) missing.push({ field: "zipCode", label: "CEP" });
  for (const item of REQUIRED_FIELDS) {
    if (!form[item.field].trim()) missing.push(item);
  }
  if (!form.pep) missing.push({ field: "pep", label: "PEP" });
  return missing;
}

function joinItems(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

const inputClass = "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-[var(--brand-accent)] focus:ring-2 focus:ring-[var(--brand-accent)]/15 disabled:opacity-60";
const invalidClass = "border-red-400 bg-red-50/60 focus:border-red-500 focus:ring-red-500/10";

export function ColetaDadosButton({
  proposalId,
  data,
  hasData,
  onSaved,
}: {
  proposalId: string | number;
  data: DadosCadastrais | null | undefined;
  hasData: boolean;
  onSaved: (state: ColetaDocumentosState) => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>(() => toForm(data));
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cepStatus, setCepStatus] = useState<"idle" | "loading" | "error">("idle");
  const [cepMessage, setCepMessage] = useState<string | null>(null);
  const lastCep = useRef("");
  const formRef = useRef<HTMLFormElement>(null);
  const [focusTick, setFocusTick] = useState(0);

  useEffect(() => {
    if (!focusTick) return;
    const timer = window.setTimeout(() => {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [focusTick]);
  const missing = submitted ? missingFields(form) : [];
  const invalid = (field: keyof Form) => missing.some((item) => item.field === field);
  const fieldClass = (field: keyof Form) => `${inputClass} ${invalid(field) ? invalidClass : ""}`;
  const today = new Date().toISOString().slice(0, 10);

  function set<K extends keyof Form>(field: K, value: Form[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openDialog(value: boolean) {
    if (value) {
      const initial = toForm(data);
      setForm(initial);
      lastCep.current = initial.zipCode.replace(/\D/g, "");
      setSubmitted(false);
      setError(null);
      setCepStatus("idle");
      setCepMessage(null);
    }
    setOpen(value);
  }

  async function lookupCep(digits: string) {
    setCepStatus("loading");
    setCepMessage(null);
    const response = await fetch(`/api/admin/cep/${digits}`, { cache: "no-store" }).catch(() => null);
    const payload = (await response?.json().catch(() => null)) as Record<string, string> | null;
    if (!response?.ok || !payload) {
      setCepStatus("error");
      setCepMessage(payload?.message ?? "Não encontramos esse CEP. Preencha o endereço manualmente.");
      return;
    }
    setCepStatus("idle");
    setForm((current) => ({
      ...current,
      street: payload.street || current.street,
      neighborhood: payload.neighborhood || current.neighborhood,
      city: payload.city || current.city,
      state: (payload.state || current.state).toUpperCase(),
    }));
  }

  function changeCep(value: string) {
    const formatted = formatCep(value);
    set("zipCode", formatted);
    const digits = formatted.replace(/\D/g, "");
    if (digits.length === 8 && digits !== lastCep.current) {
      lastCep.current = digits;
      void lookupCep(digits);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problems = missingFields(form);
    if (problems.length) {
      setSubmitted(true);
      const message = `Preencha ${problems.length === 1 ? "o campo" : "os campos"} ${joinItems(problems.map((item) => item.label))}.`;
      setError(`${message} ${problems.length === 1 ? "Ele está destacado" : "Eles estão destacados"} em vermelho.`);
      setFocusTick((tick) => tick + 1);
      return;
    }
    setSubmitted(false);
    setPending(true);
    setError(null);
    const response = await fetch(`/api/admin/carta-credito/${encodeURIComponent(String(proposalId))}/coleta-documentos/dados`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zipCode: form.zipCode.replace(/\D/g, ""),
        street: form.street,
        streetNumber: form.streetNumber,
        streetComplement: form.streetComplement || null,
        neighborhood: form.neighborhood,
        city: form.city,
        state: form.state,
        maritalStatus: form.maritalStatus,
        nationality: form.nationality,
        occupation: form.occupation,
        admissionDate: form.admissionDate || null,
        pep: form.pep === "sim",
        releaseBank: form.releaseBank,
        releaseBranch: form.releaseBranch,
        releaseAccount: form.releaseAccount,
        releasePixKey: form.releasePixKey || null,
      }),
    }).catch(() => null);
    setPending(false);
    const payload = await response?.json().catch(() => null);
    if (!response?.ok || !payload?.status) {
      setError(payload?.message ?? "Não foi possível salvar os dados.");
      return;
    }
    onSaved(payload as ColetaDocumentosState);
    setOpen(false);
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => openDialog(true)} className="h-8 rounded-md border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50">
        <PencilLine className="size-3.5" />
        {hasData ? "Editar dados" : "Cadastrar dados"}
      </Button>
      <Dialog open={open} onOpenChange={openDialog}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{hasData ? "Editar dados cadastrais" : "Cadastrar dados cadastrais"}</DialogTitle>
            <DialogDescription>
              Os dados ficam gravados na proposta e seguem para a CCB. Se o link ativo pediu os dados, eles contam como recebidos.
            </DialogDescription>
          </DialogHeader>
          <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
            <Section title="Endereço" disabled={pending}>
              <Field label="CEP" invalid={invalid("zipCode")} hint={cepStatus === "loading" ? "Buscando o endereço..." : cepMessage ?? undefined} hintTone={cepStatus === "error" ? "error" : "neutral"}>
                <input className={fieldClass("zipCode")} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" value={form.zipCode} onChange={(event) => changeCep(event.target.value)} aria-invalid={invalid("zipCode")} />
              </Field>
              <Field label="Endereço" className="sm:col-span-2" invalid={invalid("street")}>
                <input className={fieldClass("street")} value={form.street} maxLength={180} onChange={(event) => set("street", event.target.value)} aria-invalid={invalid("street")} />
              </Field>
              <Field label="Número" invalid={invalid("streetNumber")}>
                <input className={fieldClass("streetNumber")} value={form.streetNumber} maxLength={30} onChange={(event) => set("streetNumber", event.target.value)} aria-invalid={invalid("streetNumber")} />
              </Field>
              <Field label="Complemento (opcional)">
                <input className={inputClass} value={form.streetComplement} maxLength={120} onChange={(event) => set("streetComplement", event.target.value)} />
              </Field>
              <Field label="Bairro" invalid={invalid("neighborhood")}>
                <input className={fieldClass("neighborhood")} value={form.neighborhood} maxLength={100} onChange={(event) => set("neighborhood", event.target.value)} aria-invalid={invalid("neighborhood")} />
              </Field>
              <Field label="Cidade" invalid={invalid("city")}>
                <input className={fieldClass("city")} value={form.city} maxLength={100} onChange={(event) => set("city", event.target.value)} aria-invalid={invalid("city")} />
              </Field>
              <Field label="UF" invalid={invalid("state")}>
                <select className={fieldClass("state")} value={form.state} onChange={(event) => set("state", event.target.value)} aria-invalid={invalid("state")}>
                  <option value="">Selecione</option>
                  {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </Field>
            </Section>
            <Section title="Dados pessoais" disabled={pending}>
              <Field label="Estado civil" invalid={invalid("maritalStatus")}>
                <select className={fieldClass("maritalStatus")} value={form.maritalStatus} onChange={(event) => set("maritalStatus", event.target.value)} aria-invalid={invalid("maritalStatus")}>
                  <option value="">Selecione</option>
                  {[...ESTADOS_CIVIS, ...(form.maritalStatus && !ESTADOS_CIVIS.includes(form.maritalStatus) ? [form.maritalStatus] : [])].map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
              </Field>
              <Field label="Nacionalidade" invalid={invalid("nationality")}>
                <input className={fieldClass("nationality")} value={form.nationality} maxLength={60} onChange={(event) => set("nationality", event.target.value)} aria-invalid={invalid("nationality")} />
              </Field>
              <Field label="Cargo ou profissão" invalid={invalid("occupation")}>
                <input className={fieldClass("occupation")} value={form.occupation} maxLength={120} onChange={(event) => set("occupation", event.target.value)} aria-invalid={invalid("occupation")} />
              </Field>
              <Field label="Data de admissão (opcional)">
                <input type="date" max={today} className={inputClass} value={form.admissionDate} onChange={(event) => set("admissionDate", event.target.value)} />
              </Field>
              <Field label="Pessoa politicamente exposta (PEP)" invalid={invalid("pep")}>
                <select className={fieldClass("pep")} value={form.pep} onChange={(event) => set("pep", event.target.value as Form["pep"])} aria-invalid={invalid("pep")}>
                  <option value="">Selecione</option>
                  <option value="nao">Não</option>
                  <option value="sim">Sim</option>
                </select>
              </Field>
            </Section>
            <Section title="Conta para liberação" disabled={pending}>
              <Field label="Banco" invalid={invalid("releaseBank")} hint="Código e nome, por exemplo: 341 - Itaú.">
                <input className={fieldClass("releaseBank")} value={form.releaseBank} maxLength={120} onChange={(event) => set("releaseBank", event.target.value)} aria-invalid={invalid("releaseBank")} />
              </Field>
              <Field label="Agência" invalid={invalid("releaseBranch")}>
                <input className={fieldClass("releaseBranch")} inputMode="numeric" value={form.releaseBranch} maxLength={20} onChange={(event) => set("releaseBranch", event.target.value)} aria-invalid={invalid("releaseBranch")} />
              </Field>
              <Field label="Conta com dígito" invalid={invalid("releaseAccount")}>
                <input className={fieldClass("releaseAccount")} value={form.releaseAccount} maxLength={30} onChange={(event) => set("releaseAccount", event.target.value)} aria-invalid={invalid("releaseAccount")} />
              </Field>
              <Field label="Chave Pix" invalid={invalid("releasePixKey")}>
                <input className={fieldClass("releasePixKey")} value={form.releasePixKey} maxLength={140} onChange={(event) => set("releasePixKey", event.target.value)} aria-invalid={invalid("releasePixKey")} />
              </Field>
            </Section>
            {error ? (
              <p role="alert" className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => openDialog(false)} disabled={pending}>Cancelar</Button>
              <Button type="submit" disabled={pending} className="bg-[var(--brand-accent)] text-white hover:opacity-90">
                {pending ? <Loader2 className="size-4 animate-spin" /> : null}
                {pending ? "Salvando..." : "Salvar dados"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Section({ title, disabled, children }: { title: string; disabled?: boolean; children: ReactNode }) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-xs font-black uppercase tracking-wide text-slate-500">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
    </fieldset>
  );
}

function Field({ label, invalid = false, hint, hintTone = "neutral", className, children }: { label: string; invalid?: boolean; hint?: string; hintTone?: "neutral" | "error"; className?: string; children: ReactNode }) {
  return (
    <label className={`block space-y-1 ${className ?? ""}`}>
      <span className={`text-[11px] font-bold uppercase tracking-wide ${invalid ? "text-red-600" : "text-slate-500"}`}>{label}</span>
      {children}
      {invalid ? <span className="block text-[11px] font-bold leading-relaxed text-red-600">Campo obrigatório</span> : null}
      {hint ? <span className={`block text-[11px] font-semibold leading-relaxed ${hintTone === "error" ? "text-amber-700" : "text-slate-400"}`}>{hint}</span> : null}
    </label>
  );
}
