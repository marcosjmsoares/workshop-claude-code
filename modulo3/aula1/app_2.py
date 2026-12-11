"""Análise detalhada de vendas por vendedor e produto com Streamlit."""

import pandas as pd
import streamlit as st

st.set_page_config(page_title="Vendas - Detalhes", layout="wide")
st.title("🔎 Análise Detalhada de Vendas")


@st.cache_data
def carregar_dados(caminho: str) -> pd.DataFrame:
    df = pd.read_csv(caminho, parse_dates=["data"])
    df["mes"] = df["data"].dt.to_period("M").astype(str)
    return df


df = carregar_dados("vendas.csv")

# Filtro de período
st.sidebar.header("Período")
data_min, data_max = df["data"].min().date(), df["data"].max().date()
periodo = st.sidebar.date_input(
    "Intervalo", value=(data_min, data_max), min_value=data_min, max_value=data_max
)
if len(periodo) != 2:
    st.info("Selecione a data inicial e a final.")
    st.stop()
inicio, fim = pd.Timestamp(periodo[0]), pd.Timestamp(periodo[1])
filtrado = df[df["data"].between(inicio, fim)]

if filtrado.empty:
    st.warning("Nenhuma venda no período selecionado.")
    st.stop()

aba_vendedor, aba_produto, aba_mapa = st.tabs(
    ["👤 Vendedor", "📦 Produto", "🗺️ Mês x Região"]
)

with aba_vendedor:
    vendedor = st.selectbox("Escolha o vendedor", sorted(filtrado["vendedor"].unique()))
    dados_v = filtrado[filtrado["vendedor"] == vendedor]
    total_geral = filtrado["total"].sum()

    c1, c2, c3 = st.columns(3)
    c1.metric("Faturamento", f"R$ {dados_v['total'].sum():,.2f}")
    c2.metric("Vendas", len(dados_v))
    c3.metric("Participação no total", f"{dados_v['total'].sum() / total_geral:.1%}")

    st.subheader(f"Evolução mensal - {vendedor}")
    st.line_chart(dados_v.groupby("mes")["total"].sum())

    st.subheader("Produtos mais vendidos")
    st.bar_chart(
        dados_v.groupby("produto")["quantidade"].sum().sort_values(ascending=False)
    )

with aba_produto:
    st.subheader("Curva ABC de produtos")
    abc = (
        filtrado.groupby("produto")["total"]
        .sum()
        .sort_values(ascending=False)
        .to_frame("faturamento")
    )
    abc["% acumulado"] = abc["faturamento"].cumsum() / abc["faturamento"].sum()
    abc["classe"] = pd.cut(
        abc["% acumulado"],
        bins=[0, 0.8, 0.95, 1.0],
        labels=["A", "B", "C"],
        include_lowest=True,
    )
    st.dataframe(
        abc.style.format({"faturamento": "R$ {:,.2f}", "% acumulado": "{:.1%}"}),
        width="stretch",
    )

    st.subheader("Preço médio x quantidade vendida")
    resumo = filtrado.groupby("produto").agg(
        quantidade=("quantidade", "sum"), preco_medio=("preco_unitario", "mean")
    )
    st.scatter_chart(resumo, x="preco_medio", y="quantidade")

with aba_mapa:
    st.subheader("Faturamento por mês e região")
    tabela = filtrado.pivot_table(
        index="mes", columns="regiao", values="total", aggfunc="sum", fill_value=0
    )
    st.dataframe(
        tabela.style.format("R$ {:,.0f}").highlight_max(color="#9ecae1", axis=1),
        width="stretch",
    )
    st.caption("Destaque: região com maior faturamento em cada mês.")
    st.bar_chart(tabela, stack=True)

st.download_button(
    "⬇️ Baixar dados filtrados (CSV)",
    filtrado.drop(columns="mes").to_csv(index=False).encode("utf-8"),
    file_name="vendas_filtradas.csv",
    mime="text/csv",
)
