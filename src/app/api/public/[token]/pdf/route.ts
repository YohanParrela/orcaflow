import { NextResponse } from "next/server";
import { getPublicQuote } from "@/modules/public-links/queries";
import { pdfResponse, renderQuotePdf } from "@/modules/pdf/render";

export async function GET(_req: Request, ctx: RouteContext<"/api/public/[token]/pdf">) {
  const { token } = await ctx.params;
  const data = await getPublicQuote(token);
  if (!data || data.state !== "ok") return NextResponse.json({ error: "Orçamento não encontrado" }, { status: 404 });
  const pdf = await renderQuotePdf(data.doc);
  return pdfResponse(pdf, data.code);
}
