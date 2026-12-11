"""Carrega data/vendas.csv e data/preco_competidores.csv no Supabase.

Le a conexao do .env (SUPABASE_DB_HOST/PORT/NAME/USER, SUPABASE_PASSWORD).
Uso:  python load_vendas_competidores.py
"""
import csv
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

DATA = Path(__file__).parent / "data"


def num(s: str) -> str:
    return s.replace(",", ".")


def read(name: str):
    with open(DATA / f"{name}.csv", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


vendas = [
    (r["id_venda"], r["data_venda"], r["id_cliente"], r["id_produto"],
     r["canal_venda"], int(r["quantidade"]), num(r["preco_unitario"]))
    for r in read("vendas")
]

# A 1a linha tem a linha inteira dentro de id_produto: fica so com o primeiro token.
competidores = [
    (r["id_produto"].split()[0], r["nome_concorrente"],
     num(r["preco_concorrente"]), r["data_coleta"])
    for r in read("preco_competidores")
]

conn_args = dict(
    host=os.environ["SUPABASE_DB_HOST"],
    port=os.environ["SUPABASE_DB_PORT"],
    dbname=os.environ["SUPABASE_DB_NAME"],
    user=os.environ["SUPABASE_DB_USER"],
    password=os.environ["SUPABASE_PASSWORD"],  # sem necessidade de percent-encode
    sslmode="require",
)

with psycopg.connect(**conn_args) as conn, conn.cursor() as cur:
    with cur.copy("copy public.vendas (id_venda, data_venda, id_cliente, id_produto,"
                  " canal_venda, quantidade, preco_unitario) from stdin") as cp:
        for row in vendas:
            cp.write_row(row)
    with cur.copy("copy public.preco_competidores (id_produto, nome_concorrente,"
                  " preco_concorrente, data_coleta) from stdin") as cp:
        for row in competidores:
            cp.write_row(row)
    cur.execute("select (select count(*) from public.vendas), "
                "(select count(*) from public.preco_competidores)")
    print("vendas=%s preco_competidores=%s" % cur.fetchone())
