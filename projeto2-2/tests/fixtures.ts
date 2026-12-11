// Fixtures determinísticas para testes de metrics.ts. Dono: T5 (QA).
// NÃO importa lib/data.ts nem lib/supabase.ts (eles importam "server-only", que lança fora do RSC).
//
// Casos de borda cobertos:
//  - V5 vende um id_produto ÓRFÃO ("P999", não existe em produtos) -> deve contar na receita total
//    e aparecer como "Sem cadastro" nas quebras por categoria/produto (DECISOES.md, problema 2).
//  - C1 compra nos DOIS canais (ecommerce + loja_fisica).
//  - C3 não tem compras; P4 não tem vendas.
//  - P3 não tem preço de concorrente (índice vs mercado indefinido -> não pode virar 0 nem NaN no gráfico).
//  - V1 praticado ABAIXO da tabela, V3 ACIMA, V2/V4 IGUAL.
//  - V2 às 23:59:59 e V3 às 00:00:00 do dia seguinte -> testa agrupamento por diaKey (sem timezone).
//  - V4 na véspera de Natal; V5 no último dia da janela (2026-01-11).
//  - Números chegam como number (lib/data.ts já normaliza numeric).
//  - clientes.iniciais é coluna gerada no banco (iniciais_nome); nome_cliente não é lido pelo app (LGPD).
import type { Cliente, Dataset, PrecoCompetidor, Produto, Venda } from "@/lib/types";

const clientes: Cliente[] = [
  { id_cliente: "C1", iniciais: "A. S.", estado: "SP", pais: "Brasil", data_cadastro: "2023-01-10T08:00:00" },
  { id_cliente: "C2", iniciais: "B. L.", estado: "RJ", pais: "Brasil", data_cadastro: "2024-06-01T12:00:00" },
  { id_cliente: "C3", iniciais: "C. D.", estado: "MG", pais: "Brasil", data_cadastro: "2025-10-17T09:00:00" },
  { id_cliente: "C4", iniciais: "D. R.", estado: "SP", pais: "Brasil", data_cadastro: "2022-10-02T10:00:00" },
];

const produtos: Produto[] = [
  { id_produto: "P1", nome_produto: "Fone Bluetooth", categoria: "Eletrônicos", marca: "MarcaA", preco_atual: 100, data_criacao: "2023-02-02T00:00:00" },
  { id_produto: "P2", nome_produto: "Carregador USB-C", categoria: "Eletrônicos", marca: "MarcaB", preco_atual: 50, data_criacao: "2024-03-03T00:00:00" },
  { id_produto: "P3", nome_produto: "Luminária", categoria: "Casa", marca: "MarcaA", preco_atual: 200, data_criacao: "2022-02-02T00:00:00" },
  { id_produto: "P4", nome_produto: "Tapete", categoria: "Casa", marca: "MarcaC", preco_atual: 80, data_criacao: "2025-12-28T00:00:00" },
];

const vendas: Venda[] = [
  // abaixo da tabela (90 < 100), C1 ecommerce
  { id_venda: "V1", data_venda: "2025-12-13T10:00:00", id_cliente: "C1", id_produto: "P1", canal_venda: "ecommerce", quantidade: 2, preco_unitario: 90 },
  // igual à tabela, C1 loja física, último segundo do dia
  { id_venda: "V2", data_venda: "2025-12-13T23:59:59", id_cliente: "C1", id_produto: "P2", canal_venda: "loja_fisica", quantidade: 1, preco_unitario: 50 },
  // ACIMA da tabela (110 > 100), primeiro segundo do dia seguinte
  { id_venda: "V3", data_venda: "2025-12-14T00:00:00", id_cliente: "C2", id_produto: "P1", canal_venda: "ecommerce", quantidade: 1, preco_unitario: 110 },
  // igual à tabela, produto sem concorrente, véspera de Natal
  { id_venda: "V4", data_venda: "2025-12-24T15:30:00", id_cliente: "C2", id_produto: "P3", canal_venda: "ecommerce", quantidade: 3, preco_unitario: 200 },
  // id_produto ÓRFÃO (não existe em produtos)
  { id_venda: "V5", data_venda: "2026-01-11T09:00:00", id_cliente: "C4", id_produto: "P999", canal_venda: "loja_fisica", quantidade: 1, preco_unitario: 40 },
];

const precoCompetidores: PrecoCompetidor[] = [
  { id: 1, id_produto: "P1", nome_concorrente: "Amazon", preco_concorrente: 110, data_coleta: "2026-01-11T00:00:00" },
  { id: 2, id_produto: "P1", nome_concorrente: "Magalu", preco_concorrente: 120, data_coleta: "2026-01-11T00:00:00" },
  { id: 3, id_produto: "P2", nome_concorrente: "Shopee", preco_concorrente: 40, data_coleta: "2026-01-11T00:00:00" },
  { id: 4, id_produto: "P2", nome_concorrente: "Mercado Livre", preco_concorrente: 50, data_coleta: "2026-01-11T00:00:00" },
  { id: 5, id_produto: "P4", nome_concorrente: "Amazon", preco_concorrente: 70, data_coleta: "2026-01-11T00:00:00" },
  // P3: sem concorrente
];

/** Devolve uma CÓPIA profunda — testes podem mutar à vontade sem vazar estado. */
export function makeDataset(): Dataset {
  return structuredClone({ clientes, produtos, vendas, precoCompetidores });
}

export const dataset: Readonly<Dataset> = makeDataset();

/**
 * Valores esperados calculados à mão pelas fórmulas de .team/DECISOES.md.
 * Receita = Σ quantidade × preco_unitario (inclui órfão).
 */
export const ESPERADO = {
  receitaTotal: 980, // 180 + 50 + 110 + 600 + 40
  pedidos: 5, // count(id_venda)
  unidades: 8, // 2+1+1+3+1
  ticketMedio: 196, // 980 / 5
  receitaPorCanal: { ecommerce: 890, loja_fisica: 90 },
  pedidosPorCanal: { ecommerce: 3, loja_fisica: 2 },
  receitaPorDia: { "2025-12-13": 230, "2025-12-14": 110, "2025-12-24": 600, "2026-01-11": 40 },
  receitaPorCategoria: { "Eletrônicos": 340, Casa: 600, "Sem cadastro": 40 },
  receitaOrfa: 40,
  vendasOrfas: 1,
  receitaPorCliente: { C1: 230, C2: 710, C4: 40 }, // C3 = 0 (sem compras)
  clientesCompradores: 3,
  clientesMultiCanal: ["C1"],
  // Pricing (só vendas com produto cadastrado; órfão não tem preco_atual)
  descontoConcedido: 20, // V1: 2 × (100 − 90); V3 acima da tabela NÃO gera desconto negativo
  receitaComCadastro: 940, // 980 − 40
  receitaATabela: 950, // 2×100 + 1×50 + 1×100 + 3×200
  capturaDePreco: 940 / 950, // ≈ 0,98947
  vendasAbaixoTabela: 1,
  vendasIgualTabela: 2,
  vendasAcimaTabela: 1,
  // Índice = preco_atual / média(preco_concorrente)
  indicePrecoMercado: { P1: 100 / 115, P2: 50 / 45, P4: 80 / 70 } as Record<string, number>, // P3 ausente
  produtosSemConcorrente: ["P3"],
} as const;
