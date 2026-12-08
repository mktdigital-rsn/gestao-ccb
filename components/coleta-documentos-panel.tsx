"use client";

/* eslint-disable @next/next/no-img-element */
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, CircleDashed, Eye, FileText, FileUp, Loader2, RefreshCw, ScanFace, ShieldCheck, TriangleAlert, Upload, UserRound } from "lucide-react";

import { ColetaDadosButton } from "@/components/coleta-dados-dialog";
import { ColetaPendentesButton } from "@/components/coleta-documentos-dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ImageGallery } from "@/components/image-gallery";
import { PdfPreviewDialog } from "@/components/pdf-preview-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  COLETA_DOCUMENTOS,
  COLETA_DOCUMENTOS_EVENT,
  COLETA_STATUS_EM_ABERTO,
  coletaStatusClass,
  coletaStatusLabels,
  documentoReprovado,
  documentoStatusClass,
  documentoStatusLabels,
  formatColetaDateTime,
  IDENTIDADE_KINDS,
  identidadeRecebida,
  podeGerarColeta,
  provaDeVidaClass,
  provaDeVidaLabels,
  type ColetaDocumentoRecebido,
  type ColetaDocumentosState,
  type DadosCadastrais,
  type DocumentoRevisao,
  type ProvaDeVida,
} from "@/lib/coleta-documentos";

const POLL_INTERVAL_MS = 15_000;

export function ColetaDocumentosPanel({
  proposalId,
  proposalStatus,
  initialState,
  accountDocuments,
}: {
  accountDocuments?: ReactNode;
  proposalId: string | number;
  proposalStatus?: string | null;
  initialState: ColetaDocumentosState | null;
}) {
  const router = useRouter();
  const [state, setState] = useState<ColetaDocumentosState | null>(initialState);
  const [newDocuments, setNewDocuments] = useState(false);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const canReview = podeGerarColeta(proposalStatus);

  const review = useCallback(async (kind: string, status: DocumentoRevisao) => {
    setReviewing(kind);
    setReviewError(null);
    const response = await fetch(
      `/api/admin/carta-credito/${encodeURIComponent(String(proposalId))}/coleta-documentos/documentos/${encodeURIComponent(kind)}/status`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }
    ).catch(() => null);
    setReviewing(null);
    const payload = await response?.json().catch(() => null);
    if (!response?.ok) {
      setReviewError(payload?.message ?? "Não foi possível atualizar o documento.");
      return;
    }
    if (payload?.status) setState(payload as ColetaDocumentosState);
    router.refresh();
  }, [proposalId, router]);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadMessage, setUploadMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  const upload = useCallback(async (kind: string, file: File) => {
    setUploading(kind);
    setUploadMessage(null);
    const body = new FormData();
    body.append("file", file);
    const response = await fetch(
      `/api/admin/carta-credito/${encodeURIComponent(String(proposalId))}/coleta-documentos/documentos/${encodeURIComponent(kind)}`,
      { method: "POST", body }
    ).catch(() => null);
    setUploading(null);
    const payload = await response?.json().catch(() => null);
    if (!response?.ok) {
      setUploadMessage({ tone: "error", text: payload?.message ?? "Não foi possível enviar o documento." });
      return;
    }
    if (payload?.status) setState(payload as ColetaDocumentosState);
    setUploadMessage({ tone: "success", text: `${uploadLabel(kind)} enviado e aprovado.` });
    router.refresh();
  }, [proposalId, router]);
  const signatureRef = useRef(collectedSignature(initialState));

  const load = useCallback(async () => {
    const response = await fetch(`/api/admin/carta-credito/${encodeURIComponent(String(proposalId))}/coleta-documentos`, { cache: "no-store" }).catch(() => null);
    if (!response?.ok) return;
    const next = (await response.json().catch(() => null)) as ColetaDocumentosState | null;
    if (!next?.status) return;
    setState(next);
    const signature = collectedSignature(next);
    if (signature !== signatureRef.current) {
      signatureRef.current = signature;
      setNewDocuments(true);
      router.refresh();
    }
  }, [proposalId, router]);

  useEffect(() => {
    function handleUpdated(event: Event) {
      const detail = (event as CustomEvent<{ proposalId?: string }>).detail;
      if (detail?.proposalId === String(proposalId)) void load();
    }
    window.addEventListener(COLETA_DOCUMENTOS_EVENT, handleUpdated);
    return () => window.removeEventListener(COLETA_DOCUMENTOS_EVENT, handleUpdated);
  }, [load, proposalId]);

  const waiting = state ? COLETA_STATUS_EM_ABERTO.includes(state.status) : false;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [load, waiting]);

  if (!state) return accountDocuments ? <Card className="credit-panel"><CardHeader><CardTitle>Coleta de documentos</CardTitle></CardHeader><CardContent>{accountDocuments}</CardContent></Card> : null;
  const collected = state.documents.filter((document) => document.source === "COLETA_DOCUMENTAL");
  const others = state.documents.filter((document) => document.source !== "COLETA_DOCUMENTAL");
  const uploadProps = canReview ? { pendingKind: uploading, onUpload: upload } : undefined;
  const missingKinds = uploadProps ? ADMIN_UPLOAD_KINDS.filter((item) => !state.documents.some((document) => document.kind === item.kind)).map((item) => item.kind) : [];
  const identidade = !state.identityChoice ? null : state.identityByLiveness ? "pela prova de vida" : identidadeRecebida(state.requestedDocuments);
  const rejectedKinds = [...new Set(state.documents.filter((document) => document.reviewable && documentoReprovado(document.status)).map((document) => document.kind))];
  const reviewProps = canReview ? { pendingKind: reviewing, onReview: review } : undefined;

  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex flex-wrap items-center justify-between gap-3 text-base text-slate-950">
          <span className="flex items-center gap-2">
            <span className="credit-icon"><FileUp className="size-4" /></span>
            Coleta de documentos
          </span>
          <span className={`rounded-md border px-2.5 py-1 text-xs font-black uppercase tracking-wide ${coletaStatusClass[state.status] ?? coletaStatusClass.NAO_SOLICITADA}`}>
            {coletaStatusLabels[state.status] ?? state.status}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-4 lg:p-5">
        {accountDocuments}
        {state.status === "NAO_SOLICITADA" ? (
          <p className="text-sm font-semibold leading-6 text-slate-600">
            Nenhum link enviado. Use a coleta de documentos na ação final para escolher o que solicitar ao cliente.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-4">
            <Info label="Link gerado em" value={formatColetaDateTime(state.createdAt)} />
            <Info label="Válido até" value={formatColetaDateTime(state.expiresAt)} />
            <Info label="Concluído em" value={formatColetaDateTime(state.completedAt)} />
            <Info label="Tentativas de CPF erradas" value={String(state.failedAttempts ?? 0)} />
          </div>
        )}

        {state.requestedDocuments.length || state.dataRequested || state.identityChoice ? (
          <div className="flex flex-wrap gap-2">
            {state.dataRequested ? (
              <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold ${state.dataReceivedAt ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600"}`}>
                {state.dataReceivedAt ? <CheckCircle2 className="size-3.5" /> : <CircleDashed className="size-3.5" />}
                Dados cadastrais
              </span>
            ) : null}
            {state.identityChoice ? (
              <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold ${identidade ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600"}`}>
                {identidade ? <CheckCircle2 className="size-3.5" /> : <CircleDashed className="size-3.5" />}
                {identidade ? `Documento de identidade (${identidade})` : "Documento de identidade (RG ou CNH)"}
              </span>
            ) : null}
            {[...state.requestedDocuments]
              .filter((document) => !state.identityChoice || !IDENTIDADE_KINDS.includes(document.kind))
              .sort((a, b) => Number(Boolean(b.liveness)) - Number(Boolean(a.liveness)))
              .map((document) => (
              <span key={document.kind} className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold ${document.received ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600"}`}>
                {document.received ? <CheckCircle2 className="size-3.5" /> : <CircleDashed className="size-3.5" />}
                {document.liveness ? "Prova de vida" : document.label}
              </span>
            ))}
          </div>
        ) : null}

        {state.minimumDossierApproved ? (
          <p className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold leading-5 text-emerald-800">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Documentação mínima completa: RG ou CNH e comprovante de residência aprovados. A proposta já pode seguir em &ldquo;Aprovar KYC/Documentos&rdquo;.
              {COLETA_STATUS_EM_ABERTO.includes(state.status) ? " O link continua aberto para o cliente enviar o restante; a aprovação encerra o link." : ""}
            </span>
          </p>
        ) : null}

        {canReview || (state.personalData && (state.dataRequested || state.dataReceivedAt || temDados(state.personalData))) ? (
          <DadosCadastraisBlock
            data={state.personalData ?? DADOS_VAZIOS}
            receivedAt={state.dataReceivedAt ?? null}
            pending={Boolean(state.dataRequested)}
            bigDataCorpPep={state.bigDataCorpPep ?? null}
            action={canReview ? (
              <ColetaDadosButton
                proposalId={proposalId}
                data={state.personalData}
                hasData={Boolean(state.personalData && temDados(state.personalData))}
                onSaved={(next) => {
                  setState(next);
                  setUploadMessage({ tone: "success", text: "Dados cadastrais salvos." });
                  router.refresh();
                }}
              />
            ) : null}
          />
        ) : null}

        {state.provaDeVida && state.provaDeVida.status !== "NAO_SOLICITADA" ? <ProvaDeVidaBlock provaDeVida={state.provaDeVida} /> : null}

        {newDocuments ? (
          <p className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 p-3 text-xs font-bold leading-5 text-sky-800">
            <RefreshCw className="mt-0.5 size-3.5 shrink-0" />
            Novos documentos recebidos. Use &ldquo;Refazer análise&rdquo; para a documentoscopia e o facematch considerarem os arquivos.
          </p>
        ) : null}

        <ColetaPendentesButton id={proposalId} count={canReview ? rejectedKinds.length : 0} />

        {reviewError ? <p className="rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold leading-5 text-red-700">{reviewError}</p> : null}

        {uploadMessage ? (
          <p role={uploadMessage.tone === "error" ? "alert" : "status"} className={`rounded-md border p-3 text-xs font-semibold leading-5 ${uploadMessage.tone === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            {uploadMessage.text}
          </p>
        ) : null}

        {collected.length ? <DocumentGrid title="Recebidos pelo link" documents={collected} review={reviewProps} upload={uploadProps} /> : null}
        {others.length || missingKinds.length ? <DocumentGrid title="Documentos da proposta" documents={others} review={reviewProps} upload={uploadProps} missingKinds={missingKinds} /> : null}
      </CardContent>
    </Card>
  );
}

/** Prova de vida da BigDataCorp: o cliente só conclui o envio com ela aprovada, como no onboarding de conta. */
function ProvaDeVidaBlock({ provaDeVida }: { provaDeVida: ProvaDeVida }) {
  return (
    <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-black text-slate-900">
          <ScanFace className="size-4 text-[var(--brand-accent)]" /> Prova de vida (BigDataCorp)
        </p>
        <span className={`rounded-md border px-2.5 py-1 text-xs font-black uppercase tracking-wide ${provaDeVidaClass[provaDeVida.status] ?? provaDeVidaClass.NAO_INICIADA}`}>
          {provaDeVidaLabels[provaDeVida.status] ?? provaDeVida.status}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Info label="Tentativas" value={String(provaDeVida.sessions ?? 0)} />
        <Info label="Reprovações" value={String(provaDeVida.failures ?? 0)} />
        <Info label="Resultado do liveness" value={provaDeVida.providerStatus ?? "—"} />
        <Info label="Facematch (código)" value={provaDeVida.faceMatchCode == null ? "—" : `${provaDeVida.faceMatchCode}${provaDeVida.faceMatchCode === 80 ? " (aprovado)" : ""}`} />
      </div>
      {provaDeVida.images.length ? <DocumentGrid title="Evidência da prova de vida (BigDataCorp)" documents={provaDeVida.images} /> : null}
    </div>
  );
}

const DADOS_VAZIOS: DadosCadastrais = {
  zipCode: null,
  street: null,
  streetNumber: null,
  streetComplement: null,
  neighborhood: null,
  city: null,
  state: null,
  maritalStatus: null,
  nationality: null,
  occupation: null,
  admissionDate: null,
  pep: null,
  releaseBank: null,
  releaseBranch: null,
  releaseAccount: null,
  releasePixKey: null,
};

function temDados(data: DadosCadastrais) {
  return Object.values(data).some((value) => value !== null && value !== "");
}

function DadosCadastraisBlock({
  data,
  receivedAt,
  pending,
  bigDataCorpPep,
  action,
}: {
  data: DadosCadastrais;
  receivedAt: string | null;
  pending: boolean;
  bigDataCorpPep: boolean | null;
  action?: ReactNode;
}) {
  const address = [data.street, data.streetNumber, data.streetComplement, data.neighborhood, data.city, data.state, data.zipCode].filter(Boolean).join(", ");
  const pepLabel = (value: boolean | null) => (value === true ? "Sim" : value === false ? "Não" : "—");
  const divergent = receivedAt != null && bigDataCorpPep != null && data.pep != null && bigDataCorpPep !== data.pep;
  return (
    <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-black text-slate-900">
          <UserRound className="size-4 text-[var(--brand-accent)]" /> Dados cadastrais
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-md border px-2.5 py-1 text-xs font-black uppercase tracking-wide ${receivedAt ? "border-emerald-200 bg-emerald-50 text-emerald-800" : pending ? "border-amber-200 bg-amber-50 text-amber-800" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
            {receivedAt ? `Recebidos em ${formatColetaDateTime(receivedAt)}` : pending ? "Aguardando o cliente" : "Dados da proposta"}
          </span>
          {action}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Info label="Endereço" value={address || "—"} className="sm:col-span-2" />
        <Info label="Estado civil" value={data.maritalStatus ?? "—"} />
        <Info label="Nacionalidade" value={data.nationality ?? "—"} />
        <Info label="Cargo" value={data.occupation ?? "—"} />
        <Info label="Data de admissão" value={formatDate(data.admissionDate)} />
        <Info label="PEP declarado" value={pepLabel(data.pep)} />
        <Info label="PEP na BigDataCorp" value={pepLabel(bigDataCorpPep)} />
        <Info label="Banco" value={data.releaseBank ?? "—"} />
        <Info label="Agência" value={data.releaseBranch ?? "—"} />
        <Info label="Conta" value={data.releaseAccount ?? "—"} />
        <Info label="Chave Pix" value={data.releasePixKey ?? "—"} />
      </div>
      {divergent ? (
        <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-800">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          O PEP declarado pelo cliente é diferente do resultado da BigDataCorp. Confira antes de seguir com a CCB.
        </p>
      ) : null}
    </div>
  );
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

type ReviewProps = { pendingKind: string | null; onReview: (kind: string, status: DocumentoRevisao) => void };

function DocumentReview({ document, review }: { document: ColetaDocumentoRecebido; review: ReviewProps }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const busy = review.pendingKind !== null;
  const loading = review.pendingKind === document.kind;
  return (
    <div className="flex gap-2 pt-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy || document.status === "APROVADO"}
        onClick={() => review.onReview(document.kind, "APROVADO")}
        className="h-8 flex-1 rounded-md border-emerald-200 px-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
      >
        {loading ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
        Aprovar
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => setRejectOpen(true)}
        className="h-8 flex-1 rounded-md border-rose-200 px-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
      >
        <TriangleAlert className="size-3.5" />
        Reprovar
      </Button>
      <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reprovar {document.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              Escolha o motivo. Depois, use &ldquo;Solicitar documentos pendentes&rdquo; para pedir de novo ao cliente tudo o que foi reprovado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-2 sm:grid-cols-2">
            {(["REPROVADO_ILEGIVEL", "REPROVADO_POR_DADOS_INVALIDOS"] as const).map((status) => (
              <Button
                key={status}
                type="button"
                variant="outline"
                disabled={document.status === status}
                onClick={() => {
                  setRejectOpen(false);
                  review.onReview(document.kind, status);
                }}
                className="h-10 rounded-md border-rose-200 font-semibold text-rose-700 hover:bg-rose-50"
              >
                {status === "REPROVADO_ILEGIVEL" ? "Ilegível" : "Dados inválidos"}
              </Button>
            ))}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type UploadProps = { pendingKind: string | null; onUpload: (kind: string, file: File) => void };

const ADMIN_UPLOAD_KINDS = COLETA_DOCUMENTOS;
const PDF_KINDS = ["COMPROVANTE_DE_RESIDENCIA", "COMPROVANTE_DE_RENDA"];

function uploadLabel(kind: string) {
  return COLETA_DOCUMENTOS.find((document) => document.kind === kind)?.label ?? kind;
}

function acceptFor(kind: string) {
  return PDF_KINDS.includes(kind) ? "image/jpeg,image/png,application/pdf" : "image/jpeg,image/png";
}

function canUpload(kind: string) {
  return ADMIN_UPLOAD_KINDS.some((document) => document.kind === kind);
}

function UploadFileButton({ kind, upload, label }: { kind: string; upload: UploadProps; label: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const loading = upload.pendingKind === kind;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={upload.pendingKind !== null}
        onClick={() => inputRef.current?.click()}
        className="mt-1 h-8 w-full rounded-md border-slate-200 px-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
      >
        {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
        {label}
      </Button>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={acceptFor(kind)}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) upload.onUpload(kind, file);
        }}
      />
    </>
  );
}

function DocumentGrid({ title, documents, review, upload, missingKinds = [] }: { title: string; documents: ColetaDocumentosState["documents"]; review?: ReviewProps; upload?: UploadProps; missingKinds?: string[] }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-black uppercase tracking-wide text-slate-500">{title}</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {documents.map((document, index) => (
          <CollectedDocumentCard key={`${document.kind}-${index}`} document={document} review={review} upload={upload} />
        ))}
        {upload ? missingKinds.map((kind) => <MissingDocumentCard key={kind} kind={kind} upload={upload} />) : null}
      </div>
    </div>
  );
}

function MissingDocumentCard({ kind, upload }: { kind: string; upload: UploadProps }) {
  return (
    <div className="overflow-hidden rounded-md border border-dashed border-slate-300 bg-white">
      <div className="flex h-40 items-center justify-center bg-slate-50">
        <FileText className="size-8 text-slate-300" />
      </div>
      <div className="space-y-1 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-900">{uploadLabel(kind)}</p>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-black text-slate-600">Não enviado</span>
        </div>
        <p className="text-xs font-semibold text-slate-400">{PDF_KINDS.includes(kind) ? "JPG, PNG ou PDF até 15 MB" : "JPG ou PNG até 15 MB"}</p>
        <UploadFileButton kind={kind} upload={upload} label="Enviar arquivo" />
      </div>
    </div>
  );
}

function CollectedDocumentCard({ document, review, upload }: { document: ColetaDocumentoRecebido; review?: ReviewProps; upload?: UploadProps }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const path = document.previewUrl?.split("?")[0].toLowerCase() ?? "";
  const isImage = Boolean(document.contentType?.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)$/.test(path));
  const isPdf = document.contentType?.split(";")[0] === "application/pdf" || path.endsWith(".pdf");
  const previewSrc = document.previewUrl ? `/api/document-preview?src=${encodeURIComponent(document.previewUrl)}` : "";
  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
      <div className="flex h-40 items-center justify-center bg-slate-100">
        {document.previewUrl && isImage ? (
          <ImageGallery images={[{ src: document.previewUrl, alt: document.label }]}>
            <img ref={imageRef} src={document.previewUrl} alt={document.label} className="h-40 w-full cursor-zoom-in object-contain" />
          </ImageGallery>
        ) : document.previewUrl && isPdf ? (
          <PdfPreviewDialog title={document.label} previewSrc={previewSrc}>
            <div className="flex h-40 items-center justify-center"><FileText className="size-8 text-slate-400" /></div>
          </PdfPreviewDialog>
        ) : (
          <FileText className="size-8 text-slate-400" />
        )}
      </div>
      <div className="space-y-1 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-900">{document.label}</p>
          {document.reviewable && document.status && documentoStatusLabels[document.status] ? (
            <span className={`rounded-md border px-2 py-0.5 text-[11px] font-black ${documentoStatusClass[document.status] ?? "border-slate-200 bg-slate-50 text-slate-600"}`}>
              {documentoStatusLabels[document.status]}
            </span>
          ) : null}
        </div>
        {document.receivedAt ? <p className="text-xs font-semibold text-slate-500">{document.source === "ADMIN" ? "Enviado em" : "Recebido em"} {formatColetaDateTime(document.receivedAt)}</p> : null}
        {document.kind === "SELFIE_COM_DOCUMENTO" ? (
          <p className="text-xs font-semibold text-slate-500">
            {document.source === "ADMIN" ? "Enviada pelo admin" : document.source === "COLETA_DOCUMENTAL" ? "Prova de vida BigDataCorp" : "Enviada na solicitação"}
          </p>
        ) : null}
        {document.previewUrl && isImage ? (
          <button type="button" onClick={() => imageRef.current?.click()} className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-[var(--brand-accent)] hover:underline">
            Visualizar documento <Eye className="size-3" />
          </button>
        ) : document.previewUrl && isPdf ? (
          <PdfPreviewDialog title={document.label} previewSrc={previewSrc}>
            <span className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-[var(--brand-accent)] hover:underline">Visualizar documento <Eye className="size-3" /></span>
          </PdfPreviewDialog>
        ) : (
          <p className="text-xs font-semibold text-slate-400">Arquivo sem prévia disponível</p>
        )}
        {review && document.reviewable ? <DocumentReview document={document} review={review} /> : null}
        {upload && canUpload(document.kind) ? <UploadFileButton kind={document.kind} upload={upload} label="Substituir arquivo" /> : null}
      </div>
    </div>
  );
}

function Info({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={`rounded-md border bg-white p-3 shadow-sm ${className ?? ""}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function collectedSignature(state: ColetaDocumentosState | null) {
  if (!state) return "";
  const received = state.requestedDocuments.filter((document) => document.received).map((document) => document.kind);
  return `${state.status}|${received.join(",")}|${state.provaDeVida?.status ?? ""}|${state.dataReceivedAt ?? ""}`;
}
