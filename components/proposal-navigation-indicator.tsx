"use client";

import { useLinkStatus } from "next/link";
import { Eye, LoaderCircle } from "lucide-react";

export function ProposalNavigationIndicator() {
  const { pending } = useLinkStatus();
  return pending
    ? <><LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /><span className="sr-only" role="status">Abrindo solicitação…</span></>
    : <Eye aria-hidden="true" className="size-4" />;
}
