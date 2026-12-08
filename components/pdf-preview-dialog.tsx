"use client";

import { useState } from "react";
import { FileText, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function PdfPreviewDialog({
  title,
  previewSrc,
  children,
}: {
  title: string;
  previewSrc: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative block w-full cursor-zoom-in text-left"
        aria-label={`Abrir pré-visualização de ${title}`}
      >
        {children}
        <span className="pointer-events-none absolute inset-0 rounded-2xl ring-0 ring-transparent transition hover:ring-2 hover:ring-orange-200" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="lg" className="max-h-[90vh] overflow-hidden p-0">
          <DialogHeader className="flex items-center justify-between border-b px-4 py-3">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="size-4 text-orange-600" />
              {title}
            </DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" className="size-8 rounded-full">
                <X className="size-4" />
              </Button>
            </DialogClose>
          </DialogHeader>

          <div className="bg-slate-50 p-4">
            <iframe title={`Prévia de ${title}`} src={previewSrc} className="h-[80vh] w-full rounded-2xl border-0 bg-white" />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
