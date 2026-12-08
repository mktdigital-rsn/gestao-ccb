import { proxyCreditAnalysis } from "@/lib/credit-analysis-proxy";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  return proxyCreditAnalysis("carta-credito", (await params).id, "GET");
}

export async function POST(_request: Request, { params }: Context) {
  return proxyCreditAnalysis("carta-credito", (await params).id, "POST");
}
