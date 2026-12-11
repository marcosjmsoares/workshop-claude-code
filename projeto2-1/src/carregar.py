"""Leitura, limpeza e join dos CSVs de e-commerce."""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def _arquivo(nome: str) -> Path:
    return DATA_DIR / f"Dados do ecommerce - {nome}.csv"


def _decimal_br(serie: pd.Series) -> pd.Series:
    """Converte '64,79' (ou '64.79') para float."""
    return pd.to_numeric(serie.astype(str).str.strip().str.replace(",", ".", regex=False), errors="coerce")


@dataclass
class Dados:
    clientes: pd.DataFrame
    produtos: pd.DataFrame
    vendas: pd.DataFrame
    concorrentes: pd.DataFrame
    vendas_full: pd.DataFrame
    qualidade: dict = field(default_factory=dict)


def _reparar_concorrentes(df: pd.DataFrame) -> tuple[pd.DataFrame, int, int]:
    """Repara linhas com o registro inteiro empacotado no 1º campo (separado por espaços)."""
    reparadas = descartadas = 0
    mask = df["id_produto"].astype(str).str.contains(r"\s{2,}", regex=True)
    for idx in df.index[mask]:
        partes = re.split(r"\s{2,}", str(df.at[idx, "id_produto"]).strip())
        if len(partes) == 4:
            df.loc[idx, ["id_produto", "nome_concorrente", "preco_concorrente", "data_coleta"]] = partes
            reparadas += 1
        else:
            df = df.drop(idx)
            descartadas += 1
    return df, reparadas, descartadas


def carregar() -> Dados:
    clientes = pd.read_csv(_arquivo("clientes"), encoding="utf-8")
    produtos = pd.read_csv(_arquivo("produtos"), encoding="utf-8")
    vendas = pd.read_csv(_arquivo("vendas"), encoding="utf-8")
    conc = pd.read_csv(_arquivo("preco_competidores"), encoding="utf-8", dtype=str)

    clientes["data_cadastro"] = pd.to_datetime(clientes["data_cadastro"])
    produtos["data_criacao"] = pd.to_datetime(produtos["data_criacao"])
    produtos["preco_atual"] = _decimal_br(produtos["preco_atual"])

    vendas["data_venda"] = pd.to_datetime(vendas["data_venda"])
    vendas["preco_unitario"] = _decimal_br(vendas["preco_unitario"])
    vendas["quantidade"] = pd.to_numeric(vendas["quantidade"])
    vendas["receita"] = vendas["quantidade"] * vendas["preco_unitario"]

    conc, reparadas, descartadas = _reparar_concorrentes(conc)
    conc["preco_concorrente"] = _decimal_br(conc["preco_concorrente"])
    conc["data_coleta"] = pd.to_datetime(conc["data_coleta"])
    conc = conc.dropna(subset=["preco_concorrente"])

    vendas_full = (
        vendas.merge(produtos, on="id_produto", how="left")
        .merge(clientes, on="id_cliente", how="left")
    )
    orfas_prod = vendas_full["nome_produto"].isna()
    orfas_cli = vendas_full["nome_cliente"].isna()
    vendas_full["categoria"] = vendas_full["categoria"].fillna("Sem cadastro")
    vendas_full["marca"] = vendas_full["marca"].fillna("Sem cadastro")
    vendas_full["nome_produto"] = vendas_full["nome_produto"].fillna(vendas_full["id_produto"])
    vendas_full["estado"] = vendas_full["estado"].fillna("N/D")

    qualidade = {
        "linhas_vendas": int(len(vendas)),
        "linhas_produtos": int(len(produtos)),
        "linhas_clientes": int(len(clientes)),
        "linhas_concorrentes": int(len(conc)),
        "concorrentes_reparadas": reparadas,
        "concorrentes_descartadas": descartadas,
        "vendas_produto_sem_cadastro": int(orfas_prod.sum()),
        "receita_produto_sem_cadastro": float(vendas_full.loc[orfas_prod, "receita"].sum()),
        "produtos_sem_cadastro": int(vendas_full.loc[orfas_prod, "id_produto"].nunique()),
        "vendas_cliente_sem_cadastro": int(orfas_cli.sum()),
        "datas_coleta_concorrentes": sorted(conc["data_coleta"].dt.date.astype(str).unique().tolist()),
        "vendas_preco_nulo": int(vendas["preco_unitario"].isna().sum()),
    }
    return Dados(clientes, produtos, vendas, conc, vendas_full, qualidade)
