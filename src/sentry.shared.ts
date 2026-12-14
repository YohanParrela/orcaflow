/** Configuração comum do Sentry (avisos de erro). Sem NEXT_PUBLIC_SENTRY_DSN, o Sentry fica desligado. */
export const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;

/** Caminho no próprio site pelo qual o navegador envia os erros (a CSP só permite o próprio domínio). */
export const SENTRY_TUNNEL_PATH = "/monitoring";

/**
 * Tira dos textos os tokens secretos: o endereço de /o/<token> e /convite/<token> é a própria
 * senha do link, e ?code= / ?token_hash= vêm do login por e-mail.
 */
export function scrubSecrets(text: string): string {
  return text
    .replace(/\/(o|convite|api\/public)\/[A-Za-z0-9_-]{20,}/g, "/$1/[token]")
    .replace(/([?&](?:code|token_hash|token)=)[^&#\s"']+/g, "$1[removido]");
}

function scrub<T>(value: T): T {
  if (value == null) return value;
  try {
    return JSON.parse(scrubSecrets(JSON.stringify(value))) as T;
  } catch {
    return value; // objeto com ciclo: raro; melhor enviar do que perder o erro
  }
}

export const sentryBaseOptions = {
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV || "development",
  // Só erros: sem rastreamento de desempenho nem gravação de sessão.
  tracesSampleRate: 0,
  // Não envia IP, cookies nem cabeçalhos de quem usa o app.
  sendDefaultPii: false,
  beforeSend: <T>(event: T) => scrub(event),
  beforeBreadcrumb: <T>(breadcrumb: T) => scrub(breadcrumb),
};
