import "server-only";
import { serverEnv } from "@/lib/env.server";

/** Cliente mínimo da API v3 do Asaas (https://docs.asaas.com). Só roda no servidor. */

export class AsaasError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export type AsaasPayment = {
  id: string;
  status: string;
  value: number;
  dueDate: string;
  paymentDate?: string | null;
  invoiceUrl?: string | null;
  billingType?: string;
  externalReference?: string | null;
};

export type AsaasSubscription = { id: string; status: string; nextDueDate?: string };

export const asaasConfigured = () => Boolean(serverEnv.ASAAS_API_KEY);

const baseUrl = () => (serverEnv.ASAAS_ENV === "production" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3");

async function call<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  if (!serverEnv.ASAAS_API_KEY) throw new AsaasError("Cobrança não configurada");
  const res = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: { "Content-Type": "application/json", "User-Agent": "OrcaFlow/1.0", access_token: serverEnv.ASAAS_API_KEY },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { errors?: { description?: string }[] } & T;
  if (!res.ok) {
    const detail = json.errors?.map((e) => e.description).filter(Boolean).join("; ");
    throw new AsaasError(detail || `Asaas respondeu ${res.status}`, res.status);
  }
  return json;
}

export type CustomerInput = { name: string; cpfCnpj: string; email: string; externalReference: string };

export const asaas = {
  createCustomer: (c: CustomerInput) => call<{ id: string }>("POST", "/customers", { ...c, notificationDisabled: false }),

  updateCustomer: (id: string, c: Omit<CustomerInput, "externalReference">) => call<{ id: string }>("PUT", `/customers/${id}`, c),

  createSubscription: (s: { customer: string; value: number; nextDueDate: string; description: string; externalReference: string }) =>
    call<AsaasSubscription>("POST", "/subscriptions", { ...s, billingType: "UNDEFINED", cycle: "MONTHLY" }),

  updateSubscription: (id: string, s: { value: number; description: string }) =>
    call<AsaasSubscription>("PUT", `/subscriptions/${id}`, { ...s, updatePendingPayments: true }),

  deleteSubscription: (id: string) => call<{ deleted: boolean }>("DELETE", `/subscriptions/${id}`),

  /** Cobrança avulsa (o cliente escolhe Pix, boleto ou cartão na página do Asaas). */
  createPayment: (p: { customer: string; value: number; dueDate: string; description: string; externalReference: string }) =>
    call<AsaasPayment>("POST", "/payments", { ...p, billingType: "UNDEFINED" }),

  deletePayment: (id: string) => call<{ deleted: boolean }>("DELETE", `/payments/${id}`),

  listCustomerPayments: async (customer: string, status?: string) =>
    (await call<{ data: AsaasPayment[] }>("GET", `/payments?customer=${encodeURIComponent(customer)}${status ? `&status=${status}` : ""}&limit=100`)).data ?? [],

  listSubscriptionPayments: async (id: string) =>
    (await call<{ data: AsaasPayment[] }>("GET", `/subscriptions/${id}/payments?limit=24`)).data ?? [],
};

/** Status de uma cobrança em português, para a lista de faturas. */
export function paymentStatusLabel(status: string): { label: string; tone: "ok" | "wait" | "bad" | "muted" } {
  switch (status) {
    case "RECEIVED":
    case "CONFIRMED":
    case "RECEIVED_IN_CASH":
      return { label: "Paga", tone: "ok" };
    case "PENDING":
    case "AWAITING_RISK_ANALYSIS":
      return { label: "Aguardando pagamento", tone: "wait" };
    case "OVERDUE":
      return { label: "Vencida", tone: "bad" };
    case "REFUNDED":
    case "REFUND_REQUESTED":
    case "REFUND_IN_PROGRESS":
      return { label: "Estornada", tone: "muted" };
    default:
      return { label: status, tone: "muted" };
  }
}
