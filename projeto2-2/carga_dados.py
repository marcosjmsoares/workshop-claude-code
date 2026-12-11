"""Apaga os dados das 4 tabelas e recarrega a partir dos CSVs em data/.

Le a conexao do .env (SUPABASE_DB_HOST/PORT/NAME/USER, SUPABASE_PASSWORD).
Uso:  python carga_dados.py
"""
import csv
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

BASE = Path(__file__).parent
DATA = BASE / "data"
load_dotenv(BASE / ".env")


def num(s: str) -> str:
    """Converte decimal com virgula ("64,79") para ponto."""
    return s.replace(",", ".")


def ler(nome: str):
    with open(DATA / f"{nome}.csv", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


# Ordem respeita as chaves estrangeiras (pais antes dos filhos).
CARGAS = [
    ("clientes",
     ["id_cliente", "nome_cliente", "estado", "pais", "data_cadastro"],
     lambda r: (r["id_cliente"], r["nome_cliente"], r["estado"], r["pais"], r["data_cadastro"])),
    ("produtos",
     ["id_produto", "nome_produto", "categoria", "marca", "preco_atual", "data_criacao"],
     lambda r: (r["id_produto"], r["nome_produto"], r["categoria"], r["marca"],
                num(r["preco_atual"]), r["data_criacao"])),
    ("vendas",
     ["id_venda", "data_venda", "id_cliente", "id_produto", "canal_venda", "quantidade", "preco_unitario"],
     lambda r: (r["id_venda"], r["data_venda"], r["id_cliente"], r["id_produto"],
                r["canal_venda"], int(r["quantidade"]), num(r["preco_unitario"]))),
    # A 1a linha do CSV traz a linha inteira em id_produto: usa so o primeiro token.
    ("preco_competidores",
     ["id_produto", "nome_concorrente", "preco_concorrente", "data_coleta"],
     lambda r: (r["id_produto"].split()[0], r["nome_concorrente"],
                num(r["preco_concorrente"]), r["data_coleta"])),
]

conexao = dict(
    host=os.environ["SUPABASE_DB_HOST"],
    port=os.environ["SUPABASE_DB_PORT"],
    dbname=os.environ["SUPABASE_DB_NAME"],
    user=os.environ["SUPABASE_DB_USER"],
    password=os.environ["SUPABASE_PASSWORD"],
    sslmode="require",
)

# Uma unica transacao: se algo falhar, nada e apagado.
with psycopg.connect(**conexao) as conn, conn.cursor() as cur:
    cur.execute("truncate public.preco_competidores, public.vendas, "
                "public.produtos, public.clientes")  # sem restart identity: compatível com a role carga_dados
    print("Tabelas esvaziadas.")
    for tabela, colunas, conv in CARGAS:
        linhas = [conv(r) for r in ler(tabela)]
        with cur.copy(f"copy public.{tabela} ({', '.join(colunas)}) from stdin") as cp:
            for linha in linhas:
                cp.write_row(linha)
        cur.execute(f"select count(*) from public.{tabela}")
        print(f"{tabela}: {len(linhas)} lidas do CSV, {cur.fetchone()[0]} no banco")
