# Fase 0 — Verificação do ambiente e dos dados

Data: 2026-11-19. Fonte: `.team/DECISOES.md` + inspeção do esquema via MCP Supabase (somente leitura).

## Ambiente
- MCP Supabase conectado ao projeto `wcrkunjohyjtuujhgrrg` (schema `public`).
- `.env` na raiz com 9 variáveis (URL, chave pública, anon legada, 5 de conexão via session pooler).
  **Sem service role.** `.env` está no `.gitignore`.
- RLS habilitado nas 4 tabelas, **sem policies** (ver [02-fase1-decisoes.md](02-fase1-decisoes.md#segurança-e-rls)).

## Esquema

Todos os timestamps são `timestamp without time zone`.

### `clientes` — 50 linhas
| Coluna | Tipo | Notas |
|---|---|---|
| `id_cliente` | text | PK |
| `nome_cliente` | text | |
| `estado` | character (bpchar) | UF; 22 estados distintos |
| `pais` | text | 1 país (Brasil) |
| `data_cadastro` | timestamp | 2022-10-02 → 2025-10-17 |

### `produtos` — 215 linhas
| Coluna | Tipo | Notas |
|---|---|---|
| `id_produto` | text | PK |
| `nome_produto` | text | |
| `categoria` | text | 11 categorias |
| `marca` | text | 20 marcas |
| `preco_atual` | numeric | check ≥ 0; preço de tabela **hoje** |
| `data_criacao` | timestamp | 2022-02-02 → 2025-12-28 |

### `vendas` — 3.020 linhas
| Coluna | Tipo | Notas |
|---|---|---|
| `id_venda` | text | PK; uma linha = uma venda |
| `data_venda` | timestamp | **2025-12-13 → 2026-01-11 (30 dias)** |
| `id_cliente` | text | FK → `clientes.id_cliente` |
| `id_produto` | text | **sem FK** para `produtos` |
| `canal_venda` | text | check ∈ {`ecommerce`, `loja_fisica`}; 2.155 / 865 |
| `quantidade` | integer | check > 0; 1..5, média 1,43 |
| `preco_unitario` | numeric | check ≥ 0; preço praticado na venda |

Receita total no período: **R$ 971.883,10** (Σ quantidade × preco_unitario).

### `preco_competidores` — 728 linhas
| Coluna | Tipo | Notas |
|---|---|---|
| `id` | bigint | PK, identity always |
| `id_produto` | text | FK → `produtos.id_produto` |
| `nome_concorrente` | text | Amazon, Magalu, Mercado Livre, Shopee |
| `preco_concorrente` | numeric | check ≥ 0 |
| `data_coleta` | timestamp | **um único snapshot em 2026-01-11** |

Cobre os 215 produtos (nem todo produto tem os 4 concorrentes: 728 < 215 × 4).

## Volumes e períodos (resumo)

| Tabela | Linhas | Período |
|---|---|---|
| clientes | 50 | cadastro 2022-10-02 → 2025-10-17 |
| produtos | 215 | criação 2022-02-02 → 2025-12-28 |
| vendas | 3.020 | 2025-12-13 → 2026-01-11 |
| preco_competidores | 728 | snapshot 2026-01-11 |

## Problemas de dados conhecidos

1. **Sem coluna de custo** → margem bruta real é impossível; usa-se margem proxy.
2. **20 vendas (R$ 4.240,01) com `id_produto` inexistente em `produtos`** (não há FK). Entram na receita
   total; em quebras por categoria/produto aparecem como **"Sem cadastro"**.
3. **Não há id de pedido**: uma linha de venda = uma venda. "Pedidos" = `count(id_venda)`.
4. **`preco_atual` ≠ `preco_unitario`**: tabela de hoje vs. praticado. Praticado abaixo da tabela em
   1.159 vendas, igual em 1.705, acima em 136.
5. **Timestamps sem timezone**: agrupar por dia com `iso.slice(0,10)` (`diaKey` em `lib/format.ts`), nunca `new Date()`.
6. **Janela curta com sazonalidade**: 30 dias incluindo Natal e Ano-Novo — comparações semana a semana são distorcidas.
7. **Preços de concorrentes são um snapshot único**: não há série histórica de competitividade.
8. **Origem CSV**: decimais com vírgula e a 1ª linha de `preco_competidores.csv` com a linha inteira em
   `id_produto` — tratados no script de carga (`carga_dados.py`).
