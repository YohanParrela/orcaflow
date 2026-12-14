"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/errors";
import { sanitizeSearch } from "@/lib/search";
import type { Json } from "@/lib/supabase/types";
import { requireOrg } from "@/modules/auth/session";
import { searchCatalog } from "@/modules/catalog/queries";
import { requestDraft } from "./generate";
import { postprocessDraft } from "./postprocess";
import { AiProviderError, getProvider } from "./provider";
import type { DraftResult } from "./schema";

const inputSchema = z.string().trim().min(10, "Descreva o serviço com um pouco mais de detalhe.").max(2000, "Use no máximo 2000 caracteres.");

export type DraftResponse = DraftResult & { client: { id: string; name: string; company: string | null } | null; usage: { used: number; limit: number | null } };

export async function generateQuoteDraft(text: string): Promise<ActionResult<DraftResponse>> {
  const ctx = await requireOrg();
  const parsed = inputSchema.safeParse(text);
  if (!parsed.success) return fail(parsed.error.issues[0]!.message);
  const input = parsed.data;

  if (ctx.plan.limits.ai_requests_per_month === 0) return fail("A geração com IA está disponível a partir do plano Pro.");
  const provider = getProvider();
  if (!provider.isConfigured()) return fail("A inteligência artificial ainda não foi configurada neste ambiente.");

  const supabase = await createClient();
  const { data: allowedRate } = await supabase.rpc("check_rate_limit", { p_bucket: "ai-draft", p_limit: 6, p_window_seconds: 60 });
  if (!allowedRate) return fail("Muitas gerações em sequência. Aguarde um minuto.");

  const { data: quota } = await supabase.rpc("consume_ai_request", { p_org: ctx.org.id });
  const q = quota as { allowed: boolean; used: number; limit: number | null } | null;
  if (!q?.allowed) return fail(`Você usou todas as ${q?.limit ?? 0} gerações com IA do mês. O limite renova no próximo mês.`);

  const catalog = await searchCatalog(ctx.org.id, input, 20);
  const started = Date.now();
  try {
    const { draft, result } = await requestDraft(provider, input, catalog);
    const final = postprocessDraft(draft, input, catalog);

    let client: DraftResponse["client"] = null;
    if (final.clientName) {
      const name = sanitizeSearch(final.clientName);
      if (name) {
        const { data } = await supabase.from("clients").select("id, name, company").eq("organization_id", ctx.org.id).ilike("name", `%${name}%`).limit(2);
        if (data?.length === 1) client = data[0]!;
      }
    }

    await supabase.from("ai_generations").insert({
      organization_id: ctx.org.id,
      user_id: ctx.user.id,
      input,
      output: final as unknown as Json,
      model: result.model,
      prompt_tokens: result.promptTokens ?? null,
      completion_tokens: result.completionTokens ?? null,
      latency_ms: Date.now() - started,
    });

    return { ok: true, data: { ...final, client, usage: { used: q.used, limit: q.limit } } };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await supabase.from("ai_generations").insert({
      organization_id: ctx.org.id,
      user_id: ctx.user.id,
      input,
      status: "error",
      error: message.slice(0, 500),
      latency_ms: Date.now() - started,
    });
    // a falha foi nossa ou do provedor: a geração não conta na cota do cliente
    await createAdminClient().rpc("refund_ai_request", { p_org: ctx.org.id });
    if (e instanceof AiProviderError && e.status === 401) return fail("A chave da IA é inválida. Verifique a configuração do servidor.");
    if (e instanceof AiProviderError && e.status === 402) return fail("O saldo da conta de IA acabou. Verifique o painel do provedor de IA.");
    if (e instanceof Error && e.name === "TimeoutError") return fail("A IA demorou demais para responder. Tente novamente.");
    return fail("Não foi possível gerar o rascunho agora. Tente novamente ou monte o orçamento manualmente.");
  }
}
