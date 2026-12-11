// Testes de sections/vendas/metrics.ts (dono do código: T2-vendas; dono do teste: T5-qa).
// Fixture: tests/fixtures.ts. Janela 2025-12-13 (sáb) → 2026-01-11 (dom) = 30 dias de calendário.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Venda } from "@/lib/types";
import {
  PERIODOS_FESTAS,
  SEM_CADASTRO,
  concentracaoTopN,
  diaDaSemana,
  diasDoCalendario,
  diasFestivos,
  padraoSemanal,
  periodosFestas,
  produtosCadastradosVendidos,
  variabilidadeDiaria,
  efeitoFestas,
  mixPorCanal,
  proximoDia,
  rankingProdutos,
  receitaDiaria,
  receitaLinha,
  receitaPorCategoria,
  receitaPorDiaSemana,
  resumoVendas,
  round2,
  topProdutos,
  variacao,
  vendasSemCadastro,
} from "@/sections/vendas/metrics";
import { ESPERADO, makeDataset } from "./fixtures";

const ds = makeDataset();

describe("isolamento (QA-01.15)", () => {
  it("metrics.ts não importa lib/data, lib/supabase nem server-only", () => {
    const src = readFileSync(path.resolve(__dirname, "../sections/vendas/metrics.ts"), "utf8");
    expect(src).not.toMatch(/from\s+["'](@\/lib\/(data|supabase)|server-only)["']/);
    expect(src).not.toMatch(/import\s+["']server-only["']/);
  });
});

describe("utilitários", () => {
  it("receitaLinha, round2, variacao", () => {
    expect(receitaLinha({ quantidade: 3, preco_unitario: 19.9 })).toBeCloseTo(59.7);
    expect(round2(971883.0999999)).toBe(971883.1);
    expect(variacao(110, 100)).toBeCloseTo(0.1);
    expect(variacao(5, 0)).toBe(0);
  });
  it("proximoDia atravessa mês, ano e bissexto sem fuso", () => {
    expect(proximoDia("2025-12-31")).toBe("2026-01-01");
    expect(proximoDia("2024-02-28")).toBe("2024-02-29");
    expect(proximoDia("2025-02-28")).toBe("2025-03-01");
  });
  it("diasDoCalendario preenche lacunas", () => {
    expect(diasDoCalendario(["2025-12-30", "2026-01-02"])).toEqual(["2025-12-30", "2025-12-31", "2026-01-01", "2026-01-02"]);
    expect(diasDoCalendario([])).toEqual([]);
  });
  it("diaDaSemana: 0 = segunda … 6 = domingo", () => {
    expect(diaDaSemana("2025-12-15")).toBe(0); // segunda
    expect(diaDaSemana("2025-12-13T23:59:59")).toBe(5); // sábado
    expect(diaDaSemana("2025-12-25")).toBe(3); // Natal = quinta
    expect(diaDaSemana("2026-01-01")).toBe(3); // Ano-Novo = quinta
    expect(diaDaSemana("2026-01-11")).toBe(6); // domingo
  });
});

describe("resumoVendas", () => {
  it("KPIs principais (inclui venda órfã)", () => {
    const r = resumoVendas(ds.vendas);
    expect(r).toMatchObject({
      receita: ESPERADO.receitaTotal,
      vendas: ESPERADO.pedidos,
      unidades: ESPERADO.unidades,
      ticketMedio: ESPERADO.ticketMedio,
      dias: 30, // calendário, não só dias com venda
      receitaMediaDia: 32.67,
      primeiroDia: "2025-12-13",
      ultimoDia: "2026-01-11",
    });
    expect(r.unidadesPorVenda).toBeCloseTo(1.6);
  });
  it("vazio", () => {
    expect(resumoVendas([])).toMatchObject({ receita: 0, vendas: 0, ticketMedio: 0, dias: 0, receitaMediaDia: 0, primeiroDia: null, ultimoDia: null });
  });
});

describe("mixPorCanal", () => {
  it("ordem fixa ecommerce, loja_fisica", () => {
    const m = mixPorCanal(ds.vendas);
    expect(m.map((c) => c.canal)).toEqual(["ecommerce", "loja_fisica"]);
    expect(m[0]).toMatchObject({ receita: 890, vendas: 3, unidades: 6, ticketMedio: 296.67 });
    expect(m[1]).toMatchObject({ receita: 90, vendas: 2, unidades: 2, ticketMedio: 45 });
    expect(m[0].shareReceita).toBeCloseTo(890 / 980);
    expect(m[0].shareVendas).toBeCloseTo(0.6);
    expect(m[0].shareReceita + m[1].shareReceita).toBeCloseTo(1);
  });
  it("vazio devolve os dois canais zerados", () => {
    expect(mixPorCanal([]).map((c) => [c.canal, c.receita, c.shareReceita])).toEqual([
      ["ecommerce", 0, 0],
      ["loja_fisica", 0, 0],
    ]);
  });
});

describe("receitaDiaria", () => {
  const d = receitaDiaria(ds.vendas);
  it("30 pontos de calendário; dias sem venda = 0", () => {
    expect(d).toHaveLength(30);
    expect(d[0]).toEqual({ dia: "2025-12-13", receita: 230, vendas: 2, ecommerce: 180, loja_fisica: 50, mm7: null });
    expect(d[1].receita).toBe(110); // 14/12 00:00:00 não cai em 13/12
    expect(d[2]).toMatchObject({ dia: "2025-12-15", receita: 0, vendas: 0 });
    expect(Object.fromEntries(d.filter((p) => p.receita > 0).map((p) => [p.dia, p.receita]))).toEqual(ESPERADO.receitaPorDia);
  });
  it("MM7: null nos 6 primeiros dias; janela inclui dias zerados", () => {
    expect(d.slice(0, 6).every((p) => p.mm7 === null)).toBe(true);
    expect(d[6].mm7).toBe(round2(340 / 7)); // 13..19/12
    expect(d.find((p) => p.dia === "2025-12-24")!.mm7).toBe(round2(600 / 7));
    expect(d[29].mm7).toBe(round2(40 / 7));
  });
});

describe("categoria / produto / órfãos", () => {
  it("receitaPorCategoria: desc, 'Sem cadastro' sempre por último", () => {
    const c = receitaPorCategoria(ds.vendas, ds.produtos);
    expect(c.map((x) => [x.nome, x.receita])).toEqual([
      ["Casa", 600],
      ["Eletrônicos", 340],
      [SEM_CADASTRO, 40],
    ]);
    expect(c.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1);
  });
  it("'Sem cadastro' fica por último mesmo quando é a maior", () => {
    const vendas: Venda[] = [...ds.vendas, { ...ds.vendas[4], id_venda: "V9", quantidade: 100 }];
    const c = receitaPorCategoria(vendas, ds.produtos);
    expect(c.at(-1)!.nome).toBe(SEM_CADASTRO);
  });
  it("rankingProdutos agrupa por id_produto; órfão vira 'Sem cadastro (id)'", () => {
    const r = rankingProdutos(ds.vendas, ds.produtos);
    expect(r.map((p) => [p.id_produto, p.nome, p.categoria, p.receita])).toEqual([
      ["P3", "Luminária", "Casa", 600],
      ["P1", "Fone Bluetooth", "Eletrônicos", 290],
      ["P2", "Carregador USB-C", "Eletrônicos", 50],
      ["P999", `${SEM_CADASTRO} (P999)`, SEM_CADASTRO, 40],
    ]);
    expect(concentracaoTopN(r, 2)).toBeCloseTo(890 / 980);
    expect(topProdutos(ds.vendas, ds.produtos, 1).map((p) => p.id_produto)).toEqual(["P3"]);
  });
  it("produtos homônimos (ids diferentes) ficam separados e com rótulo único — QA-03.01", () => {
    const produtos = [
      ...ds.produtos,
      { ...ds.produtos[0], id_produto: "P1b", marca: "MarcaZ" }, // outro "Fone Bluetooth", outra marca
      { ...ds.produtos[0], id_produto: "P1c" }, // mesmo nome E mesma marca de P1
    ];
    const vendas: Venda[] = [
      ...ds.vendas,
      { ...ds.vendas[2], id_venda: "V7", id_produto: "P1b" },
      { ...ds.vendas[2], id_venda: "V8", id_produto: "P1c" },
    ];
    const r = rankingProdutos(vendas, produtos);
    const fones = r.filter((p) => p.nome === "Fone Bluetooth");
    expect(fones).toHaveLength(3);
    expect(new Set(fones.map((p) => p.rotulo)).size).toBe(3);
    expect(fones.find((p) => p.id_produto === "P1b")!.rotulo).toBe("Fone Bluetooth · MarcaZ");
    expect(fones.find((p) => p.id_produto === "P1c")!.rotulo).toBe("Fone Bluetooth · MarcaA (P1c)");
    expect(r.find((p) => p.id_produto === "P3")!.rotulo).toBe("Luminária"); // nome único: sem marca
  });
  it("produtosCadastradosVendidos não conta ids órfãos — QA-03.05", () => {
    expect(produtosCadastradosVendidos(rankingProdutos(ds.vendas, ds.produtos))).toBe(3);
  });
  it("vendasSemCadastro", () => {
    expect(vendasSemCadastro(ds.vendas, ds.produtos)).toEqual({ vendas: ESPERADO.vendasOrfas, receita: ESPERADO.receitaOrfa });
  });
});

describe("receitaPorDiaSemana", () => {
  const s = receitaPorDiaSemana(ds.vendas);
  it("ocorrências: 5 sáb/dom e 4 dos demais na janela de 30 dias", () => {
    expect(s.map((x) => x.ocorrencias)).toEqual([4, 4, 4, 4, 4, 5, 5]);
  });
  it("média = total ÷ ocorrências (inclui dias sem venda); vsMedia sobre a média diária de calendário", () => {
    const sab = s[5];
    const dom = s[6];
    const qua = s[2];
    expect(sab).toMatchObject({ dia: "Sáb", receita: 230, receitaMediaDia: 46 });
    expect(dom).toMatchObject({ dia: "Dom", receita: 150, receitaMediaDia: 30 });
    expect(qua).toMatchObject({ dia: "Qua", receita: 600, receitaMediaDia: 150 });
    expect(sab.vsMedia).toBeCloseTo(46 / (980 / 30) - 1);
    // média ponderada das médias = média diária geral
    expect(s.reduce((acc, x) => acc + x.receita, 0)).toBe(ESPERADO.receitaTotal);
  });
  // QA-03.06: janela < 7 dias deixa dias da semana com 0 ocorrências e média 0 (vsMedia = −100%),
  // que o index.tsx elegeria como "dia mais fraco".
  it("janela curta: dia sem ocorrência sai com média 0 e vsMedia −1 (comportamento atual)", () => {
    const curta = receitaPorDiaSemana(ds.vendas.slice(0, 2)); // só 13/12
    expect(curta[0]).toMatchObject({ dia: "Seg", ocorrencias: 0, receitaMediaDia: 0, vsMedia: -1 });
  });
  it("vazio", () => {
    expect(receitaPorDiaSemana([]).every((x) => x.ocorrencias === 0 && x.vsMedia === 0)).toBe(true);
  });
});

describe("festas e padrão semanal (QA-03.02/03.03/03.04)", () => {
  it("periodosFestas deriva do ano e recorta à janela", () => {
    expect(periodosFestas("2025-12-13", "2026-01-11")).toEqual([
      { nome: "Pré-Natal", de: "2025-12-13", ate: "2025-12-24" },
      { nome: "Natal → Ano-Novo", de: "2025-12-25", ate: "2026-01-01" },
      { nome: "Pós-festas", de: "2026-01-02", ate: "2026-01-11" },
    ]);
    expect(periodosFestas("2026-12-20", "2026-12-28").map((p) => [p.de, p.ate])).toEqual([
      ["2026-12-20", "2026-12-24"],
      ["2026-12-25", "2026-12-28"],
    ]);
    expect(periodosFestas("2026-01-05", "2026-02-10")).toEqual([]); // janela sem festas
    expect(periodosFestas(null, null)).toEqual([]);
  });
  it("diasFestivos: véspera, feriado e dia seguinte, só dentro da janela", () => {
    expect(diasFestivos("2025-12-13", "2026-01-11")).toEqual(["2025-12-24", "2025-12-25", "2025-12-26", "2025-12-31", "2026-01-01", "2026-01-02"]);
    expect(diasFestivos("2025-12-25", "2025-12-25")).toEqual(["2025-12-25"]);
  });
  it("receitaPorDiaSemana com exclusão: Qua perde 24/12 e vsMedia é relativo aos dias restantes", () => {
    const sem = receitaPorDiaSemana(ds.vendas, diasFestivos("2025-12-13", "2026-01-11"));
    const qua = sem[2];
    expect(qua).toMatchObject({ dia: "Qua", ocorrencias: 2, receita: 0 }); // 24/12 e 31/12 fora
    expect(sem.reduce((s, x) => s + x.ocorrencias, 0)).toBe(24);
    expect(sem[5].vsMedia).toBeCloseTo(46 / (380 / 24) - 1); // Sáb 230/5 vs (980−600)/24
  });
  it("padraoSemanal: só é robusto se o mesmo dia é o mais fraco com e sem festas e ≤ −5%", () => {
    const completo = receitaPorDiaSemana(ds.vendas);
    const semFestas = receitaPorDiaSemana(ds.vendas, diasFestivos("2025-12-13", "2026-01-11"));
    expect(padraoSemanal(completo, semFestas).robusto).toBe(true); // Seg (0) é o mais fraco nos dois
    // janela curta: dias sem ocorrência => nunca robusto e nunca "−100%"
    const curta = receitaPorDiaSemana(ds.vendas.slice(0, 2));
    const p = padraoSemanal(curta, curta);
    expect(p.robusto).toBe(false);
    expect(p.fraco!.dia).toBe("Sáb");
  });
  it("variabilidadeDiaria: CV populacional", () => {
    expect(variabilidadeDiaria([{ receita: 10, vendas: 1 }, { receita: 30, vendas: 1 }])).toEqual({ cvReceita: 0.5, cvVendas: 0 });
    expect(variabilidadeDiaria([])).toEqual({ cvReceita: 0, cvVendas: 0 });
  });
});

describe("efeitoFestas", () => {
  it("médias por período, dias de calendário", () => {
    const [pre, entre, pos] = efeitoFestas(ds.vendas);
    expect(pre).toMatchObject({ nome: "Pré-Natal", dias: 12, receita: 940, receitaMediaDia: 78.33, ticketMedio: 235 });
    expect(entre).toMatchObject({ dias: 8, receita: 0, receitaMediaDia: 0, ticketMedio: 0 });
    expect(pos).toMatchObject({ dias: 10, receita: 40, receitaMediaDia: 4, ticketMedio: 40 });
  });
  it("períodos cobrem a janela inteira sem sobreposição", () => {
    const dias = PERIODOS_FESTAS.flatMap((p) => diasDoCalendario([p.de, p.ate]));
    expect(dias).toHaveLength(30);
    expect(new Set(dias).size).toBe(30);
  });
  // QA-03.02 (corrigido): períodos derivados do ano da janela.
  it("períodos se adaptam ao ano da janela", () => {
    const anoSeguinte = ds.vendas.map((v) => ({
      ...v,
      data_venda: String(Number(v.data_venda.slice(0, 4)) + 1) + v.data_venda.slice(4),
    }));
    expect(efeitoFestas(anoSeguinte).every((p) => p.dias > 0)).toBe(true);
  });
});
