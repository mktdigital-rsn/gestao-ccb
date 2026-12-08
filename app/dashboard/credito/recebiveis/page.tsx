import { AdminShell } from "@/components/admin-shell";
import { CcbApiFailure } from "@/components/ccb-api-failure";
import { CcbReceivablesWorkspace } from "@/components/ccb-receivables-workspace";
import { getCcbReceivables } from "@/lib/ccb-api";
import { getBrand } from "@/lib/brand";

export default async function CreditReceivablesPage() {
  const brand = await getBrand();
  const result = await getCcbReceivables().then(items => ({ items, error: null }), (error: unknown) => ({ items: [], error }));
  return <AdminShell>
    {result.error ? <CcbApiFailure error={result.error} /> : null}
    <CcbReceivablesWorkspace receivables={result.items} brand={{ shortName: brand.shortName, logoOfficial: brand.logoOfficial }} financialDataAvailable={false} />
  </AdminShell>;
}
