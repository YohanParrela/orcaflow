import "server-only";
import { serverEnv } from "@/lib/env.server";

export type ChatResult = { content: string; model: string; promptTokens?: number; completionTokens?: number };

/** Interface de provedor: hoje DeepSeek; trocar por outro modelo não muda o resto do sistema. */
export interface LlmProvider {
  readonly name: string;
  isConfigured(): boolean;
  completeJson(system: string, user: string, opts?: { signal?: AbortSignal }): Promise<ChatResult>;
}

/** Transcrição de áudio (etapa futura): o rascunho por IA aceitará o texto transcrito. */
export interface Transcriber {
  transcribe(audio: Blob, opts?: { language?: "pt-BR" }): Promise<string>;
}

export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export const deepseek: LlmProvider = {
  name: "deepseek",
  isConfigured: () => Boolean(serverEnv.DEEPSEEK_API_KEY),
  async completeJson(system, user, opts) {
    const res = await fetch(`${serverEnv.DEEPSEEK_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${serverEnv.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({
        model: serverEnv.DEEPSEEK_MODEL,
        temperature: 0.1,
        max_tokens: 2000,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: opts?.signal ?? AbortSignal.timeout(45_000),
    });
    if (!res.ok) throw new AiProviderError(`Provedor de IA respondeu ${res.status}`, res.status);
    const json = (await res.json()) as {
      model?: string;
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new AiProviderError("Resposta vazia do modelo");
    return { content, model: json.model ?? serverEnv.DEEPSEEK_MODEL, promptTokens: json.usage?.prompt_tokens, completionTokens: json.usage?.completion_tokens };
  },
};

/**
 * Provedor simulado para desenvolvimento e testes E2E (AI_PROVIDER=mock).
 * Nunca é usado em produção. Monta itens a partir de trechos "descrição + valor".
 */
export const mockProvider: LlmProvider = {
  name: "mock",
  isConfigured: () => process.env.NODE_ENV !== "production",
  async completeJson(_system, user) {
    const text = user.split('"""')[1]?.trim() ?? "";
    const parts = text.split(/[,.;](?!\d)/).map((p) => p.trim()).filter(Boolean);
    const items: object[] = [];
    let execution_time: string | null = null;
    for (const part of parts) {
      const prazo = part.match(/prazo(?: de)? (\d+ dias(?: úteis)?)/i);
      if (prazo) execution_time = prazo[1]!;
      const money = part.match(/(?:R\$\s*)?(\d[\d.]*(?:,\d{1,2})?)\s*(?:reais)?$/i);
      if (money && !prazo) {
        const description = part.replace(money[0], "").trim() || "Item";
        items.push({ description: description[0]!.toUpperCase() + description.slice(1), kind: /mão de obra|instala|serviço/i.test(description) ? "service" : "product", quantity: 1, unit: "un", unit_price: money[1], catalog_item_id: null });
      }
    }
    if (!items.length) items.push({ description: parts[0] ?? "Serviço", kind: "service", quantity: 1, unit: "un", unit_price: null, catalog_item_id: null });
    return {
      model: "mock",
      content: JSON.stringify({ title: parts[0]?.slice(0, 80) ?? "Orçamento", description: null, client_name: null, items, execution_time, payment_terms: null, warranty: null, notes: null, validity_days: null, discount: null }),
    };
  },
};

export function getProvider(): LlmProvider {
  if (process.env.AI_PROVIDER === "mock" && process.env.NODE_ENV !== "production") return mockProvider;
  return deepseek;
}
