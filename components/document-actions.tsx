"use client";

import { CheckCircle2, Download, EllipsisVertical, FileUp, ShieldAlert, ShieldCheck, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DocumentFilePicker } from "@/components/document-file-picker";
import { cn } from "@/lib/utils";

type DocumentStatus = "APROVADO" | "REPROVADO_ILEGIVEL" | "REPROVADO_POR_DADOS_INVALIDOS";
type DocumentScope = "documents" | "representative-documents";

export function DocumentActions({
  userId,
  documentId,
  status,
  canEdit,
  canReplace,
  canDelete = canReplace,
  downloadUrl,
  scope = "documents",
}: {
  userId: number;
  documentId: number;
  status: string;
  canEdit: boolean;
  canReplace: boolean;
  canDelete?: boolean;
  downloadUrl?: string | null;
  scope?: DocumentScope;
}) {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [pending, setPending] = useState<string>();
  const [file, setFile] = useState<File>();
  const [error, setError] = useState<string>();

  if (!canEdit) return null;

  const basePath = `/api/admin/users/${userId}/${scope}/${documentId}`;

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  async function update(nextStatus: DocumentStatus) {
    setPending(nextStatus);
    setError(undefined);

    const response = await fetch(`${basePath}/status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: nextStatus }),
    });

    setPending(undefined);

    if (!response.ok) {
      setError("Não foi possível atualizar o documento.");
      return;
    }

    router.refresh();
  }

  async function replace() {
    if (!file) {
      setError("Selecione um arquivo.");
      return false;
    }

    setPending("replace");
    setError(undefined);

    const formData = new FormData();
    formData.set("file", file);

    const response = await fetch(`${basePath}/replace`, {
      method: "POST",
      body: formData,
    });

    setPending(undefined);

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      setError(typeof payload?.message === "string" ? payload.message : "Não foi possível substituir o documento.");
      return false;
    }

    router.refresh();
    return true;
  }

  async function remove() {
    setPending("delete");
    setError(undefined);

    const response = await fetch(basePath, {
      method: "DELETE",
    });

    setPending(undefined);

    if (!response.ok) {
      setError("Não foi possível excluir o documento.");
      return;
    }

    router.refresh();
  }

  return (
    <div className="relative z-20 overflow-visible rounded-lg border border-slate-200 bg-slate-50/80 p-3 shadow-sm" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-md bg-orange-50 text-orange-600 ring-1 ring-orange-100">
            <CheckCircle2 className="size-4" />
          </span>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-500">Ações do documento</p>
        </div>

        {error ? (
          <p className="text-xs font-medium text-destructive" role="alert">
            {error}
          </p>
        ) : (
          <span className="rounded-md bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 shadow-sm ring-1 ring-slate-200">
            Fluxo de revisão
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending !== undefined || status === "APROVADO"}
              className={cn(
                "h-10 flex-1 justify-start rounded-md border-emerald-200 px-3 font-semibold text-emerald-700 hover:bg-emerald-50",
                status === "APROVADO" && "bg-emerald-50"
              )}
            >
              <ShieldCheck aria-hidden="true" className="size-4" />
              Aprovar
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Aprovar documento?</AlertDialogTitle>
              <AlertDialogDescription>Confirme que o arquivo está legível e consistente com o cadastro.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction disabled={pending !== undefined} onClick={() => update("APROVADO")}>
                {pending === "APROVADO" ? "Atualizando…" : "Confirmar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending !== undefined || status === "REPROVADO_ILEGIVEL"}
              className={cn(
                "h-10 flex-1 justify-start rounded-md border-rose-200 px-3 font-semibold text-rose-700 hover:bg-rose-50",
                status === "REPROVADO_ILEGIVEL" && "bg-rose-50"
              )}
            >
              <TriangleAlert aria-hidden="true" className="size-4" />
              Reprovar
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Reprovar documento?</AlertDialogTitle>
              <AlertDialogDescription>Esta opção usa a decisão padrão de ilegibilidade.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction disabled={pending !== undefined} onClick={() => update("REPROVADO_ILEGIVEL")}>
                {pending === "REPROVADO_ILEGIVEL" ? "Atualizando…" : "Confirmar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <div ref={menuRef} className="relative">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={pending !== undefined}
            onClick={() => setMenuOpen((open) => !open)}
            className="size-10 rounded-md border-slate-200 bg-white"
            aria-label="Mais ações"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <EllipsisVertical className="size-4" />
          </Button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute bottom-full right-0 z-[90] mb-2 w-60 overflow-hidden rounded-md border border-slate-200 bg-white p-2 shadow-2xl"
            >
              <MenuAction
                onClick={() => {
                  setMenuOpen(false);
                  update("REPROVADO_POR_DADOS_INVALIDOS");
                }}
                icon={ShieldAlert}
                label="Reprovar por dados inválidos"
                disabled={pending !== undefined}
              />

              {canReplace && (
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
                  onClick={() => {
                    setMenuOpen(false);
                    setFile(undefined);
                    setError(undefined);
                    setReplaceOpen(true);
                  }}
                  disabled={pending !== undefined}
                >
                  <FileUp className="size-4 text-slate-500" />
                  Substituir documento
                </button>
              )}

              <MenuAction
                onClick={() => {
                  setMenuOpen(false);
                  remove();
                }}
                icon={Trash2}
                label="Excluir documento"
                disabled={!canDelete || pending !== undefined}
                destructive
              />

              {downloadUrl && (
                <MenuAction
                  onClick={() => {
                    setMenuOpen(false);
                    window.open(downloadUrl, "_blank", "noopener,noreferrer");
                  }}
                  icon={Download}
                  label="Baixar arquivo"
                  disabled={pending !== undefined}
                />
              )}
            </div>
          )}
        </div>
      </div>

      <AlertDialog
        open={replaceOpen}
        onOpenChange={(open) => {
          setReplaceOpen(open);
          if (!open) {
            setFile(undefined);
            setError(undefined);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Substituir documento?</AlertDialogTitle>
            <AlertDialogDescription>O arquivo anterior será trocado e o documento voltará para análise.</AlertDialogDescription>
          </AlertDialogHeader>
          <DocumentFilePicker
            file={file}
            disabled={pending === "replace"}
            onChange={(next) => {
              setFile(next);
              setError(undefined);
            }}
          />
          {error && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending === "replace"}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              disabled={!file || pending === "replace"}
              onClick={async () => {
                const success = await replace();
                if (success) {
                  setReplaceOpen(false);
                  setFile(undefined);
                }
              }}
            >
              {pending === "replace" ? "Enviando…" : "Substituir"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MenuAction({
  label,
  icon: Icon,
  onClick,
  disabled,
  destructive,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50",
        destructive ? "text-rose-700 hover:bg-rose-50" : "text-slate-700"
      )}
    >
      <Icon className={cn("size-4", destructive ? "text-rose-500" : "text-slate-500")} />
      {label}
    </button>
  );
}

export function DocumentDownloadButton({
  href,
  label = "Baixar",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Button asChild variant="outline" size="sm" className="h-9 rounded-md border-slate-200 bg-white px-4">
      <a href={href} download>
        <Download className="size-4" />
        {label}
      </a>
    </Button>
  );
}
