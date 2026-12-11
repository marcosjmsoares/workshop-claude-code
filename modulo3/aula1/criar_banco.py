"""Cria o banco SQLite loja.db a partir do vendas.csv."""

import sqlite3

import pandas as pd

df = pd.read_csv("vendas.csv")

with sqlite3.connect("loja.db") as conn:
    df.to_sql("vendas", conn, if_exists="replace", index=False)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_vendas_data ON vendas (data)")
    total = conn.execute("SELECT COUNT(*) FROM vendas").fetchone()[0]

print(f"loja.db criado com {total} vendas na tabela 'vendas'")
