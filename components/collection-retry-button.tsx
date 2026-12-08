"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CollectionRetryButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <Button className="mt-5" variant="outline" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
    {pending ? <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : <RefreshCw aria-hidden="true" className="size-4" />}
    {pending ? "Tentando novamente…" : "Tentar novamente"}
  </Button>;
}
