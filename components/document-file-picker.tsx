"use client";

import { FileText, UploadCloud, X } from "lucide-react";
import { useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const ACCEPT = "image/jpeg,image/png,application/pdf";

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentFilePicker({
  file,
  onChange,
  disabled,
}: {
  file?: File;
  onChange: (file: File | undefined) => void;
  disabled?: boolean;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function select(next: File | undefined) {
    onChange(next);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        disabled={disabled}
        aria-label="Arquivo do documento"
        onChange={(event) => select(event.target.files?.[0])}
      />

      {file ? (
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-orange-50 text-orange-600 ring-1 ring-orange-100">
            <FileText className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-800" title={file.name}>
              {file.name}
            </p>
            <p className="text-xs text-slate-500">{formatSize(file.size)}</p>
          </div>
          <label
            htmlFor={inputId}
            className={cn(
              "cursor-pointer rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100",
              disabled && "pointer-events-none opacity-50"
            )}
          >
            Trocar
          </label>
          <button
            type="button"
            onClick={() => select(undefined)}
            disabled={disabled}
            className="inline-flex size-8 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Remover arquivo selecionado"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const dropped = event.dataTransfer.files?.[0];
            if (!disabled && dropped && ACCEPT.split(",").includes(dropped.type)) select(dropped);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition hover:border-orange-400 hover:bg-orange-50/50",
            dragging && "border-orange-500 bg-orange-50",
            disabled && "pointer-events-none opacity-50"
          )}
        >
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-white text-orange-600 shadow-sm ring-1 ring-slate-200">
            <UploadCloud className="size-5" />
          </span>
          <span className="text-sm font-semibold text-slate-800">
            <span className="text-orange-600 underline underline-offset-2">Clique para selecionar</span> ou arraste o arquivo aqui
          </span>
          <span className="text-xs text-slate-500">PDF, JPG ou PNG</span>
        </label>
      )}
    </div>
  );
}
