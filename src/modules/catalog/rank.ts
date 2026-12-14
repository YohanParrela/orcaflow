// Palavras comuns que casam com quase todo item e só atrapalham a busca.
const STOPWORDS = new Set([
  "para", "com", "sem", "que", "uma", "uns", "umas", "dos", "das", "nos", "nas", "por", "pelo", "pela", "mais", "menos",
  "este", "esta", "esse", "essa", "isso", "tem", "ser", "fazer", "quero", "preciso", "cliente", "orçamento", "valor", "reais",
]);

/** Termos úteis do texto: minúsculos, com 3+ letras, sem palavras comuns. */
export function searchTerms(text: string, max = 12): string[] {
  const words = text.toLowerCase().split(/\s+/).filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return [...new Set(words)].slice(0, max);
}

/** Ordena pelos itens que mais casam com os termos (nome vale o dobro da descrição). */
export function rankCatalog<T extends { name: string; description: string | null }>(rows: T[], terms: string[], limit: number): T[] {
  const score = (r: T) => {
    const name = r.name.toLowerCase();
    const desc = (r.description ?? "").toLowerCase();
    return terms.reduce((s, t) => s + (name.includes(t) ? 2 : desc.includes(t) ? 1 : 0), 0);
  };
  return rows
    .map((r) => ({ r, s: score(r) }))
    .sort((a, b) => b.s - a.s || a.r.name.localeCompare(b.r.name, "pt-BR"))
    .slice(0, limit)
    .map((x) => x.r);
}
