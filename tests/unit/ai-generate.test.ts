import { describe, expect, it } from "vitest";
import { requestDraft } from "@/modules/ai/generate";
import type { LlmProvider } from "@/modules/ai/provider";

function fake(responses: string[]): LlmProvider & { calls: number } {
  return {
    name: "fake",
    calls: 0,
    isConfigured: () => true,
    async completeJson() {
      return { content: responses[this.calls++]!, model: "fake" };
    },
  };
}

const valid = JSON.stringify({ title: "Portão", items: [{ description: "Material", quantity: 1, unit_price: "1200" }] });

describe("requestDraft", () => {
  it("valida a saída do modelo", async () => {
    const p = fake([valid]);
    const { draft } = await requestDraft(p, "portão", []);
    expect(draft.items[0]!.description).toBe("Material");
    expect(p.calls).toBe(1);
  });

  it("tenta novamente quando o JSON vem inválido", async () => {
    const p = fake(["não é json", valid]);
    await requestDraft(p, "portão", []);
    expect(p.calls).toBe(2);
  });

  it("aceita JSON dentro de bloco de código", async () => {
    const p = fake(["```json\n" + valid + "\n```"]);
    await expect(requestDraft(p, "x", [])).resolves.toBeTruthy();
  });

  it("falha após duas respostas inválidas", async () => {
    const p = fake(['{"items": "x"}', "{}"]);
    await expect(requestDraft(p, "x", [])).rejects.toThrow("INVALID_AI_OUTPUT");
  });
});
