/**
 * Representação monetária do OrçaFlow.
 *
 * - Dinheiro: inteiros em CENTAVOS (nunca float).
 * - Quantidade: inteiros em MILÉSIMOS (1,5 un → 1500).
 * - Percentual: inteiros em BASIS POINTS (10% → 1000).
 * - Arredondamento: comercial (meio para cima), aplicado uma única vez por operação.
 */

const MONEY_RE = /^\d+(?:[.,]\d+)*$/;

function normalizeDecimal(raw: string, maxDecimals: number): string | null {
  let s = raw
    .trim()
    .replace(/^r\$\s*/i, "")
    .replace(/\s*(reais|real|r\$)$/i, "")
    .replace(/\s/g, "");
  if (!s || !MONEY_RE.test(s)) return null;

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  const commas = (s.match(/,/g) ?? []).length;
  const dots = (s.match(/\./g) ?? []).length;

  let decimalSep: "," | "." | null = null;
  if (commas && dots) {
    decimalSep = lastComma > lastDot ? "," : ".";
  } else if (commas === 1) {
    decimalSep = ",";
  } else if (dots === 1) {
    // "1.200" é milhar no padrão brasileiro; "12.5" / "1200.99" é decimal.
    const decimals = s.length - lastDot - 1;
    decimalSep = decimals === 3 ? null : ".";
  } else if (commas > 1) {
    return null;
  }

  const thousandSep = decimalSep === "," ? "." : decimalSep === "." ? "," : dots ? "." : null;
  if (thousandSep) s = s.split(thousandSep).join("");
  if (decimalSep === ",") s = s.replace(",", ".");
  if ((s.match(/\./g) ?? []).length > 1) return null;

  const [int, frac = ""] = s.split(".");
  if (frac.length > maxDecimals) {
    // arredonda meio para cima na casa extra
    const kept = frac.slice(0, maxDecimals);
    const next = Number(frac[maxDecimals]);
    const base = BigInt(int + kept.padEnd(maxDecimals, "0"));
    return (next >= 5 ? base + 1n : base).toString();
  }
  return BigInt(int + frac.padEnd(maxDecimals, "0")).toString();
}

function toScaledInt(input: string | number, decimals: number): number | null {
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) return null;
    const scaled = Math.round(Number((input * 10 ** decimals).toFixed(6)));
    return Number.isSafeInteger(scaled) ? scaled : null;
  }
  const normalized = normalizeDecimal(input, decimals);
  if (normalized === null) return null;
  const n = Number(normalized);
  return Number.isSafeInteger(n) ? n : null;
}

/** "1.200,50" | "R$ 1200" | 1200.5 → 120050. Retorna null se inválido ou negativo. */
export function parseMoneyToCents(input: string | number): number | null {
  return toScaledInt(input, 2);
}

/** "1,5" | 2 → 1500 / 2000. Quantidade precisa ser > 0. */
export function parseQuantityToMilli(input: string | number): number | null {
  const v = toScaledInt(input, 3);
  return v !== null && v > 0 ? v : null;
}

/** a × b ÷ d com arredondamento meio-para-cima, sem perda de precisão (BigInt). */
export function mulDivRound(a: number, b: number, d: number): number {
  if (![a, b, d].every(Number.isSafeInteger) || d <= 0) {
    throw new RangeError("mulDivRound exige inteiros seguros e divisor positivo");
  }
  const num = BigInt(a) * BigInt(b);
  const den = BigInt(d);
  const neg = num < 0n;
  const abs = neg ? -num : num;
  let q = abs / den;
  if ((abs % den) * 2n >= den) q += 1n;
  const result = Number(neg ? -q : q);
  if (!Number.isSafeInteger(result)) throw new RangeError("Valor monetário fora do limite suportado");
  return result;
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlCompact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});
const qtyFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
const inputFmt = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

export function formatBRLCompact(cents: number): string {
  return brlCompact.format(cents / 100);
}

export function formatQuantity(milli: number): string {
  return qtyFmt.format(milli / 1000);
}

export function centsToInput(cents: number): string {
  return inputFmt.format(cents / 100);
}

export function milliToInput(milli: number): string {
  return formatQuantity(milli);
}

/** basis points → "10" / "2,5" */
export function bpsToInput(bps: number): string {
  return qtyFmt.format(bps / 100);
}

/** "2,5" → 250 bps */
export function parsePercentToBps(input: string | number): number | null {
  return toScaledInt(input, 2);
}
