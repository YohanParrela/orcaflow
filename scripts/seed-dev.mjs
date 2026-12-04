/**
 * Cria dados de demonstração no Supabase LOCAL: usuário, empresa, clientes e catálogo.
 * Uso: npm run seed:dev   (lê E2E_EMAIL / E2E_PASSWORD de .env.local)
 * Recusa rodar contra um projeto que não seja local.
 */
import { loadEnvFile } from "node:process";
import { createClient } from "@supabase/supabase-js";

loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url ?? "")) {
  console.error("seed-dev só roda contra o Supabase local.");
  process.exit(1);
}
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
if (!email || !password) {
  console.error("Defina E2E_EMAIL e E2E_PASSWORD em .env.local.");
  process.exit(1);
}

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data: list } = await admin.auth.admin.listUsers();
let user = list.users.find((u) => u.email === email);
if (!user) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Carlos Pereira" },
  });
  if (error) throw error;
  user = data.user;
}

const userClient = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
await userClient.auth.signInWithPassword({ email, password });

const { data: member } = await admin.from("memberships").select("organization_id").eq("user_id", user.id).maybeSingle();
let orgId = member?.organization_id;
if (!orgId) {
  const { data, error } = await userClient.rpc("create_organization", { p_name: "Ferro Forte Serralheria Ltda" });
  if (error) throw error;
  orgId = data;
}

await admin
  .from("organizations")
  .update({
    trade_name: "Serralheria Ferro Forte",
    document: "11222333000181",
    whatsapp: "11987654321",
    email: "contato@ferroforte.test",
    address: { street: "Rua das Oficinas", number: "120", district: "Centro", city: "Campinas", state: "SP" },
    defaults: {
      validity_days: 15,
      execution_time: "15 dias úteis após a aprovação",
      payment_terms: "50% de entrada e 50% na entrega. Pix ou cartão em até 6x.",
      warranty: "12 meses para defeitos de fabricação e instalação.",
    },
    onboarded_at: new Date().toISOString(),
  })
  .eq("id", orgId);

const { count } = await admin.from("clients").select("*", { count: "exact", head: true }).eq("organization_id", orgId);
if (!count) {
  const ins = await admin.from("clients").insert([
    { organization_id: orgId, name: "Maria Souza", phone: "19998765432", email: "maria@exemplo.test", address: { city: "Campinas", state: "SP" } },
    { organization_id: orgId, name: "João Lima", company: "Lima Construções", phone: "19991112222", document: "52998224725", address: {} },
    { organization_id: orgId, name: "Condomínio Jardim das Flores", company: "Administração", email: "sindico@jardim.test", address: {} },
  ]);
  if (ins.error) throw ins.error;
  const { data: cat } = await admin.from("catalog_categories").insert({ organization_id: orgId, name: "Portões" }).select("id").single();
  const cat2 = await admin.from("catalog_items").insert([
    { organization_id: orgId, category_id: cat.id, kind: "service", name: "Instalação de motor para portão deslizante", unit: "serviço", unit_price_cents: 35000 },
    { organization_id: orgId, category_id: cat.id, kind: "product", name: "Motor deslizante 1/4 HP", description: "Com 2 controles remotos", unit: "un", unit_price_cents: 115000 },
    { organization_id: orgId, kind: "service", name: "Pintura eletrostática", unit: "m²", unit_price_cents: 6500 },
    { organization_id: orgId, kind: "product", name: "Grade de proteção para janela", unit: "m²", unit_price_cents: null },
  ].map((i) => ({ description: null, category_id: null, ...i })));
  if (cat2.error) throw cat2.error;
}
console.log(`Pronto: ${email} → empresa ${orgId}`);
