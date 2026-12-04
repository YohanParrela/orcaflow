import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import type { QuoteDocumentData } from "@/modules/quotes/document-data";
import { QuotePdf } from "./quote-pdf";

/** Baixa o logotipo (PNG/JPG) com timeout; SVG/WebP não são suportados pelo PDF e são ignorados. */
async function loadLogo(url: string | null): Promise<Buffer | null> {
  if (!url || /\.(svg|webp)$/i.test(url)) return null;
  try {
    // sem seguir redirecionamentos: o servidor só busca o próprio arquivo do logo
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: "error" });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!/image\/(png|jpe?g)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length <= 2 * 1024 * 1024 ? buf : null;
  } catch {
    return null;
  }
}

export async function renderQuotePdf(data: QuoteDocumentData): Promise<Buffer> {
  const logo = await loadLogo(data.org.logoUrl);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return renderToBuffer(createElement(QuotePdf, { data, logo }) as any);
}

export function pdfResponse(buffer: Buffer, code: string, disposition: "attachment" | "inline" = "attachment") {
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="orcamento-${code}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
