/** Resultado padrão das server actions (serializável para o cliente). */
export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

const DB_MESSAGES: Record<string, string> = {
  PLAN_LIMIT_QUOTES: "Você atingiu o limite de orçamentos do seu plano neste mês. Faça upgrade para continuar.",
  ALREADY_HAS_ORGANIZATION: "Sua conta já está vinculada a uma empresa.",
  FORBIDDEN: "Você não tem permissão para esta ação.",
  NOT_FOUND: "Registro não encontrado.",
  SUBTOTAL_MISMATCH: "Os valores do orçamento não conferem. Recarregue a página e tente novamente.",
  QUOTE_EXPIRED: "A validade deste orçamento já passou. Edite a data de validade antes de compartilhar.",
  QUOTE_WITHOUT_ITEMS: "Adicione pelo menos um item antes de compartilhar o orçamento.",
  RATE_LIMITED: "Muitas tentativas em pouco tempo. Aguarde alguns minutos.",
  INVALID_STATUS: "Este orçamento não pode mais receber respostas.",
  NAME_REQUIRED: "Informe seu nome para registrar a resposta.",
  MESSAGE_REQUIRED: "Descreva as alterações que você precisa.",
  QUOTE_CHANGED: "A empresa atualizou este orçamento. Recarregue a página para ver a versão nova antes de responder.",
  CHANGES_ALREADY_REQUESTED: "Você já pediu alterações nesta versão. Aguarde a empresa enviar a versão nova.",
  CLIENT_LOCKED: "Este orçamento já foi enviado para outro cliente. Para mandar a outra pessoa, duplique o orçamento.",
  CLIENT_NOT_FOUND: "Cliente não encontrado.",
  INVALID_TRANSITION: "Essa mudança de status não é permitida.",
};

/** Converte erros do Postgres/Supabase em mensagens amigáveis, sem vazar detalhes. */
export function friendlyDbError(error: { message?: string; code?: string } | null | undefined): string {
  const msg = error?.message ?? "";
  for (const [key, text] of Object.entries(DB_MESSAGES)) {
    if (msg.includes(key)) return text;
  }
  if (error?.code === "23505") return "Já existe um registro com esses dados.";
  if (error?.code === "42501") return DB_MESSAGES.FORBIDDEN!;
  if (error?.code === "23514") return "Algum campo está fora do formato permitido.";
  return "Não foi possível concluir a operação. Tente novamente.";
}

export function fail(error: string, fieldErrors?: Record<string, string[] | undefined>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}
