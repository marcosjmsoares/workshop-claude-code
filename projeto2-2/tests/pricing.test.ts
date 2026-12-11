// Testes de sections/pricing/metrics.ts (dono do código: T3-pricing; dono do teste: T5-qa).
// Fixture: tests/fixtures.ts. Mercado: P1 média 115 / mín 110; P2 média 45 / mín 40; P4 70; P3 sem concorrente.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PrecoCompetidor } from "@/lib/types";
import {
  EPS_PARIDADE,
  capturaDePreco,
  capturaPorCanal,
  cenarioMargem,
  comparacaoConcorrentes,
  computePricing,
  descontoConcedido,
  descontoPorCategoria,
  descontoPorPosicao,
  distribuicaoIndice,
  indiceMedio,
  indicePonderadoReceita,
  mercadoPorProduto,
  oportunidades,
  pctMaisCaroQueMinimo,
  posicaoDoIndice,
  posicionamentoPorCategoria,
  premioAcimaDaTabela,
  produtosComIndice,
  produtosMuitoAcima,
  receitaExposta,
  separarVendas,
  type ProdutoIndice,
} from "@/sections/pricing/metrics";
import { ESPERADO, makeDataset } from "./fixtures";

const ds = makeDataset();
const indices = produtosComIndice(ds.produtos, ds.precoCompetidores);
const { casadas, orfas } = separarVendas(ds.vendas, ds.produtos, indices);
const idx = Object.fromEntries(indices.map((p) => [p.id_produto, p]));

describe("isolamento (QA-01.15)", () => {
  it("metrics.ts não importa lib/data, lib/supabase nem server-only", () => {
    const src = readFileSync(path.resolve(__dirname, "../sections/pricing/metrics.ts"), "utf8");
    expect(src).not.toMatch(/from\s+["'](@\/lib\/(data|supabase)|server-only)["']/);
    expect(src).not.toMatch(/import\s+["']server-only["']/);
  });
});

describe("mercado e índices", () => {
  it("mercadoPorProduto: média, mínimo, n", () => {
    const m = mercadoPorProduto(ds.precoCompetidores);
    expect(m.get("P1")).toEqual({ media: 115, minimo: 110, n: 2 });
    expect(m.get("P2")).toEqual({ media: 45, minimo: 40, n: 2 });
    expect(m.has("P3")).toBe(false);
  });
  it("produto sem concorrente fica fora (não vira 0/NaN)", () => {
    expect(indices.map((p) => p.id_produto)).toEqual(["P1", "P2", "P4"]);
    expect(indices.every((p) => Number.isFinite(p.indice))).toBe(true);
  });
  it("índices e posição", () => {
    expect(idx.P1.indice).toBeCloseTo(ESPERADO.indicePrecoMercado.P1);
    expect(idx.P2.indice).toBeCloseTo(ESPERADO.indicePrecoMercado.P2);
    expect(idx.P4.indice).toBeCloseTo(ESPERADO.indicePrecoMercado.P4);
    expect(idx.P1.indiceMin).toBeCloseTo(100 / 110);
    expect([idx.P1.posicao, idx.P2.posicao, idx.P4.posicao]).toEqual(["abaixo", "acima", "acima"]);
  });
  it("posicaoDoIndice respeita a tolerância de paridade", () => {
    expect(posicaoDoIndice(1)).toBe("paridade");
    expect(posicaoDoIndice(1 + EPS_PARIDADE / 2)).toBe("paridade");
    expect(posicaoDoIndice(1.00001)).toBe("acima");
    expect(posicaoDoIndice(0.99999)).toBe("abaixo");
  });
  // QA-04.06 (corrigido): preço <= 0 é ignorado linha a linha; o produto continua com os preços válidos.
  it("preço de concorrente 0 é ignorado, o produto permanece", () => {
    const comp: PrecoCompetidor[] = [...ds.precoCompetidores, { ...ds.precoCompetidores[0], id: 99, nome_concorrente: "Shopee", preco_concorrente: 0 }];
    const p1 = produtosComIndice(ds.produtos, comp).find((p) => p.id_produto === "P1")!;
    expect(p1).toBeDefined();
    expect(p1.mediaMercado).toBe(115);
    expect(p1.minMercado).toBe(110);
    expect(comparacaoConcorrentes(ds.produtos, comp).find((c) => c.concorrente === "Shopee")!.produtos).toBe(1);
  });
  // QA-04.07 (corrigido): só a coleta mais recente por (produto, concorrente).
  it("coleta antiga do mesmo concorrente é descartada", () => {
    const antigo: PrecoCompetidor = { ...ds.precoCompetidores[0], id: 98, preco_concorrente: 1000, data_coleta: "2025-12-01T00:00:00" };
    const m = mercadoPorProduto([...ds.precoCompetidores, antigo]);
    expect(m.get("P1")).toEqual({ media: 115, minimo: 110, n: 2 });
    const amazon = comparacaoConcorrentes(ds.produtos, [...ds.precoCompetidores, antigo]).find((c) => c.concorrente === "Amazon")!;
    expect(amazon.produtos).toBe(2);
  });
});

describe("separarVendas", () => {
  it("órfã fica fora e é contada à parte; produto sem concorrente entra com produto = null", () => {
    expect(casadas.map((v) => v.id_venda)).toEqual(["V1", "V2", "V3", "V4"]);
    expect(orfas).toEqual({ n: ESPERADO.vendasOrfas, receita: ESPERADO.receitaOrfa });
    expect(casadas.find((v) => v.id_venda === "V4")!.produto).toBeNull();
    expect(casadas.find((v) => v.id_venda === "V4")!.preco_atual).toBe(200);
  });
});

describe("KPIs", () => {
  it("captura de preço (geral e por canal)", () => {
    expect(capturaDePreco(casadas)).toBeCloseTo(ESPERADO.capturaDePreco);
    const pc = capturaPorCanal(casadas);
    expect(pc.map((c) => c.canal)).toEqual(["ecommerce", "loja_fisica"]);
    expect(pc[0].captura).toBeCloseTo(890 / 900);
    expect(pc[1].captura).toBe(1);
    expect(capturaDePreco([])).toBe(0);
  });
  it("desconto não é abatido por venda acima da tabela; prêmio separado", () => {
    expect(descontoConcedido(casadas)).toBe(ESPERADO.descontoConcedido);
    expect(premioAcimaDaTabela(casadas)).toBe(10); // V3: 1 × (110 − 100)
  });
  it("desconto por posição e por categoria (produto sem concorrente fora do split)", () => {
    expect(descontoPorPosicao(casadas)).toEqual({ abaixo: 20, paridade: 0, acima: 0 });
    expect(descontoPorCategoria(casadas)).toEqual([{ categoria: "Eletrônicos", abaixo: 20, paridade: 0, acima: 0, total: 20 }]);
  });
  it("índice médio simples e ponderado pela receita", () => {
    expect(indiceMedio(indices)).toBeCloseTo((100 / 115 + 50 / 45 + 80 / 70) / 3);
    expect(indicePonderadoReceita(casadas)).toBeCloseTo((290 * (100 / 115) + 50 * (50 / 45)) / 340);
    expect(indiceMedio([])).toBe(0);
    expect(indicePonderadoReceita([])).toBe(0);
  });
  it("% mais caro que o menor preço e receita exposta", () => {
    expect(pctMaisCaroQueMinimo(indices)).toBeCloseTo(2 / 3);
    const e = receitaExposta(casadas);
    expect(e.receita).toBe(50); // só P2 (50/40 = 1,25 > 1,05)
    expect(e.share).toBeCloseTo(50 / 340);
  });
});

describe("quebras", () => {
  it("posicionamento por categoria: ponderado quando vende; média simples quando não há venda com concorrente", () => {
    const p = posicionamentoPorCategoria(indices, casadas);
    expect(p.map((x) => x.categoria)).toEqual(["Casa", "Eletrônicos"]);
    expect(p[0]).toMatchObject({ produtos: 1, receita: 0, receitaTotal: 600 });
    expect(p[0].desvio).toBeCloseTo(80 / 70 - 1);
    expect(p[1]).toMatchObject({ produtos: 2, receita: 340, receitaTotal: 340 });
    expect(p[1].indice).toBeCloseTo(indicePonderadoReceita(casadas));
  });
  it("distribuição do índice: 8 faixas, soma = produtos comparados", () => {
    const d = distribuicaoIndice(indices, casadas);
    expect(d).toHaveLength(8);
    expect(d[0]).toMatchObject({ faixa: "< −5%", produtos: 1, produtosComVenda: 1, receita: 290 });
    expect(d[7]).toMatchObject({ faixa: "> +10%", produtos: 2, produtosComVenda: 1, receita: 50 });
    expect(d.reduce((s, f) => s + f.produtos, 0)).toBe(indices.length);
  });
  it("distribuição: bordas [de, ate) e paridade", () => {
    const mk = (id: string, indice: number): ProdutoIndice => ({
      id_produto: id, nome: id, categoria: "X", preco_atual: indice, mediaMercado: 1, minMercado: 1, indice, indiceMin: indice, posicao: posicaoDoIndice(indice),
    });
    const d = distribuicaoIndice([mk("a", 0.95), mk("b", 0.98), mk("c", 1), mk("d", 1.02), mk("e", 1.1), mk("f", 0.9999)], []);
    expect(d.map((f) => f.produtos)).toEqual([0, 1, 2, 1, 0, 1, 0, 1]);
  });
  it("comparação por concorrente: igual ao concorrente NÃO conta como mais caro", () => {
    const c = comparacaoConcorrentes(ds.produtos, ds.precoCompetidores);
    expect(c.map((x) => [x.concorrente, x.produtos, x.pctMaisCaro])).toEqual([
      ["Amazon", 2, 0.5],
      ["Magalu", 1, 0],
      ["Mercado Livre", 1, 0], // 50 vs 50
      ["Shopee", 1, 1],
    ]);
    expect(c[0].indice).toBeCloseTo((100 / 110 + 80 / 70) / 2);
  });
  it("oportunidades: só vendidos com índice < 0,97; ganho = qtd × (média − tabela)", () => {
    expect(oportunidades(casadas)).toEqual([
      { id_produto: "P1", nome: "Fone Bluetooth", categoria: "Eletrônicos", indice: idx.P1.indice, unidades: 3, receita: 290, ganhoPotencial: 45 },
    ]);
  });
  it("produtos muito acima (> 1,10)", () => {
    const m = produtosMuitoAcima(indices, casadas);
    expect(m).toMatchObject({ produtos: 2, comVenda: 1, categorias: ["Casa", "Eletrônicos"] });
    expect(m.indiceMedio).toBeCloseTo((50 / 45 + 80 / 70) / 2);
  });
});

describe("cenário de margem (PREMISSA)", () => {
  it("custo = 60% × tabela", () => {
    const c = cenarioMargem(casadas);
    expect(c).toMatchObject({ premissaCusto: 0.6, receita: 940, receitaTabela: 950, desconto: 20, margemSemDesconto: 390 });
    expect(c.custo).toBeCloseTo(570);
    expect(c.margem).toBeCloseTo(370);
    expect(c.margemPct).toBeCloseTo(370 / 940);
    expect(c.margemSemDescontoPct).toBeCloseTo(390 / 960);
    expect(c.descontoSobreMargem).toBeCloseTo(20 / 390);
  });
  it("vazio não gera NaN", () => {
    const c = cenarioMargem([]);
    expect([c.margemPct, c.margemSemDescontoPct, c.descontoSobreMargem]).toEqual([0, 0, 0]);
  });
});

describe("computePricing", () => {
  it("agrega tudo de forma coerente", () => {
    const m = computePricing(ds);
    expect(m.vendasConsideradas).toBe(4);
    expect(m.orfas).toEqual({ n: 1, receita: 40 });
    expect(m.shareDescontoAbaixo).toBe(1);
    expect(m.produtosComparados).toBe(3);
    expect(m.dataColeta).toEqual({ de: "2026-01-11", ate: "2026-01-11" });
  });
  it("dataset vazio não lança nem gera NaN", () => {
    const m = computePricing({ produtos: [], vendas: [], precoCompetidores: [] });
    expect([m.captura, m.desconto, m.indiceMedio, m.indicePonderado, m.pctMaisCaroQueMinimo, m.shareDescontoAbaixo]).toEqual([0, 0, 0, 0, 0, 0]);
    expect(m.dataColeta).toEqual({ de: "", ate: "" });
  });
});
