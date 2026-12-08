/* eslint-disable @next/next/no-img-element */

import { Eye, FileText as LucideFileText, Images } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { AddMissingDocument } from "@/components/add-missing-document";
import { DocumentActions } from "@/components/document-actions";
import { ImageGallery } from "@/components/image-gallery";
import { PdfPreviewDialog } from "@/components/pdf-preview-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdminUserProfile } from "@/lib/server-api";

function FileText(props: ComponentProps<typeof LucideFileText>) {
  return <LucideFileText {...props} />;
}

export function DocumentsOverview({ user }: { user: AdminUserProfile }) {
  const documents = user.documents.map((document) => ({
    ...document,
    downloadUrl: document.downloadUrl ?? document.fileUrl,
  }));

  const manuallyAddableDocuments = [
    {
      kind: "COMPROVANTE_DE_RENDA",
      name: "Comprovante de renda",
      label: "Comprovante de renda",
      description: "Também usado como Imposto de Renda (IRPF/IRPJ). Necessário para solicitações de majoração de limite.",
    },
  ];
  const missingDocuments = user.canEdit
    ? manuallyAddableDocuments.filter((candidate) => !documents.some((document) => document.name === candidate.name))
    : [];

  return (
    <div className="pt-5">
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <FileText className="size-5" />
              Documentos do usuário
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Revise cada arquivo, baixe, substitua ou exclua sem sair da tela.</p>
          </div>
          <Badge variant="outline" className="rounded-md border-slate-200 bg-slate-50 px-3 py-1 text-slate-600">
            {documents.length} {documents.length === 1 ? "arquivo" : "arquivos"}
          </Badge>
        </div>

        {documents.length || missingDocuments.length ? (
          <div className="grid gap-5 xl:grid-cols-3">
            {missingDocuments.map((missing) => (
              <AddMissingDocument key={missing.kind} userId={user.id} kind={missing.kind} label={missing.label} description={missing.description} />
            ))}
            {documents.map((document) => (
              <article
                key={document.id}
                className="flex min-w-0 flex-col overflow-visible rounded-lg border bg-background shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="relative aspect-[4/2.2] overflow-hidden rounded-t-lg border-b bg-slate-50">
                  {document.fileUrl ? (
                    isImageFile(document.fileUrl) ? (
                      <ImageGallery images={[{ src: document.fileUrl, alt: document.name }]}>
                        {/* Preview direto da URL do arquivo; manter como img evita configuração extra de remote patterns. */}
                        <img
                          src={document.fileUrl}
                          alt={document.name}
                          width="640"
                          height="360"
                          loading="lazy"
                          className="size-full cursor-zoom-in object-cover"
                        />
                      </ImageGallery>
                    ) : isPdfFile(document.fileUrl) ? (
                      <PdfPreviewDialog
                        title={document.name}
                        previewSrc={`/api/document-preview?src=${encodeURIComponent(document.fileUrl)}`}
                      >
                        <iframe
                          src={`/api/document-preview?src=${encodeURIComponent(document.fileUrl)}`}
                          title={`Prévia de ${document.name}`}
                          loading="lazy"
                          className="pointer-events-none size-full border-0 bg-white"
                        />
                      </PdfPreviewDialog>
                    ) : (
                      <DocumentPreviewPlaceholder />
                    )
                  ) : (
                    <DocumentPreviewPlaceholder />
                  )}

                  <div className="absolute left-3 top-3">{formatDocumentStatus(document.status)}</div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900" title={document.name}>
                      {document.name}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">Cada cartão traz download e revisão no mesmo bloco.</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {document.downloadUrl ? (
                      <Button asChild variant="outline" size="sm" className="h-9 rounded-md border-slate-200 bg-white px-4">
                        <a href={document.downloadUrl} target="_blank" rel="noreferrer">
                          <Eye className="size-4" />
                          Abrir
                        </a>
                      </Button>
                    ) : (
                      <span className="inline-flex h-9 items-center rounded-full border border-slate-200 bg-slate-50 px-4 text-xs text-muted-foreground">
                        Sem arquivo enviado
                      </span>
                    )}
                  </div>

                  <DocumentActions
                    userId={user.id}
                    documentId={document.id}
                    status={document.status}
                    canEdit={user.canEdit}
                    canReplace={user.canEdit}
                    canDelete={user.isAdmin}
                    downloadUrl={document.downloadUrl}
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum documento cadastrado.</p>
        )}
      </div>
    </div>
  );
}

function DocumentPreviewPlaceholder() {
  return (
    <div className="flex size-full items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <div className="grid size-16 place-items-center rounded-md bg-white shadow-sm ring-1 ring-slate-200">
          <FileText aria-hidden="true" className="size-7 text-slate-400" />
        </div>
        <span className="inline-flex items-center gap-2 rounded-md bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-500 shadow-sm ring-1 ring-slate-200">
          <Images className="size-3.5" />
          Documento sem preview
        </span>
      </div>
    </div>
  );
}

function isPdfFile(value: string) {
  return stripFileLocation(value).endsWith(".pdf");
}

function isImageFile(value: string) {
  const extension = stripFileLocation(value).split(".").pop()?.toLowerCase();
  return extension ? ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif", "svg"].includes(extension) : false;
}

function stripFileLocation(value: string) {
  return value.split("?")[0].split("#")[0].toLowerCase();
}

function formatDocumentStatus(status: string): ReactNode {
  const states: Record<string, { label: string; tone: string }> = {
    APROVADO: {
      label: "Aprovado",
      tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
    },
    AGUARDANDO_ANALISE: {
      label: "Aguardando análise",
      tone: "border-amber-200 bg-amber-50 text-amber-700",
    },
    REPROVADO_ILEGIVEL: {
      label: "Ilegível",
      tone: "border-rose-200 bg-rose-50 text-rose-700",
    },
    REPROVADO_POR_DADOS_INVALIDOS: {
      label: "Dados inválidos",
      tone: "border-rose-200 bg-rose-50 text-rose-700",
    },
  };

  const state = states[status] ?? {
    label: status,
    tone: "border-slate-200 bg-slate-50 text-slate-600",
  };

  return (
    <Badge variant="outline" className={`rounded-md px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] ${state.tone}`}>
      {state.label}
    </Badge>
  );
}
