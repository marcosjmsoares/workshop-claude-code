"""Análise simples de vendas com Streamlit."""
import pandas as pd
import streamlit as st

st.set_page_config(page_title="Análise de Vendas", layout="wide")
st.title("📊 Análise de Vendas")


@st.cache_data
def carregar_dados(caminho: str) -> pd.DataFrame:
    df = pd.read_csv(caminho, parse_dates=["data"])
    df["mes"] = df["data"].dt.to_period("M").astype(str)
    return df


df = carregar_dados("vendas.csv")

# Filtros
st.sidebar.header("Filtros")
regioes = st.sidebar.multiselect("Região", sorted(df["regiao"].unique()), default=sorted(df["regiao"].unique()))
categorias = st.sidebar.multiselect(
    "Categoria", sorted(df["categoria"].unique()), default=sorted(df["categoria"].unique())
)
filtrado = df[df["regiao"].isin(regioes) & df["categoria"].isin(categorias)]

if filtrado.empty:
    st.warning("Nenhum dado para os filtros selecionados.")
    st.stop()

# Indicadores
c1, c2, c3, c4 = st.columns(4)
c1.metric("Faturamento", f"R$ {filtrado['total'].sum():,.2f}")
c2.metric("Nº de vendas", len(filtrado))
c3.metric("Ticket médio", f"R$ {filtrado['total'].mean():,.2f}")
c4.metric("Itens vendidos", int(filtrado["quantidade"].sum()))

# Gráficos
st.subheader("Faturamento por mês")
st.line_chart(filtrado.groupby("mes")["total"].sum())

col_a, col_b = st.columns(2)
with col_a:
    st.subheader("Faturamento por produto")
    st.bar_chart(filtrado.groupby("produto")["total"].sum().sort_values(ascending=False))
with col_b:
    st.subheader("Faturamento por região")
    st.bar_chart(filtrado.groupby("regiao")["total"].sum().sort_values(ascending=False))

st.subheader("Ranking de vendedores")
ranking = (
    filtrado.groupby("vendedor")
    .agg(faturamento=("total", "sum"), vendas=("id_venda", "count"))
    .sort_values("faturamento", ascending=False)
)
st.dataframe(ranking.style.format({"faturamento": "R$ {:,.2f}"}), width="stretch")

with st.expander("Ver dados brutos"):
    st.dataframe(filtrado, width="stretch")
