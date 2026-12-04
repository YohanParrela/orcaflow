import { NextResponse } from "next/server";
import { getMembership } from "@/modules/auth/session";
import { getQuote } from "@/modules/quotes/queries";
import { documentFromQuote } from "@/modules/quotes/document-loader";
import { pdfResponse, renderQuotePdf } from "@/modules/pdf/render";

export async function GET(req: Request, ctx: RouteContext<"/api/quotes/[id]/pdf">) {
  const { id } = await ctx.params;
  const member = await getMembership();
  if (!member) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
  const data = await getQuote(member.org.id, id);
  if (!data) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
  const pdf = await renderQuotePdf(documentFromQuote(member, data.quote, data.items));
  const inline = new URL(req.url).searchParams.get("visualizar") === "1";
  return pdfResponse(pdf, data.quote.code, inline ? "inline" : "attachment");
}
