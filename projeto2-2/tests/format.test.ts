import { describe, expect, it } from "vitest";
import {
  CANAL_LABEL,
  diaKey,
  fmtBRL,
  fmtBRLCompact,
  fmtData,
  fmtDec,
  fmtDec2,
  fmtDeltaPct,
  fmtDiaMes,
  fmtInt,
  fmtPct,
} from "@/lib/format";

// Intl pt-BR usa NBSP (U+00A0) entre "R$" e o número; normalizamos para comparar.
const n = (s: string) => s.replace(/[  ]/g, " ");

describe("fmtBRL", () => {
  it("formata com separador de milhar e 2 casas", () => {
    expect(n(fmtBRL(1234.56))).toBe("R$ 1.234,56");
    expect(n(fmtBRL(971883.1))).toBe("R$ 971.883,10");
  });
  it("zero e negativo", () => {
    expect(n(fmtBRL(0))).toBe("R$ 0,00");
    expect(n(fmtBRL(-10))).toBe("-R$ 10,00");
  });
  it("arredonda para centavos", () => {
    expect(n(fmtBRL(0.005))).toBe("R$ 0,01");
    expect(n(fmtBRL(4240.014))).toBe("R$ 4.240,01");
  });
});

describe("fmtBRLCompact", () => {
  it("usa mil / mi com 1 casa", () => {
    expect(n(fmtBRLCompact(971883.1))).toBe("R$ 971,9 mil");
    expect(n(fmtBRLCompact(1_500_000))).toBe("R$ 1,5 mi");
  });
  it("valores pequenos sem sufixo", () => {
    expect(n(fmtBRLCompact(950))).toBe("R$ 950");
  });
});

describe("fmtInt / fmtDec / fmtDec2", () => {
  it("fmtDec2 com 2 casas", () => {
    expect(fmtDec2(1.0666)).toBe("1,07");
    expect(fmtDec2(100 / 115)).toBe("0,87");
  });
  it("inteiro com ponto de milhar", () => {
    expect(fmtInt(3020)).toBe("3.020");
    expect(fmtInt(2155.6)).toBe("2.156");
  });
  it("decimal com 1 casa e vírgula", () => {
    expect(fmtDec(1.43)).toBe("1,4");
    expect(fmtDec(2)).toBe("2,0");
  });
});

describe("fmtPct", () => {
  it("recebe fração", () => {
    expect(fmtPct(0.123)).toBe("12,3%");
    expect(fmtPct(1)).toBe("100,0%");
    expect(fmtPct(0)).toBe("0,0%");
  });
  it("negativo usa sinal de menos tipográfico (U+2212), igual a fmtDeltaPct", () => {
    expect(fmtPct(-0.04)).toBe("−4,0%");
    expect(fmtPct(-0.04)).toBe(fmtDeltaPct(-0.04));
  });
  it("valor ínfimo negativo arredonda para 0,0% sem sinal", () => {
    expect(fmtPct(-0.00001)).toBe("0,0%");
  });
  it("captura de preço da fixture (940/950)", () => {
    expect(fmtPct(940 / 950)).toBe("98,9%");
  });
});

describe("fmtDeltaPct", () => {
  it("positivo com +, negativo com sinal de menos tipográfico (U+2212)", () => {
    expect(fmtDeltaPct(0.123)).toBe("+12,3%");
    expect(fmtDeltaPct(-0.04)).toBe("−4,0%");
  });
  it("zero sem sinal", () => {
    expect(fmtDeltaPct(0)).toBe("0,0%");
  });
  // QA-01.12 (corrigido): valores que ARREDONDAM para zero saem sem sinal.
  it("valor ínfimo arredonda para 0,0% sem sinal", () => {
    expect(fmtDeltaPct(-0.00001)).toBe("0,0%");
    expect(fmtDeltaPct(0.00001)).toBe("0,0%");
    expect(fmtDeltaPct(0.0005)).toBe("+0,1%");
  });
});

describe("datas sem timezone (string slicing)", () => {
  it("fmtDiaMes / fmtData", () => {
    expect(fmtDiaMes("2025-12-13T10:00:00")).toBe("13/12");
    expect(fmtData("2025-12-13T10:00:00")).toBe("13/12/2025");
    expect(fmtData("2026-01-11T23:59:59")).toBe("11/01/2026");
  });
  it("diaKey não desloca dia em virada de meia-noite (sem new Date)", () => {
    expect(diaKey("2025-12-13T23:59:59")).toBe("2025-12-13");
    expect(diaKey("2025-12-14T00:00:00")).toBe("2025-12-14");
    // aceita também o formato com espaço que o Postgres pode devolver
    expect(diaKey("2025-12-31 23:59:59")).toBe("2025-12-31");
  });
});

describe("CANAL_LABEL", () => {
  it("cobre os dois canais do CHECK do banco", () => {
    expect(CANAL_LABEL.ecommerce).toBe("E-commerce");
    expect(CANAL_LABEL.loja_fisica).toBe("Loja física");
    expect(Object.keys(CANAL_LABEL).sort()).toEqual(["ecommerce", "loja_fisica"]);
  });
});
