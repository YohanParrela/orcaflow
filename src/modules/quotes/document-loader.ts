import "server-only";
import type { OrgContext } from "@/modules/auth/session";
import { logoUrl } from "@/modules/orgs/logo";
import type { Address } from "@/modules/orgs/schemas";
import type { QuoteDocumentData } from "./document-data";
import type { QuoteItemRow, QuoteRow } from "./queries";

export function documentFromQuote(ctx: OrgContext, quote: QuoteRow, items: QuoteItemRow[]): QuoteDocumentData {
  const branding = ctx.plan.limits.custom_branding;
  return {
    org: {
      name: ctx.org.name,
      trade_name: ctx.org.trade_name,
      document: ctx.org.document,
      email: ctx.org.email,
      phone: ctx.org.phone,
      whatsapp: ctx.org.whatsapp,
      website: ctx.org.website,
      address: ctx.org.address as Address,
      logoUrl: logoUrl(ctx.org.logo_path),
      brandColor: branding ? ctx.org.brand_color : null,
    },
    quote,
    client: quote.client_snapshot as QuoteDocumentData["client"],
    items,
    showPoweredBy: !branding,
  };
}
