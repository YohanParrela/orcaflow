// Roda um comando apontando para o Supabase LOCAL, qualquer que seja o conteúdo do .env.local
// (que pode estar ligado ao projeto na nuvem). Variáveis do ambiente têm prioridade sobre o .env.local.
// Uso: node scripts/with-local-db.mjs <comando> [args...]
import { execSync, spawn } from "node:child_process";

let raw;
try {
  raw = execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
} catch {
  console.error("Supabase local não está rodando. Rode `npm run db:start` primeiro.");
  process.exit(1);
}
const vars = Object.fromEntries(
  raw
    .split(/\r?\n/)
    .map((l) => l.match(/^([A-Z_]+)=(.*)$/))
    .filter(Boolean)
    .map(([, k, v]) => [k, v.replace(/^"|"$/g, "")]),
);
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(vars.API_URL ?? "")) {
  console.error("Não encontrei a URL do Supabase local em `supabase status`.");
  process.exit(1);
}

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: vars.API_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: vars.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: vars.SERVICE_ROLE_KEY,
  // cobrança nunca é testada contra o Asaas a partir daqui
  ASAAS_API_KEY: "",
  // troca de plano sem cobrança (o E2E de equipe precisa); sem Asaas, é só local
  PLAN_SELF_SERVICE: "true",
};
const [cmd, ...args] = process.argv.slice(2);
if (!cmd) {
  console.error("Informe o comando a executar.");
  process.exit(1);
}
const child = spawn(cmd, args, { env, stdio: "inherit", shell: process.platform === "win32" });
child.on("exit", (code) => process.exit(code ?? 1));
