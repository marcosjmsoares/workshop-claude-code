# Análise de Vendas

Projeto de análise de dados de um arquivo `vendas.csv`, com um painel interativo feito em [Streamlit](https://streamlit.io/).

## Estrutura

| Arquivo            | Descrição                                          |
| ------------------ | -------------------------------------------------- |
| `app.py`           | Painel Streamlit com a análise de vendas           |
| `gerar_dados.py`   | Gera um `vendas.csv` de exemplo (dados fictícios)  |
| `vendas.csv`       | Base de vendas usada pelo painel                   |
| `requirements.txt` | Dependências do projeto                            |

## Requisitos

- Python 3.10 ou superior

## Como usar

1. Instale as dependências:

   ```bash
   pip install -r requirements.txt
   ```

2. (Opcional) Gere os dados de exemplo. Isso sobrescreve o `vendas.csv` existente:

   ```bash
   python gerar_dados.py
   ```

3. Rode o painel:

   ```bash
   streamlit run app.py
   ```

4. Acesse no navegador: http://localhost:8501

Para parar o servidor, pressione `Ctrl+C` no terminal.

## Usando seus próprios dados

Substitua o `vendas.csv` por um arquivo com as seguintes colunas:

| Coluna           | Exemplo      |
| ---------------- | ------------ |
| `id_venda`       | `1`          |
| `data`           | `2025-01-15` |
| `produto`        | `Notebook`   |
| `categoria`      | `Eletrônicos`|
| `regiao`         | `Sudeste`    |
| `vendedor`       | `Ana`        |
| `quantidade`     | `2`          |
| `preco_unitario` | `3500.0`     |
| `total`          | `7000.0`     |

## O que o painel mostra

- **Filtros** por região e categoria (barra lateral)
- **Indicadores**: faturamento, número de vendas, ticket médio e itens vendidos
- **Gráficos**: faturamento por mês, por produto e por região
- **Ranking de vendedores** por faturamento
- **Dados brutos** filtrados
