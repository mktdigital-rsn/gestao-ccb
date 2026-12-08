import { LoaderCircle } from "lucide-react";

export function ProposalSectionSkeleton({ label }: { label: string }) {
  return (
    <section role="status" aria-live="polite" aria-busy="true" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <LoaderCircle aria-hidden="true" className="size-4 text-[var(--brand-accent)] motion-safe:animate-spin" />
        {label}
      </p>
      <div aria-hidden="true" className="mt-5 grid gap-4 sm:grid-cols-3 motion-safe:animate-pulse">
        {[0, 1, 2].map((item) => <div key={item} className="space-y-3 rounded-lg bg-slate-50 p-4"><div className="h-3 w-1/2 rounded bg-slate-200" /><div className="h-5 w-3/4 rounded bg-slate-200" /></div>)}
      </div>
    </section>
  );
}
