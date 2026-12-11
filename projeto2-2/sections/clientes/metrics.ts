// Métricas da seção Clientes & Comportamento. Dono: T4-clientes.
// Funções PURAS (sem I/O, sem React): recebem arrays do Dataset e devolvem números/arrays
// pequenos e serializáveis. Receita de uma venda = quantidade × preco_unitario.
// Datas: timestamps sem timezone → agrupar por dia com diaKey (nunca new Date() no ISO local).
import type { Cliente, Produto, Venda } from "@/lib/types";
import { diaKey } from "@/lib/format";

export const SEM_CADASTRO = "Sem cadastro";

export const receitaVenda = (v: Venda) => v.quantidade * v.preco_unitario;

/** Máximo/mínimo sem spread (seguro para arrays grandes). Vazio => 0. */
const maxOf = (xs: number[]) => (xs.length ? xs.reduce((m, x) => (x > m ? x : m), xs[0]) : 0);
const minOf = (xs: number[]) => (xs.length ? xs.reduce((m, x) => (x < m ? x : m), xs[0]) : 0);

/**
 * Pseudônimo LGPD (decisão do líder, QA-02.01): "Cliente " + id abreviado + iniciais.
 * As iniciais vêm PRONTAS do banco (coluna gerada clientes.iniciais; a chave pública não lê nome_cliente).
 * Ex.: ("cus_2b1b3e76151a", "A. P.") => "Cliente 2b1b3e · A. P."; iniciais vazias => "Cliente 2b1b3e".
 */
export function pseudonimo(idCliente: string, iniciais?: string | null): string {
  const idCurto = idCliente.replace(/^[a-z]+_/i, "").slice(0, 6);
  const ini = (iniciais ?? "").trim();
  return ini ? `Cliente ${idCurto} · ${ini}` : `Cliente ${idCurto}`;
}

/** Diferença em dias entre duas chaves "AAAA-MM-DD" (b − a), aritmética UTC sobre a chave — sem fuso. */
export function diasEntre(a: string, b: string): number {
  const toUtc = (k: string) => Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

export type ClienteResumo = {
  id_cliente: string;
  /** Pseudônimo (id abreviado + iniciais) — NUNCA o nome completo. "Sem cadastro" se o id não existe em clientes. */
  nome: string;
  /** true se id_cliente existe na tabela clientes (não depende do rótulo). */
  cadastrado: boolean;
  estado: string;
  safra: string; // ano de data_cadastro
  receita: number;
  receitaEcommerce: number;
  receitaLoja: number;
  compras: number; // nº de linhas de venda (1 linha = 1 venda)
  diasComCompra: number;
  categorias: number; // categorias distintas compradas (exclui "Sem cadastro")
  ultimaCompra: string; // diaKey
  recenciaDias: number; // dias da última compra até o fim da janela
};

/** Fim da janela de análise = dia da venda mais recente (diaKey). */
export function fimJanela(vendas: Venda[]): string {
  let max = "";
  for (const v of vendas) {
    const k = diaKey(v.data_venda);
    if (k > max) max = k;
  }
  return max;
}

/**
 * Uma linha por cliente cadastrado (clientes sem venda aparecem com zeros).
 * Vendas de id_cliente fora do cadastro entram com nome "Sem cadastro" (nunca descartadas).
 * Ordenado por receita desc.
 */
export function resumoPorCliente(clientes: Cliente[], vendas: Venda[], produtos: Produto[]): ClienteResumo[] {
  const catPorProduto = new Map(produtos.map((p) => [p.id_produto, p.categoria]));
  const fim = fimJanela(vendas);
  type Acc = ClienteResumo & { _dias: Set<string>; _cats: Set<string> };
  const map = new Map<string, Acc>();
  const novo = (id: string, c?: Cliente): Acc => ({
    id_cliente: id,
    nome: c ? pseudonimo(c.id_cliente, c.iniciais) : SEM_CADASTRO,
    cadastrado: !!c,
    estado: c?.estado ?? "—",
    safra: c ? c.data_cadastro.slice(0, 4) : "—",
    receita: 0,
    receitaEcommerce: 0,
    receitaLoja: 0,
    compras: 0,
    diasComCompra: 0,
    categorias: 0,
    ultimaCompra: "",
    recenciaDias: Number.NaN,
    _dias: new Set(),
    _cats: new Set(),
  });
  for (const c of clientes) map.set(c.id_cliente, novo(c.id_cliente, c));

  for (const v of vendas) {
    let acc = map.get(v.id_cliente);
    if (!acc) {
      acc = novo(v.id_cliente);
      map.set(v.id_cliente, acc);
    }
    const r = receitaVenda(v);
    acc.receita += r;
    if (v.canal_venda === "ecommerce") acc.receitaEcommerce += r;
    else acc.receitaLoja += r;
    acc.compras += 1;
    const k = diaKey(v.data_venda);
    acc._dias.add(k);
    if (k > acc.ultimaCompra) acc.ultimaCompra = k;
    const cat = catPorProduto.get(v.id_produto);
    if (cat) acc._cats.add(cat);
  }

  return [...map.values()]
    .map(({ _dias, _cats, ...r }) => ({
      ...r,
      diasComCompra: _dias.size,
      categorias: _cats.size,
      recenciaDias: r.ultimaCompra ? diasEntre(r.ultimaCompra, fim) : Number.NaN,
    }))
    .sort((a, b) => b.receita - a.receita);
}

/** Clientes com ≥1 compra na janela, e quantos compraram nos últimos `dias` dias (inclui o dia final). */
export function clientesAtivos(resumo: ClienteResumo[], dias = 7) {
  const comCompra = resumo.filter((r) => r.compras > 0);
  const cadastrados = resumo.filter((r) => r.cadastrado).length;
  const recentes = comCompra.filter((r) => r.recenciaDias < dias).length;
  return {
    ativos: comCompra.length,
    cadastrados,
    taxaAtivacao: cadastrados ? comCompra.length / cadastrados : 0,
    ativosRecentes: recentes,
    janelaRecenteDias: dias,
    recenciaMedia: media(comCompra.map((r) => r.recenciaDias)),
    recenciaMax: comCompra.reduce((m, r) => Math.max(m, r.recenciaDias), 0),
  };
}

function media(xs: number[]) {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
}

function mediana(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Receita por cliente ativo: média, mediana, extremos e razão maior/menor. */
export function receitaPorCliente(resumo: ClienteResumo[]) {
  const xs = resumo.filter((r) => r.compras > 0).map((r) => r.receita);
  const max = maxOf(xs);
  const min = minOf(xs);
  return { media: media(xs), mediana: mediana(xs), max, min, razaoMaxMin: min > 0 ? max / min : 0 };
}

/** Início da janela = dia da venda mais antiga (diaKey). */
export function inicioJanela(vendas: Venda[]): string {
  let min = "";
  for (const v of vendas) {
    const k = diaKey(v.data_venda);
    if (!min || k < min) min = k;
  }
  return min;
}

/**
 * Frequência: compras (linhas de venda) e dias distintos com compra, por cliente ativo.
 * diasJanela = dias de CALENDÁRIO da janela (1ª → última venda, inclusive) — QA-02.04.
 */
export function frequencia(resumo: ClienteResumo[], vendas: Venda[]) {
  const ativos = resumo.filter((r) => r.compras > 0);
  const ini = inicioJanela(vendas);
  const dias = ini ? diasEntre(ini, fimJanela(vendas)) + 1 : 0;
  const compras = ativos.map((r) => r.compras);
  return {
    comprasPorCliente: media(compras),
    minCompras: minOf(compras),
    maxCompras: maxOf(compras),
    diasComCompraMedio: media(ativos.map((r) => r.diasComCompra)),
    diasJanela: dias,
    categoriasMedias: media(ativos.map((r) => r.categorias)),
  };
}

export type PontoPareto = { rank: number; id_cliente: string; nome: string; receita: number; top: boolean; acumulado: number };

/** Ranking de clientes por receita + participação dos top N (concentração). */
export function concentracao(resumo: ClienteResumo[], topN = 10) {
  // ordena internamente (QA-02.05): não depende da ordem de entrada
  const ativos = resumo.filter((r) => r.receita > 0).sort((a, b) => b.receita - a.receita);
  const total = ativos.reduce((s, r) => s + r.receita, 0);
  let acc = 0;
  const ranking: PontoPareto[] = ativos.map((r, i) => {
    acc += r.receita;
    return { rank: i + 1, id_cliente: r.id_cliente, nome: r.nome, receita: r.receita, top: i < topN, acumulado: total ? acc / total : 0 };
  });
  const topReceita = ranking.slice(0, topN).reduce((s, p) => s + p.receita, 0);
  const shareTop = total ? topReceita / total : 0;
  const shareIgual = ativos.length ? Math.min(topN, ativos.length) / ativos.length : 0;
  // nº mínimo de clientes para chegar a 80% da receita
  const para80 = ranking.findIndex((p) => p.acumulado >= 0.8) + 1;
  return { ranking, topN, topReceita, shareTop, shareIgual, clientesPara80: para80, total, maiorShare: total && ranking[0] ? ranking[0].receita / total : 0 };
}

/**
 * Limiares documentados (kpis.md) para o adjetivo da narrativa, pela razão
 * shareTop ÷ shareIgual (participação dos top N ÷ participação numa divisão igual):
 *   < 1,5  => "pulverizada" · 1,5–2,0 => "moderada" · ≥ 2,0 => "concentrada".
 */
export const LIMIAR_PULVERIZADA = 1.5;
export const LIMIAR_CONCENTRADA = 2;
export type NivelConcentracao = "pulverizada" | "moderada" | "concentrada";
export function nivelConcentracao(shareTop: number, shareIgual: number): NivelConcentracao {
  if (shareIgual <= 0) return "pulverizada";
  const r = shareTop / shareIgual;
  return r < LIMIAR_PULVERIZADA ? "pulverizada" : r < LIMIAR_CONCENTRADA ? "moderada" : "concentrada";
}

export type GrupoCanal = "ambos" | "so_ecommerce" | "so_loja";
export const GRUPO_CANAL_LABEL: Record<GrupoCanal, string> = {
  ambos: "Ambos os canais",
  so_ecommerce: "Só e-commerce",
  so_loja: "Só loja física",
};

/** Comportamento omnicanal: grupos de clientes por canais usados + participação online no gasto de cada um. */
export function omnicanal(resumo: ClienteResumo[]) {
  const ativos = resumo.filter((r) => r.compras > 0);
  const grupos: Record<GrupoCanal, { clientes: number; receita: number }> = {
    ambos: { clientes: 0, receita: 0 },
    so_ecommerce: { clientes: 0, receita: 0 },
    so_loja: { clientes: 0, receita: 0 },
  };
  for (const r of ativos) {
    const g: GrupoCanal = r.receitaEcommerce > 0 && r.receitaLoja > 0 ? "ambos" : r.receitaEcommerce > 0 ? "so_ecommerce" : "so_loja";
    grupos[g].clientes += 1;
    grupos[g].receita += r.receita;
  }
  const shares = ativos.map((r) => (r.receita ? r.receitaEcommerce / r.receita : 0));
  // histograma da participação do e-commerce no gasto do cliente, faixas de 10 p.p.
  const faixas = Array.from({ length: 10 }, (_, i) => ({ faixa: `${i * 10}–${i * 10 + 10}%`, inicio: i / 10, clientes: 0 }));
  for (const s of shares) faixas[Math.min(9, Math.floor(s * 10))].clientes += 1;
  const totalEcom = ativos.reduce((s, r) => s + r.receitaEcommerce, 0);
  const total = ativos.reduce((s, r) => s + r.receita, 0);
  const entre60e90 = shares.filter((s) => s >= 0.6 && s < 0.9).length;
  return {
    grupos,
    shareAmbos: ativos.length ? grupos.ambos.clientes / ativos.length : 0,
    shareEcomMediana: mediana(shares),
    shareEcomGlobal: total ? totalEcom / total : 0,
    entre60e90,
    histograma: faixas.filter((f, i, arr) => {
      // corta faixas vazias nas pontas, mantém o miolo contínuo
      const first = arr.findIndex((x) => x.clientes > 0);
      const last = arr.length - 1 - [...arr].reverse().findIndex((x) => x.clientes > 0);
      return first >= 0 && i >= first && i <= last;
    }).map(({ faixa, clientes }) => ({ faixa, clientes })),
  };
}

export type LinhaEstado = { estado: string; clientes: number; receita: number; share: number; receitaPorCliente: number };

/** Distribuição geográfica: receita e clientes por estado (desc por receita). */
export function porEstado(resumo: ClienteResumo[]): LinhaEstado[] {
  const total = resumo.reduce((s, r) => s + r.receita, 0);
  const m = new Map<string, { clientes: number; receita: number }>();
  for (const r of resumo) {
    if (r.compras === 0) continue;
    const e = m.get(r.estado) ?? { clientes: 0, receita: 0 };
    e.clientes += 1;
    e.receita += r.receita;
    m.set(r.estado, e);
  }
  return [...m.entries()]
    .map(([estado, e]) => ({ estado, ...e, share: total ? e.receita / total : 0, receitaPorCliente: e.receita / e.clientes }))
    .sort((a, b) => b.receita - a.receita);
}

export type LinhaSafra = { safra: string; clientes: number; receita: number; receitaPorCliente: number };

/** Safra de cadastro (ano de data_cadastro) × gasto médio na janela. */
export function porSafra(resumo: ClienteResumo[]): LinhaSafra[] {
  const m = new Map<string, { clientes: number; receita: number }>();
  for (const r of resumo) {
    if (r.compras === 0 || !r.cadastrado) continue;
    const e = m.get(r.safra) ?? { clientes: 0, receita: 0 };
    e.clientes += 1;
    e.receita += r.receita;
    m.set(r.safra, e);
  }
  return [...m.entries()]
    .map(([safra, e]) => ({ safra, ...e, receitaPorCliente: e.receita / e.clientes }))
    .sort((a, b) => a.safra.localeCompare(b.safra));
}

/** Amplitude relativa (max/min − 1) de uma série de valores — "quão diferentes" são os grupos. */
export function amplitudeRelativa(xs: number[]): number {
  const v = xs.filter((x) => x > 0);
  if (!v.length) return 0;
  return maxOf(v) / minOf(v) - 1;
}

/** Categorias preferidas: em quantos clientes cada categoria é a nº 1 em receita. */
export function categoriaPreferida(vendas: Venda[], produtos: Produto[]): { categoria: string; clientes: number }[] {
  const catPorProduto = new Map(produtos.map((p) => [p.id_produto, p.categoria]));
  const porCli = new Map<string, Map<string, number>>();
  for (const v of vendas) {
    const cat = catPorProduto.get(v.id_produto) ?? SEM_CADASTRO;
    const m = porCli.get(v.id_cliente) ?? new Map<string, number>();
    m.set(cat, (m.get(cat) ?? 0) + receitaVenda(v));
    porCli.set(v.id_cliente, m);
  }
  const cont = new Map<string, number>();
  for (const m of porCli.values()) {
    const [top] = [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (top) cont.set(top[0], (cont.get(top[0]) ?? 0) + 1);
  }
  return [...cont.entries()].map(([categoria, clientes]) => ({ categoria, clientes })).sort((a, b) => b.clientes - a.clientes);
}
