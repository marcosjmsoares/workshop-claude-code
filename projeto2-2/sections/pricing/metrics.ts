// Métricas da seção Pricing & Margem. Dono: T3-pricing.
// Funções PURAS (sem I/O, sem React). Ver sections/pricing/kpis.md para definições.
//
// Regras de dados (ver .team/DECISOES.md):
// - Não existe custo no banco → "margem proxy" (captura de preço, desconto, índice vs mercado).
// - Vendas com id_produto órfão (sem cadastro) NÃO têm preco_atual → ficam fora destas
//   métricas e são reportadas à parte (`vendasOrfas`).
// - preco_competidores é um único snapshot (2026-01-11); preco_atual é o preço de hoje.

import type { Dataset, PrecoCompetidor, Produto, Venda } from "@/lib/types";

/** Tolerância para considerar índice = 1,00 (paridade exata com a média do mercado). */
export const EPS_PARIDADE = 1e-6;
/** Limiar de "exposição": preço de tabela X% acima do menor preço de mercado. */
export const LIMIAR_EXPOSICAO = 0.05;
/** Limiar de "oportunidade": preço de tabela X% abaixo da média do mercado. */
export const LIMIAR_OPORTUNIDADE = 0.03;
/** PREMISSA (não é dado): custo = 60% do preço de tabela. */
export const PREMISSA_CUSTO = 0.6;

export type Posicao = "abaixo" | "paridade" | "acima";

export type Mercado = { media: number; minimo: number; n: number };

export type ProdutoIndice = {
  id_produto: string;
  nome: string;
  categoria: string;
  preco_atual: number;
  mediaMercado: number;
  minMercado: number;
  /** preco_atual / média dos concorrentes */
  indice: number;
  /** preco_atual / menor preço de concorrente */
  indiceMin: number;
  posicao: Posicao;
};

export type VendaPrecificada = Venda & { produto: ProdutoIndice | null; preco_atual: number; categoria: string };

// ---------- blocos básicos ----------

export function posicaoDoIndice(indice: number): Posicao {
  if (Math.abs(indice - 1) <= EPS_PARIDADE) return "paridade";
  return indice < 1 ? "abaixo" : "acima";
}

/**
 * Preços de concorrente válidos e vigentes: descarta preco_concorrente <= 0 (linha a linha, sem
 * excluir o produto) e, se houver várias coletas do mesmo (produto, concorrente), fica só a mais
 * recente (data_coleta ISO sem timezone → comparação de string). Hoje há um único snapshot.
 */
export function precosVigentes(comp: PrecoCompetidor[]): PrecoCompetidor[] {
  const ult = new Map<string, PrecoCompetidor>();
  for (const c of comp) {
    if (!(c.preco_concorrente > 0)) continue;
    const k = `${c.id_produto}|${c.nome_concorrente}`;
    const atual = ult.get(k);
    if (!atual || c.data_coleta > atual.data_coleta) ult.set(k, c);
  }
  return [...ult.values()];
}

/** Média e mínimo de preço de concorrente por produto (só preços vigentes e > 0). */
export function mercadoPorProduto(comp: PrecoCompetidor[]): Map<string, Mercado> {
  const acc = new Map<string, { soma: number; min: number; n: number }>();
  for (const c of precosVigentes(comp)) {
    const a = acc.get(c.id_produto) ?? { soma: 0, min: Infinity, n: 0 };
    a.soma += c.preco_concorrente;
    a.min = Math.min(a.min, c.preco_concorrente);
    a.n += 1;
    acc.set(c.id_produto, a);
  }
  const out = new Map<string, Mercado>();
  for (const [id, a] of acc) out.set(id, { media: a.soma / a.n, minimo: a.min, n: a.n });
  return out;
}

/** Produtos com preço de mercado conhecido + índices. Produtos sem concorrente ficam de fora. */
export function produtosComIndice(produtos: Produto[], comp: PrecoCompetidor[]): ProdutoIndice[] {
  const mercado = mercadoPorProduto(comp);
  const out: ProdutoIndice[] = [];
  for (const p of produtos) {
    const m = mercado.get(p.id_produto);
    if (!m || m.media <= 0 || m.minimo <= 0) continue;
    const indice = p.preco_atual / m.media;
    out.push({
      id_produto: p.id_produto,
      nome: p.nome_produto,
      categoria: p.categoria,
      preco_atual: p.preco_atual,
      mediaMercado: m.media,
      minMercado: m.minimo,
      indice,
      indiceMin: p.preco_atual / m.minimo,
      posicao: posicaoDoIndice(indice),
    });
  }
  return out;
}

/** Separa vendas com produto cadastrado (têm preco_atual) das órfãs. */
export function separarVendas(
  vendas: Venda[],
  produtos: Produto[],
  indices: ProdutoIndice[],
): { casadas: VendaPrecificada[]; orfas: { n: number; receita: number } } {
  const prod = new Map(produtos.map((p) => [p.id_produto, p]));
  const idx = new Map(indices.map((p) => [p.id_produto, p]));
  const casadas: VendaPrecificada[] = [];
  let n = 0;
  let receita = 0;
  for (const v of vendas) {
    const p = prod.get(v.id_produto);
    if (!p) {
      n += 1;
      receita += v.quantidade * v.preco_unitario;
      continue;
    }
    casadas.push({ ...v, produto: idx.get(v.id_produto) ?? null, preco_atual: p.preco_atual, categoria: p.categoria });
  }
  return { casadas, orfas: { n, receita } };
}

const receitaDe = (v: Venda) => v.quantidade * v.preco_unitario;
const tabelaDe = (v: VendaPrecificada) => v.quantidade * v.preco_atual;
const descontoDe = (v: VendaPrecificada) => v.quantidade * Math.max(0, v.preco_atual - v.preco_unitario);

// ---------- KPIs ----------

/** Captura de preço = Σ(qtd × preco_unitario) / Σ(qtd × preco_atual). */
export function capturaDePreco(vendas: VendaPrecificada[]): number {
  let rec = 0;
  let tab = 0;
  for (const v of vendas) {
    rec += receitaDe(v);
    tab += tabelaDe(v);
  }
  return tab > 0 ? rec / tab : 0;
}

/** Captura de preço por canal. */
export function capturaPorCanal(vendas: VendaPrecificada[]): { canal: string; captura: number }[] {
  const canais = [...new Set(vendas.map((v) => v.canal_venda))].sort();
  return canais.map((canal) => ({ canal, captura: capturaDePreco(vendas.filter((v) => v.canal_venda === canal)) }));
}

/** Desconto concedido (R$) = Σ qtd × max(0, preco_atual − preco_unitario). */
export function descontoConcedido(vendas: VendaPrecificada[]): number {
  return vendas.reduce((s, v) => s + descontoDe(v), 0);
}

/** Prêmio (R$) = Σ qtd × max(0, preco_unitario − preco_atual) — vendas acima da tabela. */
export function premioAcimaDaTabela(vendas: VendaPrecificada[]): number {
  return vendas.reduce((s, v) => s + v.quantidade * Math.max(0, v.preco_unitario - v.preco_atual), 0);
}

/** Desconto concedido separado pela posição do produto vs média do mercado. */
export function descontoPorPosicao(vendas: VendaPrecificada[]): Record<Posicao, number> {
  const out: Record<Posicao, number> = { abaixo: 0, paridade: 0, acima: 0 };
  for (const v of vendas) if (v.produto) out[v.produto.posicao] += descontoDe(v);
  return out;
}

export type DescontoCategoriaRow = { categoria: string; abaixo: number; paridade: number; acima: number; total: number };

/** Desconto (R$) por categoria, empilhado pela posição vs mercado. Ordenado do maior para o menor. */
export function descontoPorCategoria(vendas: VendaPrecificada[]): DescontoCategoriaRow[] {
  const acc = new Map<string, DescontoCategoriaRow>();
  for (const v of vendas) {
    if (!v.produto) continue;
    const r = acc.get(v.categoria) ?? { categoria: v.categoria, abaixo: 0, paridade: 0, acima: 0, total: 0 };
    const d = descontoDe(v);
    r[v.produto.posicao] += d;
    r.total += d;
    acc.set(v.categoria, r);
  }
  return [...acc.values()].filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
}

/** Índice de preço vs mercado — média simples dos produtos. */
export function indiceMedio(indices: ProdutoIndice[]): number {
  return indices.length ? indices.reduce((s, p) => s + p.indice, 0) / indices.length : 0;
}

/** Índice de preço vs mercado ponderado pela receita (Σ receita × índice / Σ receita). */
export function indicePonderadoReceita(vendas: VendaPrecificada[]): number {
  let num = 0;
  let den = 0;
  for (const v of vendas) {
    if (!v.produto) continue;
    const r = receitaDe(v);
    num += r * v.produto.indice;
    den += r;
  }
  return den > 0 ? num / den : 0;
}

/** % de produtos com preco_atual > menor preço de concorrente. */
export function pctMaisCaroQueMinimo(indices: ProdutoIndice[]): number {
  return indices.length ? indices.filter((p) => p.preco_atual > p.minMercado).length / indices.length : 0;
}

/** Receita (R$) de produtos com preco_atual > (1 + limiar) × menor preço de mercado. */
export function receitaExposta(vendas: VendaPrecificada[], limiar = LIMIAR_EXPOSICAO): { receita: number; share: number } {
  let exp = 0;
  let tot = 0;
  for (const v of vendas) {
    if (!v.produto) continue;
    const r = receitaDe(v);
    tot += r;
    if (v.produto.indiceMin > 1 + limiar) exp += r;
  }
  return { receita: exp, share: tot > 0 ? exp / tot : 0 };
}

// ---------- quebras para gráficos ----------

export type PosicionamentoCategoria = {
  categoria: string;
  /** índice − 1 (fração: +0,03 = 3% mais caro que a média do mercado) */
  desvio: number;
  indice: number;
  produtos: number;
  /** receita dos produtos COM preço de concorrente (base da ponderação) */
  receita: number;
  /** receita total da categoria (inclui produtos sem preço de concorrente) */
  receitaTotal: number;
};

/**
 * Índice por categoria: ponderado pela receita quando há vendas; média simples dos produtos
 * quando a categoria não vendeu (receita = 0). Ordenado do mais caro ao mais barato.
 */
export function posicionamentoPorCategoria(indices: ProdutoIndice[], vendas: VendaPrecificada[]): PosicionamentoCategoria[] {
  const rec = new Map<string, { num: number; den: number }>();
  const total = new Map<string, number>();
  for (const v of vendas) {
    total.set(v.categoria, (total.get(v.categoria) ?? 0) + receitaDe(v));
    if (!v.produto) continue;
    const a = rec.get(v.categoria) ?? { num: 0, den: 0 };
    const r = receitaDe(v);
    a.num += r * v.produto.indice;
    a.den += r;
    rec.set(v.categoria, a);
  }
  const porCat = new Map<string, ProdutoIndice[]>();
  for (const p of indices) porCat.set(p.categoria, [...(porCat.get(p.categoria) ?? []), p]);
  const out: PosicionamentoCategoria[] = [];
  for (const [categoria, ps] of porCat) {
    const r = rec.get(categoria);
    const indice = r && r.den > 0 ? r.num / r.den : indiceMedio(ps);
    out.push({ categoria, indice, desvio: indice - 1, produtos: ps.length, receita: r?.den ?? 0, receitaTotal: total.get(categoria) ?? 0 });
  }
  return out.sort((a, b) => b.desvio - a.desvio);
}

export type FaixaIndice = { faixa: string; posicao: Posicao; produtos: number; produtosComVenda: number; receita: number };

const FAIXAS: { faixa: string; de: number; ate: number; posicao: Posicao }[] = [
  { faixa: "< −5%", de: -Infinity, ate: 0.95, posicao: "abaixo" },
  { faixa: "−5 a −2%", de: 0.95, ate: 0.98, posicao: "abaixo" },
  { faixa: "−2 a 0%", de: 0.98, ate: 1, posicao: "abaixo" },
  { faixa: "Paridade", de: 1, ate: 1, posicao: "paridade" },
  { faixa: "0 a +2%", de: 1, ate: 1.02, posicao: "acima" },
  { faixa: "+2 a +5%", de: 1.02, ate: 1.05, posicao: "acima" },
  { faixa: "+5 a +10%", de: 1.05, ate: 1.1, posicao: "acima" },
  { faixa: "> +10%", de: 1.1, ate: Infinity, posicao: "acima" },
];

/** Histograma de produtos por faixa de índice vs média do mercado. */
export function distribuicaoIndice(indices: ProdutoIndice[], vendas: VendaPrecificada[]): FaixaIndice[] {
  const recPorProduto = new Map<string, number>();
  for (const v of vendas) recPorProduto.set(v.id_produto, (recPorProduto.get(v.id_produto) ?? 0) + receitaDe(v));
  const out: FaixaIndice[] = FAIXAS.map((f) => ({ faixa: f.faixa, posicao: f.posicao, produtos: 0, produtosComVenda: 0, receita: 0 }));
  for (const p of indices) {
    const i = FAIXAS.findIndex((f) =>
      f.posicao === "paridade" ? p.posicao === "paridade" : p.posicao === f.posicao && p.indice >= f.de && p.indice < f.ate,
    );
    // índice exatamente em 0,98/0,95 etc. cai na faixa de cima (intervalo [de, ate)); acima de 1 com
    // tolerância de paridade é tratado pelo ramo "paridade".
    const k = i >= 0 ? i : p.indice < 1 ? 2 : 4;
    const r = recPorProduto.get(p.id_produto) ?? 0;
    out[k].produtos += 1;
    out[k].receita += r;
    if (r > 0) out[k].produtosComVenda += 1;
  }
  return out;
}

export type ConcorrenteRow = { concorrente: string; produtos: number; pctMaisCaro: number; indice: number };

/** Para cada concorrente: % dos produtos comparados em que nosso preço é maior, e índice médio. */
export function comparacaoConcorrentes(produtos: Produto[], comp: PrecoCompetidor[]): ConcorrenteRow[] {
  const preco = new Map(produtos.map((p) => [p.id_produto, p.preco_atual]));
  const acc = new Map<string, { n: number; caro: number; somaIdx: number }>();
  for (const c of precosVigentes(comp)) {
    const p = preco.get(c.id_produto);
    if (p === undefined) continue;
    const a = acc.get(c.nome_concorrente) ?? { n: 0, caro: 0, somaIdx: 0 };
    a.n += 1;
    if (p > c.preco_concorrente) a.caro += 1;
    a.somaIdx += p / c.preco_concorrente;
    acc.set(c.nome_concorrente, a);
  }
  return [...acc.entries()]
    .map(([concorrente, a]) => ({ concorrente, produtos: a.n, pctMaisCaro: a.caro / a.n, indice: a.somaIdx / a.n }))
    .sort((a, b) => a.concorrente.localeCompare(b.concorrente, "pt-BR"));
}

export type Oportunidade = {
  id_produto: string;
  nome: string;
  categoria: string;
  indice: number;
  unidades: number;
  receita: number;
  /** Σ qtd × (média do mercado − preco_atual): receita extra se a tabela estivesse na média do mercado. */
  ganhoPotencial: number;
};

/** Produtos vendidos com preço de tabela > limiar abaixo da média do mercado. Ordenado por ganho. */
export function oportunidades(vendas: VendaPrecificada[], limiar = LIMIAR_OPORTUNIDADE): Oportunidade[] {
  const acc = new Map<string, Oportunidade>();
  for (const v of vendas) {
    const p = v.produto;
    if (!p || p.indice >= 1 - limiar) continue;
    const o = acc.get(p.id_produto) ?? {
      id_produto: p.id_produto,
      nome: p.nome,
      categoria: p.categoria,
      indice: p.indice,
      unidades: 0,
      receita: 0,
      ganhoPotencial: 0,
    };
    o.unidades += v.quantidade;
    o.receita += receitaDe(v);
    o.ganhoPotencial += v.quantidade * (p.mediaMercado - p.preco_atual);
    acc.set(p.id_produto, o);
  }
  return [...acc.values()].sort((a, b) => b.ganhoPotencial - a.ganhoPotencial);
}

/** Produtos com índice acima de `limiarIndice` e quantas vendas tiveram (ex.: tênis a 2× o mercado). */
export function produtosMuitoAcima(indices: ProdutoIndice[], vendas: VendaPrecificada[], limiarIndice = 1.1) {
  const vendidos = new Set(vendas.map((v) => v.id_produto));
  const lista = indices.filter((p) => p.indice > limiarIndice);
  const categorias = [...new Set(lista.map((p) => p.categoria))].sort();
  return {
    produtos: lista.length,
    comVenda: lista.filter((p) => vendidos.has(p.id_produto)).length,
    categorias,
    indiceMedio: indiceMedio(lista),
  };
}

export type CenarioMargem = {
  premissaCusto: number;
  receita: number;
  receitaTabela: number;
  custo: number;
  margem: number;
  margemPct: number;
  margemSemDesconto: number;
  margemSemDescontoPct: number;
  desconto: number;
  /** desconto / margem que existiria sem desconto */
  descontoSobreMargem: number;
};

/**
 * Cenário ILUSTRATIVO de margem bruta com PREMISSA de custo = premissaCusto × preco_atual.
 * Não é dado: o banco não tem custo.
 */
export function cenarioMargem(vendas: VendaPrecificada[], premissaCusto = PREMISSA_CUSTO): CenarioMargem {
  const receita = vendas.reduce((s, v) => s + receitaDe(v), 0);
  const receitaTabela = vendas.reduce((s, v) => s + tabelaDe(v), 0);
  const desconto = descontoConcedido(vendas);
  const custo = premissaCusto * receitaTabela;
  const margem = receita - custo;
  const margemSemDesconto = margem + desconto;
  const receitaSemDesconto = receita + desconto;
  return {
    premissaCusto,
    receita,
    receitaTabela,
    custo,
    margem,
    margemPct: receita > 0 ? margem / receita : 0,
    margemSemDesconto,
    margemSemDescontoPct: receitaSemDesconto > 0 ? margemSemDesconto / receitaSemDesconto : 0,
    desconto,
    descontoSobreMargem: margemSemDesconto > 0 ? desconto / margemSemDesconto : 0,
  };
}

// ---------- agregado da seção ----------

export function computePricing(ds: Pick<Dataset, "produtos" | "vendas" | "precoCompetidores">) {
  const indices = produtosComIndice(ds.produtos, ds.precoCompetidores);
  const { casadas, orfas } = separarVendas(ds.vendas, ds.produtos, indices);
  const desconto = descontoConcedido(casadas);
  const porPosicao = descontoPorPosicao(casadas);
  const datasColeta = precosVigentes(ds.precoCompetidores).map((c) => c.data_coleta.slice(0, 10)).sort();
  const vendidos = new Set(casadas.map((v) => v.id_produto));
  const semVenda = indices.filter((p) => !vendidos.has(p.id_produto));
  return {
    captura: capturaDePreco(casadas),
    capturaPorCanal: capturaPorCanal(casadas),
    desconto,
    premio: premioAcimaDaTabela(casadas),
    descontoPorPosicao: porPosicao,
    shareDescontoAbaixo: desconto > 0 ? porPosicao.abaixo / desconto : 0,
    descontoPorCategoria: descontoPorCategoria(casadas),
    indiceMedio: indiceMedio(indices),
    /** média simples só dos produtos com venda (mostra o efeito de produtos parados, ex. Tênis) */
    indiceMedioComVenda: indiceMedio(indices.filter((p) => vendidos.has(p.id_produto))),
    produtosSemVenda: semVenda.length,
    indicePonderado: indicePonderadoReceita(casadas),
    pctMaisCaroQueMinimo: pctMaisCaroQueMinimo(indices),
    produtosComparados: indices.length,
    receitaExposta: receitaExposta(casadas),
    posicionamentoCategoria: posicionamentoPorCategoria(indices, casadas),
    distribuicao: distribuicaoIndice(indices, casadas),
    concorrentes: comparacaoConcorrentes(ds.produtos, ds.precoCompetidores),
    oportunidades: oportunidades(casadas),
    muitoAcima: produtosMuitoAcima(indices, casadas),
    cenario: cenarioMargem(casadas),
    vendasConsideradas: casadas.length,
    orfas,
    dataColeta: { de: datasColeta[0] ?? "", ate: datasColeta[datasColeta.length - 1] ?? "" },
  };
}

export type PricingMetrics = ReturnType<typeof computePricing>;
