# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project goal

Data-analysis project (Portuguese-language) over e-commerce data. The spec lives in `.llm/prd.md`. Summary:

- Produce a complete analysis of the 4 CSVs in `data/` and a final **HTML presentation** of the findings.
- **Do not load the raw data into the LLM context all at once.** Instead, write code that performs the joins between tables, computes the needed KPIs, and writes **smaller KPI output files**. The deeper analysis and the presentation are then built from those aggregated files.

## Running

```
python gerar_apresentacao.py
```

Requires Python 3.12 + pandas (no other Python deps). Writes `output/kpis/*.csv` + `resumo.json` (the small aggregated files to analyze instead of the raw data) and `output/apresentacao.html` (self-contained slides; Chart.js loaded from cdnjs). No test suite; sanity check is that `receita` sums in `por_canal`, `por_categoria`, `receita_diaria`, `clientes` all equal `resumo.receita_total`.

## Pipeline architecture

`gerar_apresentacao.py` → `src/carregar.py` → `src/kpis.py` → `src/apresentacao.py`

- `carregar.carregar()` returns a `Dados` dataclass: cleaned tables, `vendas_full` (vendas left-joined to produtos and clientes, with `receita = quantidade * preco_unitario`), and a `qualidade` dict of data-quality counts shown on the quality slide.
- `kpis.TABELAS` maps output name → function `(Dados) -> DataFrame`; each becomes `output/kpis/<name>.csv`. Add a KPI by adding a function there.
- `apresentacao.montar_slides()` builds a list of slide dicts (`titulo`, `bullets`, `cards`, `charts`, `tabela`). Insight bullets are computed from the KPI numbers, not hard-coded, so they stay correct if data changes. Chart specs (`type`: line/bar/doughnut/pareto, flags `horizontal`, `stacked`, `money`, `percent`) are serialized to JSON and rendered by one generic `build()` JS function in the same file.
- Presentation text is in Portuguese (pt-BR number formatting via `brl`/`pct`/`num` helpers).

## Data model (`data/`)

| File | Rows | Key columns |
|---|---|---|
| `Dados do ecommerce - clientes.csv` | ~50 | `id_cliente`, `nome_cliente`, `estado`, `pais`, `data_cadastro` |
| `Dados do ecommerce - produtos.csv` | ~215 | `id_produto`, `nome_produto`, `categoria`, `marca`, `preco_atual`, `data_criacao` |
| `Dados do ecommerce - vendas.csv` | ~3000 | `id_venda`, `data_venda`, `id_cliente`, `id_produto`, `canal_venda` (`ecommerce` / `loja_fisica`), `quantidade`, `preco_unitario` |
| `Dados do ecommerce - preco_competidores.csv` | ~730 | `id_produto`, `nome_concorrente`, `preco_concorrente`, `data_coleta` |

Joins: `vendas.id_cliente → clientes.id_cliente`, `vendas.id_produto → produtos.id_produto`, `preco_competidores.id_produto → produtos.id_produto`.

## Data quirks to handle when loading

- **Mixed decimal separators:** `produtos.preco_atual` uses a dot (`68.90`), while `vendas.preco_unitario` and `preco_competidores.preco_concorrente` use a quoted comma (`"64,79"`). Normalize before casting to float.
- **Malformed row in `preco_competidores.csv`:** at least one row has the whole record packed into the first field, separated by runs of spaces (e.g. `"prd_...        Mercado Livre        65,45        2026-01-11 ..."`). Detect and repair or drop it.
- Some customer names contain commas inside quotes (e.g. `"Srta, Amanda Sousa"`) — use a real CSV parser, not naive splitting.
- Timestamps are `YYYY-MM-DD HH:MM:SS`.
- File names contain spaces; quote paths in shell commands.
