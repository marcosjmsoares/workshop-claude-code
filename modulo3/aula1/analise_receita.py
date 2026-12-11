"""Análise da receita mensal a partir do banco loja.db."""

import sqlite3

import pandas as pd

CONSULTA = """
SELECT
    strftime('%Y-%m', data) AS mes,
    COUNT(*)                AS vendas,
    SUM(quantidade)         AS itens,
    SUM(total)              AS receita,
    AVG(total)              AS ticket_medio
FROM vendas
GROUP BY mes
ORDER BY mes
"""

with sqlite3.connect("loja.db") as conn:
    mensal = pd.read_sql(CONSULTA, conn, index_col="mes")
    por_categoria = pd.read_sql(
        """
        SELECT strftime('%Y-%m', data) AS mes, categoria, SUM(total) AS receita
        FROM vendas GROUP BY mes, categoria
        """,
        conn,
    ).pivot(index="mes", columns="categoria", values="receita")

mensal["variacao_%"] = mensal["receita"].pct_change() * 100
mensal["acumulado"] = mensal["receita"].cumsum()

pd.set_option("display.float_format", "{:,.2f}".format)
pd.set_option("display.width", 120)

print("=== RECEITA MENSAL ===")
print(mensal)

print("\n=== RECEITA MENSAL POR CATEGORIA ===")
print(por_categoria)

media = mensal["receita"].mean()
print("\n=== RESUMO ===")
print(f"Receita total:        R$ {mensal['receita'].sum():,.2f}")
print(f"Média mensal:         R$ {media:,.2f}")
print(
    f"Melhor mês:           {mensal['receita'].idxmax()} (R$ {mensal['receita'].max():,.2f})"
)
print(
    f"Pior mês:             {mensal['receita'].idxmin()} (R$ {mensal['receita'].min():,.2f})"
)
print(f"Desvio padrão:        R$ {mensal['receita'].std():,.2f}")
print(f"Meses acima da média: {', '.join(mensal.index[mensal['receita'] > media])}")
s1 = mensal["receita"].iloc[:6].sum()
s2 = mensal["receita"].iloc[6:].sum()
print(f"1º semestre:          R$ {s1:,.2f}")
print(f"2º semestre:          R$ {s2:,.2f} ({(s2 / s1 - 1) * 100:+.1f}%)")
