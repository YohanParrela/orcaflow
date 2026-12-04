import "server-only";
import { cache } from "react";
import { createAnonClient } from "@/lib/supabase/anon";
import { logoUrl } from "@/modules/orgs/logo";
import type { Address } from "@/modules/orgs/schemas";
import type { QuoteDocumentData } from "@/modules/quotes/document-data";
import type { QuoteStatus } from "@/modules/quotes/status";

export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

type RpcPayload =
  | null
  | { state: "in_revision"; organization: { name: string } }
  | {
      state: "ok";
      organization: QuoteDocumentData["org"] & { logo_path: string | null; brand_color: string | null; custom_branding: boolean };
      quote: QuoteDocumentData["quote"] & {
        id: string;
        status: QuoteStatus;
        approved_at: string | null;
        responded_at: string | null;
        client: { name: string | null; company: string | null };
      };
      items: QuoteDocumentData["items"];
      last_response: { action: "approved" | "rejected" | "changes_requested"; respondent_name: string; message: string | null; created_at: string; version: number } | null;
    };

export type PublicQuote =
  | { state: "in_revision"; orgName: string }
  | {
      state: "ok";
      doc: QuoteDocumentData;
      status: QuoteStatus;
      lastResponse: Extract<RpcPayload, { state: "ok" }>["last_response"];
      brandColor: string | null;
      orgName: string;
      orgWhatsapp: string | null;
      code: string;
      /** Versão exibida: a resposta do cliente vale só para ela. */
      version: number;
    };

/** Busca o orçamento pelo token (RPC pública: valida hash, revogação e limite de acesso). */
export const getPublicQuote = cache(async (token: string): Promise<PublicQuote | null> => {
  if (!TOKEN_RE.test(token)) return null;
  const { data, error } = await createAnonClient().rpc("get_public_quote", { p_token: token });
  if (error || !data) return null;
  const p = data as unknown as RpcPayload;
  if (!p) return null;
  if (p.state === "in_revision") return { state: "in_revision", orgName: p.organization.name };

  const org = p.organization;
  const doc: QuoteDocumentData = {
    org: {
      name: org.name,
      trade_name: org.trade_name,
      document: org.document,
      email: org.email,
      phone: org.phone,
      whatsapp: org.whatsapp,
      website: org.website,
      address: org.address as Address,
      logoUrl: logoUrl(org.logo_path),
      brandColor: org.brand_color,
    },
    quote: p.quote,
    client: { name: p.quote.client.name, company: p.quote.client.company },
    items: p.items,
    showPoweredBy: !org.custom_branding,
  };
  return {
    state: "ok",
    doc,
    status: p.quote.status,
    lastResponse: p.last_response,
    brandColor: org.brand_color,
    orgName: org.trade_name || org.name,
    orgWhatsapp: org.whatsapp,
    code: p.quote.code,
    version: p.quote.version,
  };
});
