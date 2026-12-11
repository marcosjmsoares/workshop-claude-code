// Garante que a fixture é coerente com os valores ESPERADO (evita testar métricas contra fixture errada).
import { describe, expect, it } from "vitest";
import { diaKey } from "@/lib/format";
import { ESPERADO, dataset, makeDataset } from "./fixtures";

const receita = (v: { quantidade: number; preco_unitario: number }) => v.quantidade * v.preco_unitario;

describe("fixtures", () => {
  const ids = new Set(dataset.produtos.map((p) => p.id_produto));
  const prod = new Map(dataset.produtos.map((p) => [p.id_produto, p]));

  it("totais batem", () => {
    expect(dataset.vendas.reduce((s, v) => s + receita(v), 0)).toBe(ESPERADO.receitaTotal);
    expect(dataset.vendas.length).toBe(ESPERADO.pedidos);
    expect(dataset.vendas.reduce((s, v) => s + v.quantidade, 0)).toBe(ESPERADO.unidades);
  });

  it("tem venda órfã", () => {
    const orfas = dataset.vendas.filter((v) => !ids.has(v.id_produto));
    expect(orfas.length).toBe(ESPERADO.vendasOrfas);
    expect(orfas.reduce((s, v) => s + receita(v), 0)).toBe(ESPERADO.receitaOrfa);
  });

  it("receita por dia usa diaKey", () => {
    const porDia: Record<string, number> = {};
    for (const v of dataset.vendas) porDia[diaKey(v.data_venda)] = (porDia[diaKey(v.data_venda)] ?? 0) + receita(v);
    expect(porDia).toEqual(ESPERADO.receitaPorDia);
  });

  it("cliente multicanal e produto sem concorrente", () => {
    const canais = new Map<string, Set<string>>();
    for (const v of dataset.vendas) canais.set(v.id_cliente, (canais.get(v.id_cliente) ?? new Set()).add(v.canal_venda));
    expect([...canais].filter(([, s]) => s.size === 2).map(([c]) => c)).toEqual(ESPERADO.clientesMultiCanal);
    const comConc = new Set(dataset.precoCompetidores.map((c) => c.id_produto));
    expect(dataset.produtos.filter((p) => !comConc.has(p.id_produto)).map((p) => p.id_produto)).toEqual(ESPERADO.produtosSemConcorrente);
  });

  it("praticado abaixo / igual / acima da tabela", () => {
    const cad = dataset.vendas.filter((v) => ids.has(v.id_produto));
    const cmp = cad.map((v) => Math.sign(v.preco_unitario - prod.get(v.id_produto)!.preco_atual));
    expect(cmp.filter((x) => x < 0).length).toBe(ESPERADO.vendasAbaixoTabela);
    expect(cmp.filter((x) => x === 0).length).toBe(ESPERADO.vendasIgualTabela);
    expect(cmp.filter((x) => x > 0).length).toBe(ESPERADO.vendasAcimaTabela);
    const tabela = cad.reduce((s, v) => s + v.quantidade * prod.get(v.id_produto)!.preco_atual, 0);
    expect(tabela).toBe(ESPERADO.receitaATabela);
  });

  it("makeDataset devolve cópia independente", () => {
    const a = makeDataset();
    a.vendas.pop();
    expect(makeDataset().vendas.length).toBe(ESPERADO.pedidos);
  });
});
