import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/types";
import { admin, anon, createUserWithOrg } from "./helpers";

type Ctx = Awaited<ReturnType<typeof createUserWithOrg>>;
let owner: Ctx;
let other: Ctx;

const newToken = () => {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: createHash("sha256").update(token).digest("hex") };
};

/** Usuário sem empresa (como alguém que acabou de criar conta pelo link do convite). */
async function signUp(email = `conv-${randomUUID().slice(0, 8)}@exemplo.com`) {
  const password = `Senha-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client: SupabaseClient<Database> = anon();
  await client.auth.signInWithPassword({ email, password });
  return { client, email, id: data.user.id };
}

async function invite(by: Ctx | { client: SupabaseClient<Database> }, email: string, role: "admin" | "member" = "member") {
  const t = newToken();
  const r = await by.client.rpc("create_invitation", { p_email: email, p_role: role, p_token_hash: t.hash });
  return { ...t, error: r.error, id: r.data as string | null };
}

beforeAll(async () => {
  owner = await createUserWithOrg("Serralheria Equipe");
  other = await createUserWithOrg("Empresa Vizinha");
  await admin.from("organizations").update({ plan_id: "business" }).eq("id", owner.orgId);
});

describe("convites", () => {
  it("no plano Gratuito não há vaga para convidar", async () => {
    const r = await invite(other, "alguem@exemplo.com");
    expect(r.error?.message).toContain("PLAN_LIMIT_USERS");
  });

  it("dono convida; o convidado vê a empresa na página pública e entra", async () => {
    const guest = await signUp();
    const inv = await invite(owner, guest.email.toUpperCase());
    expect(inv.error).toBeNull();

    const pub = await anon().rpc("get_invitation", { p_token_hash: inv.hash });
    expect(pub.data).toMatchObject({ email: guest.email, role: "member", org_name: "Serralheria Equipe", state: "valid" });

    const acc = await guest.client.rpc("accept_invitation", { p_token_hash: inv.hash });
    expect(acc.error).toBeNull();
    expect(acc.data).toBe(owner.orgId);
    const { data: m } = await guest.client.from("memberships").select("role, organization_id").eq("user_id", guest.id).single();
    expect(m).toMatchObject({ role: "member", organization_id: owner.orgId });
    expect((await anon().rpc("get_invitation", { p_token_hash: inv.hash })).data).toMatchObject({ state: "accepted" });
  });

  it("convite só serve para o e-mail convidado", async () => {
    const inv = await invite(owner, `certo-${randomUUID().slice(0, 6)}@exemplo.com`);
    const intruder = await signUp();
    const r = await intruder.client.rpc("accept_invitation", { p_token_hash: inv.hash });
    expect(r.error?.message).toContain("INVITE_EMAIL_MISMATCH");
  });

  it("convite expirado ou revogado não entra", async () => {
    const guest = await signUp();
    const inv = await invite(owner, guest.email);
    await admin.from("invitations").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", inv.id!);
    expect((await guest.client.rpc("accept_invitation", { p_token_hash: inv.hash })).error?.message).toContain("INVITE_EXPIRED");

    const again = await invite(owner, guest.email);
    expect((await owner.client.rpc("revoke_invitation", { p_id: again.id! })).error).toBeNull();
    expect((await guest.client.rpc("accept_invitation", { p_token_hash: again.hash })).error?.message).toContain("INVITE_INVALID");
  });

  it("quem já tem empresa não entra em outra", async () => {
    const { data: u } = await other.client.auth.getUser();
    const inv = await invite(owner, u.user!.email!);
    expect((await other.client.rpc("accept_invitation", { p_token_hash: inv.hash })).error?.message).toContain("ALREADY_HAS_ORGANIZATION");
  });

  it("reenviar para o mesmo e-mail invalida o link anterior", async () => {
    const email = `reenvio-${randomUUID().slice(0, 6)}@exemplo.com`;
    const first = await invite(owner, email);
    const second = await invite(owner, email);
    expect(second.error).toBeNull();
    expect((await anon().rpc("get_invitation", { p_token_hash: first.hash })).data).toMatchObject({ state: "revoked" });
  });

  it("membro comum não convida, não muda papéis e não vê convites", async () => {
    const guest = await signUp();
    const inv = await invite(owner, guest.email);
    await guest.client.rpc("accept_invitation", { p_token_hash: inv.hash });
    expect((await invite(guest, "x@exemplo.com")).error?.message).toContain("FORBIDDEN");
    const { data: me } = await guest.client.auth.getUser();
    expect((await guest.client.rpc("update_member_role", { p_user: me.user!.id, p_role: "admin" })).error).not.toBeNull();
    expect((await guest.client.from("invitations").select("id")).data).toHaveLength(0);
    expect((await guest.client.from("subscriptions").select("id")).data).toHaveLength(0);
  });

  it("admin convida membros, mas não admins", async () => {
    const adm = await signUp();
    const inv = await invite(owner, adm.email, "admin");
    await adm.client.rpc("accept_invitation", { p_token_hash: inv.hash });
    expect((await invite(adm, `m-${randomUUID().slice(0, 6)}@exemplo.com`, "member")).error).toBeNull();
    expect((await invite(adm, `a-${randomUUID().slice(0, 6)}@exemplo.com`, "admin")).error?.message).toContain("FORBIDDEN");
  });

  it("limite de usuários conta membros e convites pendentes", async () => {
    const used = (await owner.client.rpc("team_members")).data!.length;
    const { count: pending } = await admin
      .from("invitations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", owner.orgId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString());
    const free = 10 - used - (pending ?? 0);
    for (let i = 0; i < free; i++) expect((await invite(owner, `lote-${i}-${randomUUID().slice(0, 4)}@exemplo.com`)).error).toBeNull();
    expect((await invite(owner, "um-a-mais@exemplo.com")).error?.message).toContain("PLAN_LIMIT_USERS");
  });
});

describe("membros", () => {
  it("lista a equipe com e-mail e papel, só da própria empresa", async () => {
    const { data } = await owner.client.rpc("team_members");
    expect(data?.[0]?.role).toBe("owner");
    expect(data?.every((m) => m.email.includes("@"))).toBe(true);
    const { data: theirs } = await other.client.rpc("team_members");
    expect(theirs).toHaveLength(1);
  });

  it("dono muda papel e remove; o removido perde o acesso e os avisos", async () => {
    const { data: team } = await owner.client.rpc("team_members");
    const target = team!.find((m) => m.role === "member")!;
    expect((await owner.client.rpc("update_member_role", { p_user: target.user_id, p_role: "admin" })).error).toBeNull();
    await admin.from("notifications").insert({ organization_id: owner.orgId, user_id: target.user_id, kind: "billing_paid" });
    expect((await owner.client.rpc("remove_member", { p_user: target.user_id })).error).toBeNull();
    const left = await admin.from("memberships").select("user_id").eq("organization_id", owner.orgId).eq("user_id", target.user_id);
    expect(left.data).toHaveLength(0);
    const notes = await admin.from("notifications").select("id").eq("organization_id", owner.orgId).eq("user_id", target.user_id);
    expect(notes.data).toHaveLength(0);
  });

  it("ninguém remove o dono", async () => {
    const { data: me } = await owner.client.auth.getUser();
    expect((await owner.client.rpc("remove_member", { p_user: me.user!.id })).error?.message).toContain("FORBIDDEN");
  });

  it("o próprio membro pode sair da empresa", async () => {
    const guest = await signUp();
    await admin.from("invitations").update({ revoked_at: new Date().toISOString() }).eq("organization_id", owner.orgId).is("accepted_at", null);
    const inv = await invite(owner, guest.email);
    expect(inv.error).toBeNull();
    await guest.client.rpc("accept_invitation", { p_token_hash: inv.hash });
    const { data: me } = await guest.client.auth.getUser();
    expect((await guest.client.rpc("remove_member", { p_user: me.user!.id })).error).toBeNull();
    expect((await guest.client.from("memberships").select("user_id").eq("user_id", me.user!.id)).data).toHaveLength(0);
  });
});

