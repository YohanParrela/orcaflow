import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { Database } from "@/lib/supabase/types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const admin = createClient<Database>(url, serviceKey, { auth: { persistSession: false } });

export function anon() {
  return createClient<Database>(url, anonKey, { auth: { persistSession: false } });
}

export async function createUserWithOrg(orgName: string) {
  const email = `teste-${randomUUID()}@exemplo.com`;
  const password = `Senha-${randomUUID()}`;
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client: SupabaseClient<Database> = anon();
  const { error: signErr } = await client.auth.signInWithPassword({ email, password });
  if (signErr) throw signErr;
  const { data: orgId, error: orgErr } = await client.rpc("create_organization", { p_name: orgName });
  if (orgErr) throw orgErr;
  return { client, orgId: orgId as string, email };
}

export const baseQuote = {
  title: "Portão de correr",
  subtotal_cents: 200000,
  discount_cents: 0,
  surcharge_cents: 0,
  total_cents: 200000,
};

export const baseItems = [
  { description: "Material", quantity_milli: 1000, unit_price_cents: 120000, total_cents: 120000, kind: "product" },
  { description: "Mão de obra", quantity_milli: 1000, unit_price_cents: 80000, total_cents: 80000, kind: "service" },
];

import { createHash, randomBytes } from "node:crypto";

/** Simula o servidor da aplicação: gera token, envia hash ao banco. */
export async function createLink(client: SupabaseClient<Database>, quoteId: string) {
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const { error } = await client.rpc("create_public_link", { p_quote_id: quoteId, p_token_hash: hash, p_token_ciphertext: "x" });
  if (error) throw error;
  return token;
}
