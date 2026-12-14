import { describe, expect, it } from "vitest";
import { rankCatalog, searchTerms } from "@/modules/catalog/rank";

describe("searchTerms", () => {
  it("descarta palavras comuns, curtas e repetidas", () => {
    expect(searchTerms("Quero um portão para garagem com portão de alumínio")).toEqual(["portão", "garagem", "alumínio"]);
  });
});

describe("rankCatalog", () => {
  it("põe primeiro o item que casa com mais termos, mesmo fora da ordem alfabética", () => {
    const rows = [
      { name: "Alça de alumínio", description: null },
      { name: "Portão de alumínio", description: "Para garagem" },
      { name: "Box de vidro", description: null },
    ];
    const r = rankCatalog(rows, ["portão", "garagem", "alumínio"], 2);
    expect(r.map((x) => x.name)).toEqual(["Portão de alumínio", "Alça de alumínio"]);
  });
});
