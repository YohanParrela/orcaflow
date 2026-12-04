import { beforeEach, describe, expect, it, vi } from "vitest";

// Exclusão de conta: a assinatura do Asaas precisa ser cancelada antes de apagar a empresa.
const deleteSubscription = vi.fn();
const orgDelete = vi.fn();
let subRow: { asaas_subscription_id: string | null; status: string } | null = null;

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/modules/auth/session", () => ({
  requireUser: async () => ({ id: "user-1" }),
  getMembership: async () => ({ role: "owner", org: { id: "org-1" } }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signOut: vi.fn() } }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: { from: () => ({ list: async () => ({ data: [] }), remove: vi.fn() }) },
    auth: { admin: { deleteUser: async () => ({ error: null }) } },
    from: (table: string) =>
      table === "subscriptions"
        ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: subRow }) }) }) }
        : { delete: () => ({ eq: async () => (orgDelete(), { error: null }) }) },
  }),
}));
vi.mock("@/modules/billing/asaas", async () => {
  class AsaasError extends Error {
    constructor(message: string, readonly status?: number) {
      super(message);
    }
  }
  return { AsaasError, asaasConfigured: () => true, asaas: { deleteSubscription } };
});

const form = () => {
  const f = new FormData();
  f.set("confirm", "EXCLUIR");
  return f;
};

beforeEach(() => {
  deleteSubscription.mockReset();
  orgDelete.mockReset();
});

describe("excluir conta com assinatura", () => {
  it("cancela a assinatura no Asaas antes de apagar a empresa", async () => {
    subRow = { asaas_subscription_id: "sub_1", status: "active" };
    deleteSubscription.mockResolvedValue({ deleted: true });
    const { deleteAccount } = await import("@/modules/account/actions");
    await deleteAccount(null, form());
    expect(deleteSubscription).toHaveBeenCalledWith("sub_1");
    expect(orgDelete).toHaveBeenCalled();
  });

  it("se o Asaas falhar, nada é excluído", async () => {
    subRow = { asaas_subscription_id: "sub_1", status: "active" };
    deleteSubscription.mockRejectedValue(new Error("fora do ar"));
    const { deleteAccount } = await import("@/modules/account/actions");
    const r = await deleteAccount(null, form());
    expect(r.ok).toBe(false);
    expect(orgDelete).not.toHaveBeenCalled();
  });

  it("assinatura já cancelada não chama o Asaas", async () => {
    subRow = { asaas_subscription_id: "sub_1", status: "canceled" };
    const { deleteAccount } = await import("@/modules/account/actions");
    await deleteAccount(null, form());
    expect(deleteSubscription).not.toHaveBeenCalled();
    expect(orgDelete).toHaveBeenCalled();
  });
});
