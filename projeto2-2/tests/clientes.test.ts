// Testes de sections/clientes/metrics.ts (dono do código: T4-clientes; dono do teste: T5-qa).
// Valores esperados calculados à mão a partir de tests/fixtures.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Venda } from "@/lib/types";
import {
  SEM_CADASTRO,
  amplitudeRelativa,
  categoriaPreferida,
  clientesAtivos,
  concentracao,
  diasEntre,
  fimJanela,
  inicioJanela,
  nivelConcentracao,
  pseudonimo,
  LIMIAR_CONCENTRADA,
  LIMIAR_PULVERIZADA,
  frequencia,
  omnicanal,
  porEstado,
  porSafra,
  receitaPorCliente,
  receitaVenda,
  resumoPorCliente,
} from "@/sections/clientes/metrics";
import { ESPERADO, makeDataset } from "./fixtures";

const ds = makeDataset();
const resumo = resumoPorCliente(ds.clientes, ds.vendas, ds.produtos);
const byId = Object.fromEntries(resumo.map((r) => [r.id_cliente, r]));

describe("isolamento (QA-01.15)", () => {
  it("metrics.ts não importa lib/data, lib/supabase nem server-only", () => {
    const src = readFileSync(path.resolve(__dirname, "../sections/clientes/metrics.ts"), "utf8");
    expect(src).not.toMatch(/from\s+["'](@\/lib\/(data|supabase)|server-only)["']/);
    expect(src).not.toMatch(/import\s+["']server-only["']/);
  });
});

describe("utilitários", () => {
  it("receitaVenda = quantidade × preco_unitario", () => {
    expect(receitaVenda(ds.vendas[0])).toBe(180);
  });
  it("diasEntre atravessa virada de ano sem fuso", () => {
    expect(diasEntre("2025-12-31", "2026-01-01")).toBe(1);
    expect(diasEntre("2025-12-13", "2026-01-11")).toBe(29);
    expect(diasEntre("2026-01-11", "2026-01-11")).toBe(0);
  });
  it("fimJanela = maior diaKey; vazio => ''", () => {
    expect(fimJanela(ds.vendas)).toBe("2026-01-11");
    expect(fimJanela([])).toBe("");
  });
  it("amplitudeRelativa ignora zeros e trata vazio", () => {
    expect(amplitudeRelativa([40, 230, 710])).toBeCloseTo(16.75);
    expect(amplitudeRelativa([0, 100, 150])).toBeCloseTo(0.5);
    expect(amplitudeRelativa([])).toBe(0);
  });
});

describe("pseudonimo (QA-02.01, LGPD)", () => {
  // Formato permitido: "Cliente " + 6 caracteres do id + opcionalmente " · " + até 2 iniciais ("A." ou "A. B.").
  const FORMATO = /^Cliente [0-9A-Za-z]{1,6}( · [A-ZÀ-Ý]\.( [A-ZÀ-Ý]\.)?)?$/;
  it("id abreviado + iniciais prontas do banco", () => {
    expect(pseudonimo("cus_71308b76151a", "S. T.")).toBe("Cliente 71308b · S. T.");
    expect(pseudonimo("cus_71308b76151a", "A.")).toBe("Cliente 71308b · A.");
    expect(pseudonimo("cus_71308b76151a", "")).toBe("Cliente 71308b");
    expect(pseudonimo("cus_71308b76151a", null)).toBe("Cliente 71308b");
  });
  it("o pseudônimo nunca contém mais que o id curto e as iniciais", () => {
    for (const c of ds.clientes) {
      const r = resumo.find((x) => x.id_cliente === c.id_cliente)!;
      expect(r.nome).toMatch(FORMATO);
      expect(r.nome).toBe(`Cliente ${c.id_cliente.replace(/^[a-z]+_/i, "").slice(0, 6)} · ${c.iniciais}`);
      // nenhum pedaço de palavra com 2+ letras seguidas além de "Cliente" e do id
      const resto = r.nome.replace(/^Cliente \S+/, "");
      expect(resto).not.toMatch(/[A-Za-zÀ-ÿ]{2,}/);
    }
  });
});

describe("resumoPorCliente", () => {
  it("uma linha por cliente cadastrado, ordenada por receita desc", () => {
    expect(resumo.map((r) => r.id_cliente)).toEqual(["C2", "C1", "C4", "C3"]);
  });
  it("receita bate com ESPERADO e soma a receita total (inclui venda com produto órfão)", () => {
    for (const [id, rec] of Object.entries(ESPERADO.receitaPorCliente)) expect(byId[id].receita).toBe(rec);
    expect(resumo.reduce((s, r) => s + r.receita, 0)).toBe(ESPERADO.receitaTotal);
  });
  it("quebra por canal, compras, dias e categorias", () => {
    expect(byId.C1).toMatchObject({ receitaEcommerce: 180, receitaLoja: 50, compras: 2, diasComCompra: 1, categorias: 1 });
    expect(byId.C2).toMatchObject({ receitaEcommerce: 710, receitaLoja: 0, compras: 2, diasComCompra: 2, categorias: 2 });
    // C4 só comprou produto órfão: 0 categorias cadastradas
    expect(byId.C4).toMatchObject({ receitaEcommerce: 0, receitaLoja: 40, compras: 1, categorias: 0 });
  });
  it("V2 23:59:59 e V3 00:00:00 caem em dias diferentes; recência relativa ao fim da janela", () => {
    expect(byId.C1.ultimaCompra).toBe("2025-12-13");
    expect(byId.C1.recenciaDias).toBe(29);
    expect(byId.C2.recenciaDias).toBe(18);
    expect(byId.C4.recenciaDias).toBe(0);
  });
  it("cliente sem compras aparece com zeros e recência NaN", () => {
    expect(byId.C3).toMatchObject({ receita: 0, compras: 0, ultimaCompra: "", safra: "2025" });
    expect(Number.isNaN(byId.C3.recenciaDias)).toBe(true);
  });
  it("venda de id_cliente fora do cadastro vira linha 'Sem cadastro' (não é descartada)", () => {
    const extra: Venda = { ...ds.vendas[0], id_venda: "V6", id_cliente: "C999" };
    const r = resumoPorCliente(ds.clientes, [...ds.vendas, extra], ds.produtos);
    const orf = r.find((x) => x.id_cliente === "C999")!;
    expect(orf).toMatchObject({ nome: SEM_CADASTRO, cadastrado: false, estado: "—", safra: "—", receita: 180 });
    expect(r.filter((x) => x.cadastrado)).toHaveLength(4);
    expect(clientesAtivos(r).cadastrados).toBe(4);
    expect(porSafra(r).some((s) => s.safra === "—")).toBe(false);
  });
  it("entradas vazias", () => {
    expect(resumoPorCliente([], [], [])).toEqual([]);
  });
});

describe("clientesAtivos", () => {
  it("ativos, cadastrados, recência", () => {
    const a = clientesAtivos(resumo, 7);
    expect(a).toMatchObject({ ativos: 3, cadastrados: 4, taxaAtivacao: 0.75, ativosRecentes: 1, janelaRecenteDias: 7, recenciaMax: 29 });
    expect(a.recenciaMedia).toBeCloseTo(47 / 3);
  });
  it("janela recente inclui o dia final e exclui o 7º dia anterior", () => {
    expect(clientesAtivos(resumo, 19).ativosRecentes).toBe(2); // C4 (0) e C2 (18)
    expect(clientesAtivos(resumo, 18).ativosRecentes).toBe(1);
  });
  it("vazio", () => {
    expect(clientesAtivos([])).toMatchObject({ ativos: 0, cadastrados: 0, taxaAtivacao: 0, ativosRecentes: 0, recenciaMedia: 0, recenciaMax: 0 });
  });
});

describe("receitaPorCliente", () => {
  it("só clientes ativos", () => {
    const r = receitaPorCliente(resumo);
    expect(r.media).toBeCloseTo(980 / 3);
    expect(r).toMatchObject({ mediana: 230, max: 710, min: 40, razaoMaxMin: 17.75 });
  });
  it("mediana com nº par de clientes", () => {
    expect(receitaPorCliente(resumo.filter((x) => x.id_cliente !== "C4")).mediana).toBe((710 + 230) / 2);
  });
  it("vazio não gera NaN/Infinity", () => {
    expect(receitaPorCliente([])).toEqual({ media: 0, mediana: 0, max: 0, min: 0, razaoMaxMin: 0 });
  });
});

describe("frequencia", () => {
  it("compras, dias e categorias por cliente ativo", () => {
    const f = frequencia(resumo, ds.vendas);
    expect(f.comprasPorCliente).toBeCloseTo(5 / 3);
    expect(f).toMatchObject({ minCompras: 1, maxCompras: 2, categoriasMedias: 1 });
    expect(f.diasComCompraMedio).toBeCloseTo(4 / 3);
  });
  // QA-02.04 (corrigido): diasJanela = dias de CALENDÁRIO (a fixture só tem venda em 4 dos 30 dias).
  it("diasJanela conta dias de calendário da janela", () => {
    expect(inicioJanela(ds.vendas)).toBe("2025-12-13");
    expect(inicioJanela([])).toBe("");
    expect(frequencia(resumo, ds.vendas).diasJanela).toBe(30);
    expect(frequencia([], []).diasJanela).toBe(0);
  });
});

describe("concentracao", () => {
  it("top N, participação, divisão igual, clientes para 80%", () => {
    const c = concentracao(resumo, 2);
    expect(c.ranking.map((p) => p.rank)).toEqual([1, 2, 3]); // C3 (receita 0) fora
    expect(c.ranking.map((p) => p.top)).toEqual([true, true, false]);
    expect(c.total).toBe(980);
    expect(c.topReceita).toBe(940);
    expect(c.shareTop).toBeCloseTo(940 / 980);
    expect(c.shareIgual).toBeCloseTo(2 / 3);
    expect(c.clientesPara80).toBe(2); // 710/980 = 72,4% < 80%; +230 = 95,9%
    expect(c.maiorShare).toBeCloseTo(710 / 980);
    expect(c.ranking.at(-1)!.acumulado).toBeCloseTo(1);
  });
  it("topN maior que a base => 100% e divisão igual 100%", () => {
    const c = concentracao(resumo, 10);
    expect(c.shareTop).toBe(1);
    expect(c.shareIgual).toBe(1);
  });
  it("vazio", () => {
    expect(concentracao([], 10)).toMatchObject({ ranking: [], topReceita: 0, shareTop: 0, shareIgual: 0, clientesPara80: 0, total: 0, maiorShare: 0 });
  });
  // QA-02.05 (corrigido): ordena internamente e não muta a entrada.
  it("ordena internamente quando o resumo chega fora de ordem", () => {
    const invertido = [...resumo].reverse();
    const ordemAntes = invertido.map((r) => r.id_cliente);
    const c = concentracao(invertido, 1);
    expect(c.topReceita).toBe(710);
    expect(c.ranking[0].id_cliente).toBe("C2");
    expect(invertido.map((r) => r.id_cliente)).toEqual(ordemAntes);
  });
  it("nivelConcentracao nos limiares", () => {
    expect(LIMIAR_PULVERIZADA).toBe(1.5);
    expect(LIMIAR_CONCENTRADA).toBe(2);
    expect(nivelConcentracao(0.268, 0.2)).toBe("pulverizada"); // dados reais: 1,34
    expect(nivelConcentracao(0.75, 0.5)).toBe("moderada"); // 1,5 exato (sem erro de float)
    expect(nivelConcentracao(0.399, 0.2)).toBe("moderada");
    expect(nivelConcentracao(0.4, 0.2)).toBe("concentrada"); // 2,0 exato
    expect(nivelConcentracao(0.5, 0)).toBe("pulverizada");
  });
});

describe("omnicanal", () => {
  const o = omnicanal(resumo);
  it("grupos por canais usados", () => {
    expect(o.grupos).toEqual({
      ambos: { clientes: 1, receita: 230 },
      so_ecommerce: { clientes: 1, receita: 710 },
      so_loja: { clientes: 1, receita: 40 },
    });
    expect(o.shareAmbos).toBeCloseTo(1 / 3);
  });
  it("participação online", () => {
    expect(o.shareEcomMediana).toBeCloseTo(180 / 230);
    expect(o.shareEcomGlobal).toBeCloseTo(ESPERADO.receitaPorCanal.ecommerce / ESPERADO.receitaTotal);
    expect(o.entre60e90).toBe(1);
  });
  it("histograma: 100% online cai na última faixa, 0% na primeira, soma = ativos", () => {
    const h = o.histograma;
    expect(h).toHaveLength(10);
    expect(h[0]).toEqual({ faixa: "0–10%", clientes: 1 });
    expect(h[7]).toEqual({ faixa: "70–80%", clientes: 1 });
    expect(h[9]).toEqual({ faixa: "90–100%", clientes: 1 });
    expect(h.reduce((s, f) => s + f.clientes, 0)).toBe(3);
  });
  it("histograma corta faixas vazias só nas pontas", () => {
    const h = omnicanal(resumo.filter((r) => r.id_cliente !== "C4")).histograma;
    expect(h.map((f) => f.faixa)).toEqual(["70–80%", "80–90%", "90–100%"]);
  });
  it("vazio", () => {
    const e = omnicanal([]);
    expect(e.histograma).toEqual([]);
    expect(e.shareAmbos).toBe(0);
    expect(e.shareEcomGlobal).toBe(0);
  });
});

describe("porEstado / porSafra", () => {
  it("estado: receita, clientes, share; soma = receita total", () => {
    const e = porEstado(resumo);
    expect(e.map((x) => x.estado)).toEqual(["RJ", "SP"]);
    expect(e[1]).toMatchObject({ clientes: 2, receita: 270, receitaPorCliente: 135 });
    expect(e[0].share).toBeCloseTo(710 / 980);
    expect(e.reduce((s, x) => s + x.receita, 0)).toBe(ESPERADO.receitaTotal);
  });
  it("safra: ordenada por ano, exclui cliente sem compra", () => {
    expect(porSafra(resumo)).toEqual([
      { safra: "2022", clientes: 1, receita: 40, receitaPorCliente: 40 },
      { safra: "2023", clientes: 1, receita: 230, receitaPorCliente: 230 },
      { safra: "2024", clientes: 1, receita: 710, receitaPorCliente: 710 },
    ]);
  });
});

describe("categoriaPreferida", () => {
  it("categoria nº 1 por cliente; órfão vira 'Sem cadastro'", () => {
    const p = categoriaPreferida(ds.vendas, ds.produtos);
    expect(Object.fromEntries(p.map((x) => [x.categoria, x.clientes]))).toEqual({ "Eletrônicos": 1, Casa: 1, [SEM_CADASTRO]: 1 });
    expect(p.reduce((s, x) => s + x.clientes, 0)).toBe(ESPERADO.clientesCompradores);
  });
  it("empate de receita dentro do cliente é desempatado por nome (determinístico)", () => {
    const vendas: Venda[] = [
      { ...ds.vendas[0], id_venda: "X1", id_cliente: "C1", id_produto: "P1", quantidade: 1, preco_unitario: 100 }, // Eletrônicos 100
      { ...ds.vendas[0], id_venda: "X2", id_cliente: "C1", id_produto: "P3", quantidade: 1, preco_unitario: 100 }, // Casa 100
    ];
    expect(categoriaPreferida(vendas, ds.produtos)).toEqual([{ categoria: "Casa", clientes: 1 }]);
  });
  it("vazio", () => {
    expect(categoriaPreferida([], ds.produtos)).toEqual([]);
  });
});
