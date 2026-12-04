import "server-only";
import { z } from "zod";
import type { LlmProvider } from "./provider";
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt";
import { aiDraftSchema, type AiDraft, type CatalogHint } from "./schema";

function parseJson(content: string): unknown {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  return JSON.parse(trimmed);
}

/** Chama o modelo e valida a saída; se vier fora do formato, tenta mais uma vez informando o erro. */
export async function requestDraft(provider: LlmProvider, text: string, catalog: CatalogHint[]) {
  const user = buildUserPrompt(text, catalog);
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt = attempt === 0 ? user : `${user}\n\nSua resposta anterior era inválida (${lastError}). Responda novamente apenas com o JSON no formato pedido.`;
    const result = await provider.completeJson(SYSTEM_PROMPT, prompt);
    try {
      const parsed = aiDraftSchema.safeParse(parseJson(result.content));
      if (parsed.success) return { draft: parsed.data as AiDraft, result };
      lastError = z.prettifyError(parsed.error).slice(0, 300);
    } catch {
      lastError = "JSON malformado";
    }
  }
  throw new Error(`INVALID_AI_OUTPUT: ${lastError}`);
}
