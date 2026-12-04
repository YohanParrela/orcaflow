const BASE = "http://orcaflow.invalid";

/**
 * Destino interno seguro para redirecionar depois de login, cadastro ou link de e-mail.
 * Resolve o valor como o navegador faria (que ignora TAB/quebra de linha e trata `\` como `/`)
 * e só aceita caminhos que continuam no próprio site. Qualquer outra coisa vira o `fallback`.
 */
export function safeNext(value: unknown, fallback = "/app"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  // caracteres de controle e barra invertida não aparecem em caminhos legítimos do app
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;
  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
