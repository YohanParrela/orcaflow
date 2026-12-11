/** Configuração comum do Sentry (avisos de erro). Sem NEXT_PUBLIC_SENTRY_DSN, o Sentry fica desligado. */
export const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;

/** Caminho no próprio site pelo qual o navegador envia os erros (a CSP só permite o próprio domínio). */
export const SENTRY_TUNNEL_PATH = "/monitoring";

export const sentryBaseOptions = {
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV || "development",
  // Só erros: sem rastreamento de desempenho nem gravação de sessão.
  tracesSampleRate: 0,
  // Não envia IP, cookies nem cabeçalhos de quem usa o app.
  sendDefaultPii: false,
};
