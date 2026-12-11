import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { fetchAll } from "./supabase";
import type { Cliente, Dataset, PrecoCompetidor, Produto, Venda } from "./types";

// Camada de dados compartilhada. Dono: líder.
// - unstable_cache: snapshot reaproveitado ENTRE requests por 5 min (QA-01.07).
// - React cache(): uma leitura por request, mesmo com as 3 seções renderizando em paralelo.
// Agregações ficam em sections/<secao>/metrics.ts (funções puras, que importam só @/lib/types).

export const REVALIDATE_SECONDS = 300;

async function loadDataset(): Promise<Dataset> {
  const [clientes, produtos, vendas, precoCompetidores] = await Promise.all([
    fetchAll<Cliente>("clientes", "id_cliente,iniciais,estado,pais,data_cadastro", "id_cliente"),
    fetchAll<Produto>("produtos", "id_produto,nome_produto,categoria,marca,preco_atual,data_criacao", "id_produto"),
    fetchAll<Venda>("vendas", "id_venda,data_venda,id_cliente,id_produto,canal_venda,quantidade,preco_unitario", "id_venda"),
    fetchAll<PrecoCompetidor>("preco_competidores", "id,id_produto,nome_concorrente,preco_concorrente,data_coleta", "id"),
  ]);

  // Nenhuma tabela pode vir vazia: isso indica RLS/policy ausente, não "zero vendas" (QA-01.06).
  const vazias = Object.entries({ clientes, produtos, vendas, preco_competidores: precoCompetidores })
    .filter(([, rows]) => rows.length === 0)
    .map(([nome]) => nome);
  if (vazias.length) {
    throw new Error(
      `Supabase retornou 0 linhas em: ${vazias.join(", ")}. Verifique as policies de SELECT ` +
        "(supabase/migrations/20261119000000_dashboard_read_only_policies.sql).",
    );
  }

  // numeric pode chegar como string dependendo da precisão — normaliza para number.
  return {
    clientes,
    produtos: produtos.map((p) => ({ ...p, preco_atual: Number(p.preco_atual) })),
    vendas: vendas.map((v) => ({ ...v, quantidade: Number(v.quantidade), preco_unitario: Number(v.preco_unitario) })),
    precoCompetidores: precoCompetidores.map((c) => ({ ...c, preco_concorrente: Number(c.preco_concorrente) })),
  };
}

const loadCached = unstable_cache(loadDataset, ["dataset-v2"], { revalidate: REVALIDATE_SECONDS });

export const getDataset = cache(loadCached);
