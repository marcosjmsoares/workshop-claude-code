"""Cálculo dos KPIs a partir dos dados já limpos e cruzados."""
from __future__ import annotations

import pandas as pd

from .carregar import Dados

DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]
FAIXAS_HORA = [(0, 6, "Madrugada (0-6h)"), (6, 12, "Manhã (6-12h)"), (12, 18, "Tarde (12-18h)"), (18, 24, "Noite (18-24h)")]


def _agg_vendas(df: pd.DataFrame, chave) -> pd.DataFrame:
    g = df.groupby(chave, dropna=False).agg(
        receita=("receita", "sum"),
        pedidos=("id_venda", "nunique"),
        unidades=("quantidade", "sum"),
    )
    g["ticket_medio"] = g["receita"] / g["pedidos"]
    g["pct_receita"] = g["receita"] / df["receita"].sum() * 100
    return g.sort_values("receita", ascending=False).reset_index()


def resumo(d: Dados) -> dict:
    v = d.vendas_full
    return {
        "receita_total": float(v["receita"].sum()),
        "pedidos": int(v["id_venda"].nunique()),
        "unidades": int(v["quantidade"].sum()),
        "ticket_medio": float(v["receita"].sum() / v["id_venda"].nunique()),
        "itens_por_pedido": float(v["quantidade"].mean()),
        "clientes_ativos": int(v["id_cliente"].nunique()),
        "clientes_cadastrados": int(len(d.clientes)),
        "produtos_vendidos": int(v["id_produto"].nunique()),
        "produtos_cadastrados": int(len(d.produtos)),
        "periodo_inicio": v["data_venda"].min().strftime("%Y-%m-%d"),
        "periodo_fim": v["data_venda"].max().strftime("%Y-%m-%d"),
        "dias": int(v["data_venda"].dt.normalize().nunique()),
        "qualidade": d.qualidade,
    }


def receita_diaria(d: Dados) -> pd.DataFrame:
    v = d.vendas_full.assign(dia=d.vendas_full["data_venda"].dt.date.astype(str))
    t = v.pivot_table(index="dia", columns="canal_venda", values="receita", aggfunc="sum", fill_value=0)
    t["total"] = t.sum(axis=1)
    t["pedidos"] = v.groupby("dia")["id_venda"].nunique()
    return t.reset_index()


def por_canal(d: Dados) -> pd.DataFrame:
    return _agg_vendas(d.vendas_full, "canal_venda")


def por_categoria(d: Dados) -> pd.DataFrame:
    v = d.vendas_full
    g = _agg_vendas(v, "categoria")
    canal = v.pivot_table(index="categoria", columns="canal_venda", values="receita", aggfunc="sum", fill_value=0)
    canal.columns = [f"receita_{c}" for c in canal.columns]
    g = g.merge(canal.reset_index(), on="categoria", how="left")
    # categorias cadastradas sem nenhuma venda
    sem_venda = sorted(set(d.produtos["categoria"]) - set(v["categoria"]))
    if sem_venda:
        extra = pd.DataFrame({"categoria": sem_venda}).assign(
            **{c: 0.0 for c in g.columns if c != "categoria"}
        )
        g = pd.concat([g, extra], ignore_index=True)
    return g


def top_produtos(d: Dados, n: int = 10) -> pd.DataFrame:
    g = _agg_vendas(d.vendas_full, ["id_produto", "nome_produto", "categoria", "marca"])
    top_rec = g.nlargest(n, "receita").assign(ranking="receita")
    top_uni = g.nlargest(n, "unidades").assign(ranking="unidades")
    return pd.concat([top_rec, top_uni], ignore_index=True)


def por_marca(d: Dados) -> pd.DataFrame:
    return _agg_vendas(d.vendas_full, "marca")


def por_estado(d: Dados) -> pd.DataFrame:
    v = d.vendas_full
    g = _agg_vendas(v, "estado")
    g["clientes"] = g["estado"].map(v.groupby("estado")["id_cliente"].nunique())
    g["receita_por_cliente"] = g["receita"] / g["clientes"]
    return g


def clientes(d: Dados) -> pd.DataFrame:
    v = d.vendas_full
    ref = v["data_venda"].max()
    g = v.groupby(["id_cliente", "nome_cliente", "estado"]).agg(
        receita=("receita", "sum"),
        pedidos=("id_venda", "nunique"),
        ultima_compra=("data_venda", "max"),
        canais=("canal_venda", "nunique"),
    )
    g["ticket_medio"] = g["receita"] / g["pedidos"]
    g["recencia_dias"] = (ref - g["ultima_compra"]).dt.days
    g = g.sort_values("receita", ascending=False).reset_index()
    g["pct_receita"] = g["receita"] / g["receita"].sum() * 100
    g["pct_acumulado"] = g["pct_receita"].cumsum()
    g["classe_abc"] = pd.cut(g["pct_acumulado"], [0, 80, 95, 100.0001], labels=["A", "B", "C"]).astype(str)
    g["ultima_compra"] = g["ultima_compra"].dt.strftime("%Y-%m-%d")
    return g


def dia_semana_hora(d: Dados) -> pd.DataFrame:
    v = d.vendas_full
    dow = v["data_venda"].dt.dayofweek.map(dict(enumerate(DIAS_SEMANA)))
    hora = v["data_venda"].dt.hour
    faixa = pd.Series("", index=v.index)
    for ini, fim, nome in FAIXAS_HORA:
        faixa[(hora >= ini) & (hora < fim)] = nome
    t = v.assign(dia_semana=dow, faixa_hora=faixa).pivot_table(
        index="dia_semana", columns="faixa_hora", values="receita", aggfunc="sum", fill_value=0
    )
    t = t.reindex(DIAS_SEMANA).fillna(0)[[f[2] for f in FAIXAS_HORA]]
    t["total"] = t.sum(axis=1)
    # nº de ocorrências de cada dia da semana no período → receita média por dia
    dias = v["data_venda"].dt.normalize().drop_duplicates()
    ocorr = dias.dt.dayofweek.map(dict(enumerate(DIAS_SEMANA))).value_counts()
    t["media_por_dia"] = t["total"] / ocorr.reindex(t.index)
    return t.reset_index()


def preco_vs_mercado(d: Dados) -> pd.DataFrame:
    c = d.concorrentes.groupby("id_produto")["preco_concorrente"].agg(
        conc_min="min", conc_media="mean", conc_max="max", n_concorrentes="count"
    )
    vendido = d.vendas_full.groupby("id_produto").agg(
        preco_medio_vendido=("preco_unitario", "mean"), receita=("receita", "sum"), unidades=("quantidade", "sum")
    )
    p = d.produtos.set_index("id_produto")[["nome_produto", "categoria", "marca", "preco_atual"]]
    g = p.join(c, how="inner").join(vendido, how="left")
    g["dif_vs_media_pct"] = (g["preco_atual"] / g["conc_media"] - 1) * 100
    g["dif_vs_min_pct"] = (g["preco_atual"] / g["conc_min"] - 1) * 100
    g["posicao"] = pd.cut(
        g["dif_vs_media_pct"], [-float("inf"), -5, 5, float("inf")],
        labels=["Mais barato (>5% abaixo)", "Na média (±5%)", "Mais caro (>5% acima)"],
    ).astype(str)
    return g.reset_index().sort_values("dif_vs_media_pct", ascending=False)


def por_concorrente(d: Dados) -> pd.DataFrame:
    m = d.concorrentes.merge(d.produtos[["id_produto", "categoria", "preco_atual"]], on="id_produto", how="inner")
    m["dif_pct"] = (m["preco_atual"] / m["preco_concorrente"] - 1) * 100
    m["somos_mais_baratos"] = m["preco_atual"] < m["preco_concorrente"]
    t = m.groupby(["nome_concorrente", "categoria"]).agg(
        dif_pct_media=("dif_pct", "mean"), produtos=("id_produto", "nunique"),
        pct_mais_baratos=("somos_mais_baratos", "mean"),
    ).reset_index()
    tot = m.groupby("nome_concorrente").agg(
        dif_pct_media=("dif_pct", "mean"), produtos=("id_produto", "nunique"),
        pct_mais_baratos=("somos_mais_baratos", "mean"),
    ).reset_index().assign(categoria="TOTAL")
    out = pd.concat([tot, t], ignore_index=True)
    out["pct_mais_baratos"] *= 100
    return out


def desconto(d: Dados) -> pd.DataFrame:
    v = d.vendas_full.dropna(subset=["preco_atual"]).copy()
    v["receita_tabela"] = v["quantidade"] * v["preco_atual"]
    v["com_desconto"] = v["preco_unitario"] < v["preco_atual"] - 0.005
    g = v.groupby(["categoria", "canal_venda"]).agg(
        receita=("receita", "sum"), receita_tabela=("receita_tabela", "sum"),
        pct_vendas_com_desconto=("com_desconto", "mean"),
    ).reset_index()
    tot = v.groupby("categoria").agg(
        receita=("receita", "sum"), receita_tabela=("receita_tabela", "sum"),
        pct_vendas_com_desconto=("com_desconto", "mean"),
    ).reset_index().assign(canal_venda="todos")
    g = pd.concat([tot, g], ignore_index=True)
    g["desconto_pct"] = (1 - g["receita"] / g["receita_tabela"]) * 100
    g["pct_vendas_com_desconto"] *= 100
    return g.sort_values(["canal_venda", "desconto_pct"], ascending=[False, False])


TABELAS = {
    "receita_diaria": receita_diaria,
    "por_canal": por_canal,
    "por_categoria": por_categoria,
    "top_produtos": top_produtos,
    "por_marca": por_marca,
    "por_estado": por_estado,
    "clientes": clientes,
    "dia_semana_hora": dia_semana_hora,
    "preco_vs_mercado": preco_vs_mercado,
    "por_concorrente": por_concorrente,
    "desconto": desconto,
}


def calcular(d: Dados) -> tuple[dict, dict[str, pd.DataFrame]]:
    return resumo(d), {nome: f(d) for nome, f in TABELAS.items()}
