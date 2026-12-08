"use client";

import { useRef, useState } from "react";
import { Check, Copy, ExternalLink, FileUp, Link2, Loader2, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  COLETA_DOCUMENTOS,
  COLETA_DOCUMENTOS_EVENT,
  COLETA_DOCUMENTOS_PADRAO,
  formatColetaDateTime,
  IDENTIDADE_KINDS,
  type ColetaDocumentoKind,
  type ColetaDocumentosLink,
} from "@/lib/coleta-documentos";

export function ColetaDocumentosButton({ id, disabled }: { id: string | number; disabled: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        variant="outline"
        className="h-auto min-h-10 whitespace-normal rounded-md border-orange-200 bg-white text-sm font-black uppercase tracking-wide text-[var(--brand-accent)] hover:bg-orange-50 @lg:col-span-2"
      >
        <FileUp className="size-4" />
        Coleta de documentos
      </Button>
      {open ? <ColetaDocumentosDialog id={id} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ColetaDocumentosDialog({ id, onClose }: { id: string | number; onClose: () => void }) {
  const [selected, setSelected] = useState<ColetaDocumentoKind[]>(COLETA_DOCUMENTOS_PADRAO);
  const [requestData, setRequestData] = useState(true);
  const [requestIdentity, setRequestIdentity] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ColetaDocumentosLink | null>(null);

  function toggle(kind: ColetaDocumentoKind) {
    setSelected((current) => (current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind]));
  }

  async function generate() {
    setPending(true);
    setError(null);
    const response = await fetch(`/api/admin/carta-credito/${encodeURIComponent(String(id))}/coleta-documentos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documents: selected, requestData, requestIdentity }),
    }).catch(() => null);
    setPending(false);

    const payload = await response?.json().catch(() => null);
    if (!response?.ok) {
      setError(payload?.message ?? "Não foi possível gerar o link de coleta.");
      return;
    }
    setResult(payload as ColetaDocumentosLink);
    window.dispatchEvent(new CustomEvent(COLETA_DOCUMENTOS_EVENT, { detail: { proposalId: String(id) } }));
  }

  return (
    <Dialog open onOpenChange={(value) => (!value ? onClose() : undefined)}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Coleta de documentos · proposta #{String(id)}</DialogTitle>
          <DialogDescription>
            {result
              ? "Envie a mensagem abaixo ao cliente. O link vale por 48 horas e pede os 6 primeiros dígitos do CPF."
              : "Escolha o que o cliente deve enviar. Um link novo substitui o anterior desta proposta."}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <LinkGerado result={result} onError={setError} />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors sm:col-span-2 ${requestData ? "border-orange-300 bg-orange-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}
            >
              <input type="checkbox" checked={requestData} onChange={() => setRequestData((current) => !current)} className="mt-0.5 size-4 accent-[var(--brand-accent)]" />
              <span>
                <span className="block text-sm font-bold text-slate-900">Dados cadastrais</span>
                <span className="block text-xs font-semibold text-slate-500">
                  Endereço, estado civil, nacionalidade, cargo, data de admissão, PEP e conta de liberação usados na CCB.
                </span>
              </span>
            </label>
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors sm:col-span-2 ${requestIdentity ? "border-orange-300 bg-orange-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}
            >
              <input type="checkbox" checked={requestIdentity} onChange={() => setRequestIdentity((current) => !current)} className="mt-0.5 size-4 accent-[var(--brand-accent)]" />
              <span>
                <span className="block text-sm font-bold text-slate-900">Documento de identidade (RG ou CNH)</span>
                <span className="block text-xs font-semibold text-slate-500">
                  {selected.includes("SELFIE_COM_DOCUMENTO")
                    ? "O cliente envia frente e verso do RG ou da CNH, ou faz a prova de vida, que já fotografa o documento."
                    : "Foto da frente e do verso. O cliente escolhe se envia o RG ou a CNH."}
                </span>
              </span>
            </label>
            {COLETA_DOCUMENTOS.filter((document) => !IDENTIDADE_KINDS.includes(document.kind)).map((document) => {
              const checked = selected.includes(document.kind);
              return (
                <label
                  key={document.kind}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${checked ? "border-orange-300 bg-orange-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggle(document.kind)} className="mt-0.5 size-4 accent-[var(--brand-accent)]" />
                  <span>
                    <span className="block text-sm font-bold text-slate-900">{document.label}</span>
                    <span className="block text-xs font-semibold text-slate-500">{document.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {error ? <p className="rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold leading-5 text-red-700">{error}</p> : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} className="rounded-md">
            {result ? "Fechar" : "Voltar"}
          </Button>
          {result ? (
            <Button type="button" variant="outline" onClick={() => setResult(null)} className="rounded-md">
              Gerar outro link
            </Button>
          ) : (
            <Button type="button" disabled={pending || (!selected.length && !requestData && !requestIdentity)} onClick={generate} className="rounded-md bg-slate-900 text-white hover:bg-slate-800">
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
              Gerar link
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ColetaPendentesButton({ id, count }: { id: string | number; count: number }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ColetaDocumentosLink | null>(null);
  const inFlight = useRef(false);

  async function generate() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    const response = await fetch(`/api/admin/carta-credito/${encodeURIComponent(String(id))}/coleta-documentos/pendentes`, {
      method: "POST",
    }).catch(() => null);
    inFlight.current = false;
    setPending(false);

    const payload = await response?.json().catch(() => null);
    if (!response?.ok) {
      setError(payload?.message ?? "Não foi possível gerar o link dos documentos pendentes.");
      return;
    }
    setResult(payload as ColetaDocumentosLink);
    window.dispatchEvent(new CustomEvent(COLETA_DOCUMENTOS_EVENT, { detail: { proposalId: String(id) } }));
  }

  if (!count && !result) return null;

  return (
    <div className="space-y-2">
      {count ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rose-200 bg-rose-50 p-3">
          <p className="text-xs font-bold leading-5 text-rose-800">
            {count === 1 ? "1 documento reprovado." : `${count} documentos reprovados.`} Gere um link novo pedindo só o que foi recusado. O link atual será substituído.
          </p>
          <Button
            type="button"
            disabled={pending}
            onClick={generate}
            className="h-9 rounded-md bg-rose-600 text-xs font-black uppercase tracking-wide text-white hover:bg-rose-700"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
            Solicitar documentos pendentes
          </Button>
        </div>
      ) : null}
      {error && !result ? <p className="rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold leading-5 text-red-700">{error}</p> : null}
      {result ? (
        <Dialog open onOpenChange={(value) => (!value ? setResult(null) : undefined)}>
          <DialogContent size="lg">
            <DialogHeader>
              <DialogTitle>Documentos pendentes · proposta #{String(id)}</DialogTitle>
              <DialogDescription>Envie a mensagem abaixo ao cliente. O link vale por 48 horas e pede os 6 primeiros dígitos do CPF.</DialogDescription>
            </DialogHeader>
            <LinkGerado result={result} onError={setError} />
            {error ? <p className="rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold leading-5 text-red-700">{error}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResult(null)} className="rounded-md">
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

function LinkGerado({ result, onError }: { result: ColetaDocumentosLink; onError: (message: string) => void }) {
  const [copied, setCopied] = useState<"message" | "link" | null>(null);

  async function copy(kind: "message" | "link", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      onError("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
        <p className="text-[11px] font-black uppercase tracking-wide text-slate-500">Mensagem para o cliente</p>
        <textarea
          readOnly
          value={result.message}
          rows={7}
          className="mt-2 w-full resize-none rounded-md border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-800 outline-none"
          onFocus={(event) => event.currentTarget.select()}
        />
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Button type="button" onClick={() => copy("message", result.message)} className="h-10 rounded-md bg-[var(--brand-accent)] text-sm font-black uppercase tracking-wide text-white hover:opacity-90">
          {copied === "message" ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied === "message" ? "Copiada" : "Copiar mensagem"}
        </Button>
        {result.whatsappUrl ? (
          <Button asChild variant="outline" className="h-10 rounded-md border-emerald-200 bg-white text-sm font-black uppercase tracking-wide text-emerald-700 hover:bg-emerald-50">
            <a href={result.whatsappUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="size-4" />
              Abrir WhatsApp
              <ExternalLink className="size-3.5" />
            </a>
          </Button>
        ) : (
          <p className="flex items-center rounded-md border border-dashed border-slate-200 px-3 text-xs font-semibold leading-5 text-slate-500">
            Sem telefone válido na proposta. Envie a mensagem copiada.
          </p>
        )}
        <Button type="button" variant="outline" onClick={() => copy("link", result.link)} className="h-10 rounded-md border-slate-300 bg-white text-sm font-black uppercase tracking-wide text-slate-800 hover:bg-slate-50">
          {copied === "link" ? <Check className="size-4" /> : <Link2 className="size-4" />}
          {copied === "link" ? "Copiado" : "Copiar link"}
        </Button>
      </div>
      <p className="text-xs font-semibold leading-5 text-slate-500">
        Válido até {formatColetaDateTime(result.expiresAt)}. Itens pedidos:{" "}
        {[
          ...(result.dataRequested ? ["Dados cadastrais"] : []),
          ...(result.identityChoice ? ["Documento de identidade (RG ou CNH)"] : []),
          ...result.requestedDocuments
            .filter((document) => !result.identityChoice || !IDENTIDADE_KINDS.includes(document.kind))
            .map((document) => (document.liveness ? "Prova de vida" : document.label)),
        ].join(", ")}.
      </p>
    </div>
  );
}
