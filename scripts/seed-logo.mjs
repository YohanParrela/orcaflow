// Envia um logotipo de exemplo para a empresa de demonstração (Supabase local).
import { loadEnvFile, argv } from "node:process";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
loadEnvFile(".env.local");
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) {
  console.error("seed-logo só roda contra o Supabase local.");
  process.exit(1);
}
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: users } = await admin.auth.admin.listUsers();
const user = users.users.find((u) => u.email === process.env.E2E_EMAIL);
const { data: m } = await admin.from("memberships").select("organization_id").eq("user_id", user.id).single();
const path = `${m.organization_id}/logo-demo.png`;
await admin.storage.from("logos").upload(path, readFileSync(argv[2]), { contentType: "image/png", upsert: true });
await admin.from("organizations").update({ logo_path: path, plan_id: "pro" }).eq("id", m.organization_id);
console.log("logo:", path);
