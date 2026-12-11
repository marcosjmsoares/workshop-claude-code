// Tipos das 4 tabelas do Supabase (schema public). Dono: líder.
// Colunas numeric podem chegar do PostgREST como string; lib/data.ts normaliza tudo para number.

export type Cliente = {
  id_cliente: string;
  /** Iniciais calculadas no banco (coluna gerada). nome_cliente NÃO é legível pela chave pública (LGPD). */
  iniciais: string;
  estado: string;
  pais: string;
  data_cadastro: string; // ISO timestamp, sem timezone
};

export type Produto = {
  id_produto: string;
  nome_produto: string;
  categoria: string;
  marca: string;
  preco_atual: number;
  data_criacao: string;
};

export type Canal = "ecommerce" | "loja_fisica";

export type Venda = {
  id_venda: string;
  data_venda: string;
  id_cliente: string;
  id_produto: string; // ATENÇÃO: 20 ids não existem em produtos (sem FK). Ver .team/DECISOES.md
  canal_venda: Canal;
  quantidade: number;
  preco_unitario: number;
};

export type PrecoCompetidor = {
  id: number;
  id_produto: string;
  nome_concorrente: string;
  preco_concorrente: number;
  data_coleta: string;
};

export type Dataset = {
  clientes: Cliente[];
  produtos: Produto[];
  vendas: Venda[];
  precoCompetidores: PrecoCompetidor[];
};
