"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, RefreshCw, ShieldQuestion } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type KycResult = {
  personData: { taxIdNumber: string | null; name: string | null; motherName: string | null; taxIdStatus: string | null } | null;
  kyc: { isCurrentlyPEP: boolean; isCurrentlySanctioned: boolean; wasPreviouslySanctioned: boolean } | null;
  message: string | null;
};

export function ConsultarKycButton({ taxNumber, birthDate, disabled = false }: { taxNumber?: string | null; birthDate?: string | null; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<KycResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cpf = taxNumber?.replace(/\D/g, "") ?? "";
  const nascimento = toBrazilianDate(birthDate);
  const unavailable = cpf.length !== 11 ? "Disponível só para CPF." : !nascimento ? "Disponível depois que a proposta tiver a data de nascimento." : null;

  async function consultar() {
    setLoading(true);
    setError(null);
    const response = await fetch("/api/admin/kyc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taxIdNumber: cpf, birthDate: nascimento }),
    }).catch(() => null);
    const payload = await response?.json().catch(() => null);
    setLoading(false);
    if (!response?.ok) {
      setResult(null);
      setError(payload?.message ?? "Não foi possível consultar o KYC.");
      return;
    }
    setResult(payload as KycResult);
  }

  function abrir() {
    if (unavailable) return;
    setOpen(true);
    void consultar();
  }

  const semRetorno = result && !result.personData?.name;

  return (
    <>
      <div title={unavailable ?? undefined} className="@lg:col-span-2">
        <Button
          type="button"
          disabled={disabled || Boolean(unavailable)}
          onClick={abrir}
          variant="outline"
          className="h-auto min-h-10 w-full whitespace-normal rounded-md border-sky-200 bg-white text-sm font-black uppercase tracking-wide text-sky-800 hover:bg-sky-50"
        >
          <ShieldQuestion className="size-4" />
          Consultar KYC
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Consulta de KYC</DialogTitle>
            <DialogDescription>
              Dados da BigDataCorp para o CPF {formatCpf(cpf)}{nascimento ? ` com nascimento em ${nascimento}` : ""}.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-600"><Loader2 className="size-4 animate-spin" /> Consultando a BigDataCorp…</p>
          ) : error ? (
            <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>
          ) : result ? (
            <div className="space-y-3">
              {semRetorno ? (
                <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  A BigDataCorp não retornou dados para este CPF e data de nascimento. Confira os dados da proposta.
                </p>
              ) : null}
              {result.message ? <p className="text-sm font-semibold text-slate-700">{result.message}</p> : null}
              <dl className="grid gap-2 sm:grid-cols-2">
                <Item label="Nome" value={result.personData?.name} wide />
                <Item label="Nome da mãe" value={result.personData?.motherName} wide />
                <Item label="Situação do CPF" value={semRetorno ? null : result.personData?.taxIdStatus} />
                <Flag label="PEP" value={semRetorno ? null : result.kyc?.isCurrentlyPEP} />
                <Flag label="Sancionado hoje" value={semRetorno ? null : result.kyc?.isCurrentlySanctioned} />
                <Flag label="Já foi sancionado" value={semRetorno ? null : result.kyc?.wasPreviouslySanctioned} />
              </dl>
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={loading} onClick={() => void consultar()}>
              <RefreshCw className="size-4" /> Consultar de novo
            </Button>
            <Button type="button" onClick={() => setOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Item({ label, value, wide }: { label: string; value?: string | null; wide?: boolean }) {
  return (
    <div className={`rounded-md border border-slate-200 bg-slate-50 p-3 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-[11px] font-black uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-slate-950">{value?.trim() || "—"}</dd>
    </div>
  );
}

function Flag({ label, value }: { label: string; value?: boolean | null }) {
  const tone = value == null ? "text-slate-950" : value ? "text-rose-700" : "text-emerald-700";
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
      <dt className="text-[11px] font-black uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={`mt-1 text-sm font-semibold ${tone}`}>{value == null ? "—" : value ? "Sim" : "Não"}</dd>
    </div>
  );
}

function toBrazilianDate(value?: string | null) {
  if (!value) return null;
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return /^\d{2}\/\d{2}\/\d{4}$/.test(value) ? value : null;
}

function formatCpf(digits: string) {
  return digits.length === 11 ? digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : digits || "—";
}
