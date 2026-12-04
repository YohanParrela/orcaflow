import type { Database } from "@/lib/supabase/types";

export type QuoteStatus = Database["public"]["Enums"]["quote_status"];

export const STATUS_ORDER: QuoteStatus[] = [
  "draft",
  "sent",
  "viewed",
  "awaiting_response",
  "changes_requested",
  "approved",
  "rejected",
  "expired",
];

export const STATUS_LABEL: Record<QuoteStatus, string> = {
  draft: "Rascunho",
  sent: "Enviado",
  viewed: "Visualizado",
  awaiting_response: "Aguardando resposta",
  approved: "Aprovado",
  rejected: "Recusado",
  changes_requested: "Alteração solicitada",
  expired: "Expirado",
};

/** Orçamentos "em negociação": enviados e ainda sem decisão final. */
export const OPEN_STATUSES: QuoteStatus[] = ["sent", "viewed", "awaiting_response", "changes_requested"];

/**
 * Mudanças manuais permitidas (ex.: arrastar no Kanban).
 * Aprovação/recusa manuais cobrem respostas recebidas por telefone ou pessoalmente.
 */
const MANUAL_TRANSITIONS: Record<QuoteStatus, QuoteStatus[]> = {
  draft: [],
  sent: ["awaiting_response", "approved", "rejected", "changes_requested"],
  viewed: ["awaiting_response", "approved", "rejected", "changes_requested"],
  awaiting_response: ["sent", "approved", "rejected", "changes_requested"],
  changes_requested: ["awaiting_response", "approved", "rejected"],
  approved: [],
  rejected: ["awaiting_response"],
  expired: [],
};

export function canTransition(from: QuoteStatus, to: QuoteStatus): boolean {
  return MANUAL_TRANSITIONS[from].includes(to);
}

export function isQuoteStatus(v: unknown): v is QuoteStatus {
  return typeof v === "string" && (STATUS_ORDER as string[]).includes(v);
}
