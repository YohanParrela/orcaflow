import { describe, expect, it } from "vitest";
import {
  parseMoneyToCents,
  parseQuantityToMilli,
  mulDivRound,
  formatBRL,
  formatQuantity,
  centsToInput,
} from "@/lib/money";

describe("parseMoneyToCents", () => {
  it.each([
    ["1200", 120000],
    ["1.200", 120000],
    ["1.200,50", 120050],
    ["R$ 1.200,5", 120050],
    ["1200,99", 120099],
    ["1200.99", 120099],
    ["0,01", 1],
    ["1.234.567,89", 123456789],
    ["  800 reais ", 80000],
    ["12.5", 1250],
    ["1,234.56", 123456],
  ])("%s → %i", (input, expected) => {
    expect(parseMoneyToCents(input)).toBe(expected);
  });

  it("aceita números", () => {
    expect(parseMoneyToCents(1200.5)).toBe(120050);
    expect(parseMoneyToCents(0.1 + 0.2)).toBe(30);
  });

  it.each(["", "abc", "-5", "1,2,3"])("rejeita %s", (input) => {
    expect(parseMoneyToCents(input)).toBeNull();
  });
});

describe("parseQuantityToMilli", () => {
  it.each([
    ["1", 1000],
    ["1,5", 1500],
    ["2.25", 2250],
    ["0,001", 1],
    [3, 3000],
  ])("%s → %i", (input, expected) => {
    expect(parseQuantityToMilli(input)).toBe(expected);
  });
  it("rejeita zero e negativos", () => {
    expect(parseQuantityToMilli("0")).toBeNull();
    expect(parseQuantityToMilli("-1")).toBeNull();
  });
});

describe("mulDivRound", () => {
  it("arredonda meio para cima (arredondamento comercial)", () => {
    expect(mulDivRound(1, 5, 10)).toBe(1); // 0,5 → 1
    expect(mulDivRound(1, 4, 10)).toBe(0);
    expect(mulDivRound(3, 333, 1000)).toBe(1);
  });
  it("não perde precisão com valores grandes", () => {
    expect(mulDivRound(999_999, 9_999_999_999, 1000)).toBe(9_999_989_999_000);
    expect(() => mulDivRound(999_999_999, 9_999_999_999, 1)).toThrow();
  });
});

describe("formatação", () => {
  it("formata BRL", () => {
    expect(formatBRL(120050).replace(/\s/g, " ")).toBe("R$ 1.200,50");
    expect(formatBRL(0).replace(/\s/g, " ")).toBe("R$ 0,00");
  });
  it("formata quantidade", () => {
    expect(formatQuantity(1500)).toBe("1,5");
    expect(formatQuantity(2000)).toBe("2");
    expect(formatQuantity(1)).toBe("0,001");
  });
  it("converte centavos para input", () => {
    expect(centsToInput(120050)).toBe("1.200,50");
  });
});
