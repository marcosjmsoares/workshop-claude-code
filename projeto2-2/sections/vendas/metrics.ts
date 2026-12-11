// Métricas da seção Vendas & Receita. Dono: T2-vendas.
// Funções PURAS: recebem arrays de lib/types.ts e devolvem números/arrays prontos para os gráficos.
// Sem I/O, sem React, sem new Date() para agrupar dias (timestamps sem timezone → diaKey).
import { diaKey } from "@/lib/format";
import type { Canal, Produto, Venda } from "@/lib/types";

export const SEM_CADASTRO = "Sem cadastro";

/** Receita de uma linha de venda = quantidade × preço praticado. */
export const receitaLinha = (v: Pick<Venda, "quantidade" | "preco_unitario">) => v.quantidade * v.preco_unitario;

/** Arredonda para centavos (evita 971883.0999999 em comparações/QA). */
export const round2 = (n: number) => Math.round(n * 100) / 100;

const safeDiv = (a: number, b: number) => (b === 0 ? 0 : a / b);

// ---------------------------------------------------------------------------
// KPIs principais
// ---------------------------------------------------------------------------

export type ResumoVendas = {
  receita: number; // Σ qtd × preco_unitario
  vendas: number; // count(id_venda)
  unidades: number; // Σ quantidade
  ticketMedio: number; // receita / vendas
  unidadesPorVenda: number; // unidades / vendas
  dias: number; // nº de dias de calendário entre a 1ª e a última venda (inclusive)
  receitaMediaDia: number; // receita / dias
  primeiroDia: string | null; // "YYYY-MM-DD"
  ultimoDia: string | null;
};

export function resumoVendas(vendas: Venda[]): ResumoVendas {
  let receita = 0;
  let unidades = 0;
  const dias = new Set<string>();
  for (const v of vendas) {
    receita += receitaLinha(v);
    unidades += v.quantidade;
    dias.add(diaKey(v.data_venda));
  }
  const ordenados = [...dias].sort();
  const nDias = diasDoCalendario(ordenados).length;
  return {
    receita: round2(receita),
    vendas: vendas.length,
    unidades,
    ticketMedio: round2(safeDiv(receita, vendas.length)),
    unidadesPorVenda: safeDiv(unidades, vendas.length),
    dias: nDias,
    receitaMediaDia: round2(safeDiv(receita, nDias)),
    primeiroDia: ordenados[0] ?? null,
    ultimoDia: ordenados[ordenados.length - 1] ?? null,
  };
}

// ---------------------------------------------------------------------------
// Canal
// ---------------------------------------------------------------------------

export type CanalResumo = {
  canal: Canal;
  receita: number;
  vendas: number;
  unidades: number;
  ticketMedio: number;
  shareReceita: number; // fração 0..1
  shareVendas: number; // fração 0..1
};

const CANAIS: Canal[] = ["ecommerce", "loja_fisica"];

/** Mix por canal, em ordem fixa (ecommerce, loja_fisica) — a cor segue a entidade. */
export function mixPorCanal(vendas: Venda[]): CanalResumo[] {
  const acc = new Map<Canal, { receita: number; vendas: number; unidades: number }>();
  for (const c of CANAIS) acc.set(c, { receita: 0, vendas: 0, unidades: 0 });
  let total = 0;
  for (const v of vendas) {
    const a = acc.get(v.canal_venda) ?? { receita: 0, vendas: 0, unidades: 0 };
    const r = receitaLinha(v);
    a.receita += r;
    a.vendas += 1;
    a.unidades += v.quantidade;
    acc.set(v.canal_venda, a);
    total += r;
  }
  return [...acc.entries()].map(([canal, a]) => ({
    canal,
    receita: round2(a.receita),
    vendas: a.vendas,
    unidades: a.unidades,
    ticketMedio: round2(safeDiv(a.receita, a.vendas)),
    shareReceita: safeDiv(a.receita, total),
    shareVendas: safeDiv(a.vendas, vendas.length),
  }));
}

// ---------------------------------------------------------------------------
// Série diária (+ média móvel 7 dias)
// ---------------------------------------------------------------------------

/** Soma 1 dia a "YYYY-MM-DD" (aritmética em UTC sobre as partes da string — sem fuso). */
export function proximoDia(dia: string): string {
  const [y, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** Todos os dias de calendário entre o primeiro e o último (inclusive) — dias sem venda entram com zero. */
export function diasDoCalendario(diasOrdenados: string[]): string[] {
  if (diasOrdenados.length === 0) return [];
  const fim = diasOrdenados[diasOrdenados.length - 1];
  const out: string[] = [];
  for (let d = diasOrdenados[0]; d <= fim; d = proximoDia(d)) out.push(d);
  return out;
}

export type PontoDiario = {
  dia: string; // "YYYY-MM-DD"
  receita: number;
  vendas: number;
  ecommerce: number;
  loja_fisica: number;
  mm7: number | null; // média móvel 7d da receita (null nos 6 primeiros dias)
};

export function receitaDiaria(vendas: Venda[], janela = 7): PontoDiario[] {
  const porDia = new Map<string, { receita: number; vendas: number; ecommerce: number; loja_fisica: number }>();
  for (const v of vendas) {
    const k = diaKey(v.data_venda);
    const a = porDia.get(k) ?? { receita: 0, vendas: 0, ecommerce: 0, loja_fisica: 0 };
    const r = receitaLinha(v);
    a.receita += r;
    a.vendas += 1;
    a[v.canal_venda] += r;
    porDia.set(k, a);
  }
  const dias = diasDoCalendario([...porDia.keys()].sort());
  const vazio = { receita: 0, vendas: 0, ecommerce: 0, loja_fisica: 0 };
  return dias.map((dia, i) => {
    const a = porDia.get(dia) ?? vazio;
    let mm7: number | null = null;
    if (i >= janela - 1) {
      let s = 0;
      for (let j = i - janela + 1; j <= i; j++) s += porDia.get(dias[j])?.receita ?? 0;
      mm7 = round2(s / janela);
    }
    return {
      dia,
      receita: round2(a.receita),
      vendas: a.vendas,
      ecommerce: round2(a.ecommerce),
      loja_fisica: round2(a.loja_fisica),
      mm7,
    };
  });
}

// ---------------------------------------------------------------------------
// Categoria e produto (com "Sem cadastro" para id_produto órfão — DECISOES #2)
// ---------------------------------------------------------------------------

export type ItemReceita = {
  nome: string;
  receita: number;
  vendas: number;
  unidades: number;
  share: number; // fração da receita total
};

function agrupar(vendas: Venda[], chave: (v: Venda) => string): ItemReceita[] {
  const m = new Map<string, { receita: number; vendas: number; unidades: number }>();
  let total = 0;
  for (const v of vendas) {
    const k = chave(v);
    const a = m.get(k) ?? { receita: 0, vendas: 0, unidades: 0 };
    const r = receitaLinha(v);
    a.receita += r;
    a.vendas += 1;
    a.unidades += v.quantidade;
    m.set(k, a);
    total += r;
  }
  return [...m.entries()]
    .map(([nome, a]) => ({ nome, receita: round2(a.receita), vendas: a.vendas, unidades: a.unidades, share: safeDiv(a.receita, total) }))
    .sort((a, b) => b.receita - a.receita);
}

/** Receita por categoria, desc. Vendas com id_produto inexistente caem em "Sem cadastro" (sempre por último). */
export function receitaPorCategoria(vendas: Venda[], produtos: Produto[]): ItemReceita[] {
  const cat = new Map(produtos.map((p) => [p.id_produto, p.categoria]));
  const itens = agrupar(vendas, (v) => cat.get(v.id_produto) ?? SEM_CADASTRO);
  return [...itens.filter((i) => i.nome !== SEM_CADASTRO), ...itens.filter((i) => i.nome === SEM_CADASTRO)];
}

export type ProdutoReceita = ItemReceita & {
  id_produto: string;
  categoria: string;
  marca: string | null;
  /** nome único para exibição: "Nome · Marca" quando o nome se repete no cadastro; "(id)" se ainda colidir */
  rotulo: string;
};

/**
 * Ranking de produtos por receita. Agrupa por id_produto (ids diferentes = SKUs diferentes, mesmo com nome igual);
 * órfãos ficam com nome/categoria "Sem cadastro". `rotulo` desambigua homônimos para gráficos e textos.
 */
export function rankingProdutos(vendas: Venda[], produtos: Produto[]): ProdutoReceita[] {
  const pm = new Map(produtos.map((p) => [p.id_produto, p]));
  const porNome = new Map<string, number>();
  const porNomeMarca = new Map<string, number>();
  const chaveNM = (p: Produto) => `${p.nome_produto}|${p.marca}`;
  for (const p of produtos) {
    porNome.set(p.nome_produto, (porNome.get(p.nome_produto) ?? 0) + 1);
    porNomeMarca.set(chaveNM(p), (porNomeMarca.get(chaveNM(p)) ?? 0) + 1);
  }
  return agrupar(vendas, (v) => v.id_produto).map((i) => {
    const p = pm.get(i.nome);
    const nome = p?.nome_produto ?? `${SEM_CADASTRO} (${i.nome})`;
    let rotulo = nome;
    if (p && (porNome.get(p.nome_produto) ?? 0) > 1) {
      rotulo = `${p.nome_produto} · ${p.marca}`;
      if ((porNomeMarca.get(chaveNM(p)) ?? 0) > 1) rotulo += ` (${p.id_produto})`;
    }
    return { ...i, id_produto: i.nome, nome, categoria: p?.categoria ?? SEM_CADASTRO, marca: p?.marca ?? null, rotulo };
  });
}

/** Nº de produtos CADASTRADOS com pelo menos uma venda (ids órfãos não contam como produto do catálogo). */
export function produtosCadastradosVendidos(ranking: ProdutoReceita[]): number {
  return ranking.filter((p) => p.categoria !== SEM_CADASTRO).length;
}

export function topProdutos(vendas: Venda[], produtos: Produto[], n = 10): ProdutoReceita[] {
  return rankingProdutos(vendas, produtos).slice(0, n);
}

/** Fração da receita concentrada nos N primeiros itens de um ranking já ordenado. */
export function concentracaoTopN(ranking: { share: number }[], n: number): number {
  return ranking.slice(0, n).reduce((s, i) => s + i.share, 0);
}

/** Receita e nº de vendas de produtos sem cadastro (órfãos). */
export function vendasSemCadastro(vendas: Venda[], produtos: Produto[]): { vendas: number; receita: number } {
  const ids = new Set(produtos.map((p) => p.id_produto));
  let n = 0;
  let r = 0;
  for (const v of vendas) {
    if (!ids.has(v.id_produto)) {
      n += 1;
      r += receitaLinha(v);
    }
  }
  return { vendas: n, receita: round2(r) };
}

// ---------------------------------------------------------------------------
// Dia da semana (normalizado pelo nº de ocorrências de cada dia na janela)
// ---------------------------------------------------------------------------

export const DIA_SEMANA_LABEL = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;

/** 0 = segunda … 6 = domingo, a partir de "YYYY-MM-DD" (Date.UTC sobre as partes — sem fuso). */
export function diaDaSemana(dia: string): number {
  const [y, m, d] = dia.slice(0, 10).split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
  return (dow + 6) % 7;
}

export type DiaSemanaResumo = {
  dia: (typeof DIA_SEMANA_LABEL)[number];
  ocorrencias: number; // quantos dias desse tipo existem na janela
  receita: number; // total
  receitaMediaDia: number; // receita / ocorrencias — o que deve ser comparado
  vsMedia: number; // fração vs receita média diária geral (ex.: -0.15)
};

/**
 * Receita por dia da semana. A janela de 30 dias tem 5 sábados/domingos e 4 dos demais,
 * então o total bruto engana; comparamos a MÉDIA por dia. `excluir` remove dias (ex.: festivos)
 * do cálculo; nesse caso vsMedia é relativo à média dos dias restantes.
 */
export function receitaPorDiaSemana(vendas: Venda[], excluir: readonly string[] = []): DiaSemanaResumo[] {
  const fora = new Set(excluir);
  const diaria = receitaDiaria(vendas).filter((p) => !fora.has(p.dia));
  const acc = DIA_SEMANA_LABEL.map(() => ({ receita: 0, ocorrencias: 0 }));
  let total = 0;
  for (const p of diaria) {
    const a = acc[diaDaSemana(p.dia)];
    a.receita += p.receita;
    a.ocorrencias += 1;
    total += p.receita;
  }
  const mediaGeral = safeDiv(total, diaria.length);
  return acc.map((a, i) => {
    const media = safeDiv(a.receita, a.ocorrencias);
    return {
      dia: DIA_SEMANA_LABEL[i],
      ocorrencias: a.ocorrencias,
      receita: round2(a.receita),
      receitaMediaDia: round2(media),
      vsMedia: mediaGeral === 0 ? 0 : media / mediaGeral - 1,
    };
  });
}

// ---------------------------------------------------------------------------
// Efeito Natal / Ano-Novo
// ---------------------------------------------------------------------------

export type Periodo = { nome: string; de: string; ate: string };

export const PERIODO_PRE = "Pré-Natal";
export const PERIODO_ENTRE = "Natal → Ano-Novo";
export const PERIODO_POS = "Pós-festas";

/**
 * Períodos (inclusive) da temporada de Natal/Ano-Novo que cruza a janela [primeiroDia, ultimoDia], derivados do ano dos dados:
 * Pré-Natal = início → AAAA-12-24; Natal → Ano-Novo = AAAA-12-25 → (AAAA+1)-01-01; Pós-festas = (AAAA+1)-01-02 → fim.
 * Recortados à janela; períodos vazios são omitidos. Sem temporada de festas na janela → [].
 */
export function periodosFestas(primeiroDia: string | null, ultimoDia: string | null): Periodo[] {
  if (!primeiroDia || !ultimoDia) return [];
  const ini = primeiroDia.slice(0, 10);
  const fim = ultimoDia.slice(0, 10);
  for (let ano = Number(ini.slice(0, 4)) - 1; ano <= Number(fim.slice(0, 4)); ano++) {
    const natal = `${ano}-12-25`;
    const anoNovo = `${ano + 1}-01-01`;
    if (natal > fim || anoNovo < ini) continue;
    return [
      { nome: PERIODO_PRE, de: ini, ate: `${ano}-12-24` },
      { nome: PERIODO_ENTRE, de: natal, ate: anoNovo },
      { nome: PERIODO_POS, de: `${ano + 1}-01-02`, ate: fim },
    ]
      .map((p) => ({ ...p, de: p.de < ini ? ini : p.de, ate: p.ate > fim ? fim : p.ate }))
      .filter((p) => p.de <= p.ate);
  }
  return [];
}

/** Referência/documentação: períodos da carga atual (13/12/2025 → 11/01/2026). O index deriva os períodos dos dados. */
export const PERIODOS_FESTAS: Periodo[] = periodosFestas("2025-12-13", "2026-01-11");

/**
 * Dias atípicos de festas dentro da janela: véspera, feriado e dia seguinte de Natal e de Ano-Novo
 * (24, 25, 26/12 · 31/12, 01/01, 02/01). O dia seguinte entra porque o efeito do feriado se espalha nele
 * (ex.: sextas 26/12 e 02/01 foram os dois piores dias úteis da janela).
 */
export function diasFestivos(primeiroDia: string | null, ultimoDia: string | null): string[] {
  if (!primeiroDia || !ultimoDia) return [];
  const ini = primeiroDia.slice(0, 10);
  const fim = ultimoDia.slice(0, 10);
  const out = new Set<string>();
  for (let ano = Number(ini.slice(0, 4)) - 1; ano <= Number(fim.slice(0, 4)); ano++) {
    for (const d of [`${ano}-12-24`, `${ano}-12-25`, `${ano}-12-26`, `${ano}-12-31`, `${ano + 1}-01-01`, `${ano + 1}-01-02`]) {
      if (d >= ini && d <= fim) out.add(d);
    }
  }
  return [...out].sort();
}

export type PadraoSemanal = {
  /** dia mais fraco/forte SEM os dias festivos (ignora dias da semana sem ocorrência) */
  fraco: DiaSemanaResumo | null;
  forte: DiaSemanaResumo | null;
  /**
   * true só se: sem festivos os 7 dias têm ocorrência; o mesmo dia é o mais fraco com e sem festivos;
   * e, sem festivos, ele fica ≤ −limiar vs a média.
   */
  robusto: boolean;
};

function extremos(xs: DiaSemanaResumo[]) {
  const v = xs.filter((x) => x.ocorrencias > 0);
  if (v.length === 0) return { fraco: null, forte: null };
  return {
    fraco: v.reduce((a, b) => (b.receitaMediaDia < a.receitaMediaDia ? b : a)),
    forte: v.reduce((a, b) => (b.receitaMediaDia > a.receitaMediaDia ? b : a)),
  };
}

/** Decide se existe um "dia mais fraco" que sobrevive à remoção dos dias de festas. */
export function padraoSemanal(completo: DiaSemanaResumo[], semFestas: DiaSemanaResumo[], limiar = 0.05): PadraoSemanal {
  const a = extremos(completo);
  const b = extremos(semFestas);
  const cobre = semFestas.length === 7 && semFestas.every((x) => x.ocorrencias > 0);
  const robusto = !!(cobre && a.fraco && b.fraco && a.fraco.dia === b.fraco.dia && b.fraco.vsMedia <= -limiar);
  return { fraco: b.fraco, forte: b.forte, robusto };
}

/** Coeficiente de variação (desvio-padrão populacional ÷ média) da receita e do nº de vendas por dia. */
export function variabilidadeDiaria(diaria: Pick<PontoDiario, "receita" | "vendas">[]): { cvReceita: number; cvVendas: number } {
  const cv = (xs: number[]) => {
    if (xs.length === 0) return 0;
    const m = xs.reduce((s, x) => s + x, 0) / xs.length;
    if (m === 0) return 0;
    return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length) / m;
  };
  return { cvReceita: cv(diaria.map((d) => d.receita)), cvVendas: cv(diaria.map((d) => d.vendas)) };
}

export type PeriodoResumo = Periodo & {
  dias: number;
  receita: number;
  receitaMediaDia: number;
  ticketMedio: number;
};

/** Receita média por dia em cada período (comparação justa entre janelas de tamanhos diferentes). */
export function efeitoFestas(vendas: Venda[], periodos?: Periodo[]): PeriodoResumo[] {
  const diaria = receitaDiaria(vendas);
  const ps = periodos ?? periodosFestas(diaria[0]?.dia ?? null, diaria[diaria.length - 1]?.dia ?? null);
  return ps.map((p) => {
    const pts = diaria.filter((d) => d.dia >= p.de && d.dia <= p.ate);
    const receita = pts.reduce((s, d) => s + d.receita, 0);
    const n = pts.reduce((s, d) => s + d.vendas, 0);
    return {
      ...p,
      dias: pts.length,
      receita: round2(receita),
      receitaMediaDia: round2(safeDiv(receita, pts.length)),
      ticketMedio: round2(safeDiv(receita, n)),
    };
  });
}

/** Variação relativa a/b − 1 (0 se b = 0). */
export const variacao = (a: number, b: number) => (b === 0 ? 0 : a / b - 1);
