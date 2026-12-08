"use client";

import { FileUp, Images } from "lucide-react";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function AddMissingDocument({
  userId,
  kind,
  label,
  description,
}: {
  userId: number;
  kind: string;
  label: string;
  description: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function handleFileChange(file: File | undefined) {
    if (!file) return;

    setPending(true);
    setError(undefined);

    const formData = new FormData();
    formData.set("file", file);
    formData.set("kind", kind);

    const response = await fetch(`/api/admin/users/${userId}/documents`, {
      method: "POST",
      body: formData,
    });

    setPending(false);

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      setError(typeof payload?.message === "string" ? payload.message : "Não foi possível adicionar o documento.");
      return;
    }

    if (inputRef.current) inputRef.current.value = "";
    router.refresh();
  }

  return (
    <article className="flex min-w-0 flex-col overflow-visible rounded-lg border border-dashed border-slate-300 bg-background shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/2.2] overflow-hidden rounded-t-lg border-b bg-slate-50">
        <div className="flex size-full items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100">
          <div className="flex flex-col items-center gap-3 text-slate-500">
            <div className="grid size-16 place-items-center rounded-md bg-white shadow-sm ring-1 ring-slate-200">
              <Images aria-hidden="true" className="size-7 text-slate-400" />
            </div>
          </div>
        </div>

        <div className="absolute left-3 top-3">
          <Badge variant="outline" className="rounded-md border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-700">
            Não enviado
          </Badge>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{label}</p>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>

        {error ? (
          <p className="text-xs font-medium text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            className="h-9 rounded-md border-slate-200 bg-white px-4"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp className="size-4" />
            {pending ? "Enviando…" : "Adicionar documento"}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            className="hidden"
            aria-label={`Arquivo de ${label}`}
            onChange={(event) => handleFileChange(event.target.files?.[0])}
          />
        </div>
      </div>
    </article>
  );
}
