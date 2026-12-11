"""App web para limpeza automática da planilha de vendas.

Uso:
  streamlit run app.py
"""

import contextlib
import hashlib
import io
import subprocess
import sys
import tempfile
from pathlib import Path

import pandas as pd
import streamlit as st

import corrigir_vendas as cv
import validar_vendas as vv

BASE = Path(__file__).resolve().parent

st.set_page_config(page_title="Limpeza de Vendas", page_icon="🧹", layout="wide")


# ---------------------------------------------------------------- processamento
@st.cache_data(show_spinner=False)
def processar(conteudo: bytes):
    """Roda o script de limpeza e as validações. Retorna tudo que a tela precisa."""
    with tempfile.TemporaryDirectory() as pasta:
        pasta = Path(pasta)
        entrada, saida, relatorio = pasta / "entrada.csv", pasta / "saida.csv", pasta / "rel.csv"
        entrada.write_bytes(conteudo)
        with contextlib.redirect_stdout(io.StringIO()):
            df, rel = cv.main(entrada, saida, relatorio)
        csv_limpo = saida.read_bytes()

    original = cv.ler_csv(io.BytesIO(conteudo))
    return {
        "original": original,
        "limpo": df.reset_index(drop=True),
        "relatorio": rel.reset_index(drop=True),
        "csv": csv_limpo,
        "excel": gerar_excel(df, rel),
        "antes": vv.validar(conteudo),
        "depois": vv.validar(csv_limpo),
    }


def gerar_excel(df, rel):
    buffer = io.BytesIO()
    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Planilha limpa", index=False)
        rel.to_excel(writer, sheet_name="Relatório de correções", index=False)
        for nome, dados in [("Planilha limpa", df), ("Relatório de correções", rel)]:
            ws = writer.sheets[nome]
            ws.freeze_panes = "A2"
            for idx, col in enumerate(dados.columns, start=1):
                largura = max([len(str(col))] + [len(str(v)) for v in dados[col]]) + 2
                ws.column_dimensions[ws.cell(1, idx).column_letter].width = min(largura, 60)
        ws = writer.sheets["Planilha limpa"]
        col_receita = list(df.columns).index("Receita") + 1
        col_data = list(df.columns).index("Data do Pedido") + 1
        for linha in range(2, len(df) + 2):
            ws.cell(linha, col_receita).number_format = '"R$" #,##0.00'
            ws.cell(linha, col_data).number_format = "DD/MM/YYYY"
    return buffer.getvalue()


def categoria(linha):
    motivo = linha["Motivo"]
    if motivo.startswith("Padronização"):
        return f"Formato padronizado – {linha['Coluna']}"
    if motivo.startswith("Duplicata exata"):
        return "Duplicata exata removida"
    if motivo.startswith("Inferid"):
        return f"Campo vazio preenchido – {linha['Coluna']}"
    if motivo.startswith("Status estava"):
        return "Dado movido para a coluna correta"
    return None  # pendência, não é melhoria


def tabela_validacao(resultados):
    return pd.DataFrame(
        [{"Item": r[0], "Verificação": r[1], "Status": "✅ OK" if r[2] else "❌ Falhou",
          "Ocorrências": r[4], "Detalhe": r[3]} for r in resultados])


@st.cache_data(show_spinner=False)
def rodar_suite_testes():
    proc = subprocess.run([sys.executable, "-m", "unittest", "-v", "test_corrigir_vendas"],
                          cwd=BASE, capture_output=True, text=True, encoding="utf-8",
                          env={"PYTHONIOENCODING": "utf-8", **__import__("os").environ})
    return proc.returncode == 0, proc.stderr + proc.stdout


# ---------------------------------------------------------------- interface
st.title("🧹 Limpeza automática da planilha de vendas")
st.caption("Envie o CSV de vendas: o app corrige as inconsistências, valida o resultado "
           "e libera a planilha limpa para download.")

with st.sidebar:
    st.header("Arquivo")
    arquivo = st.file_uploader("Envie a planilha (.csv)", type=["csv"])
    usar_exemplo = st.toggle("Usar planilha de exemplo", value=arquivo is None,
                             disabled=arquivo is not None)
    st.divider()
    st.markdown("**Colunas esperadas**")
    st.caption(", ".join(cv.COLUNAS_OBRIGATORIAS))
    st.divider()
    with st.expander("Testes do motor de limpeza"):
        st.caption("Roda a suíte test_corrigir_vendas.py (planilha de referência).")
        if st.button("Rodar testes", width="stretch"):
            rodar_suite_testes.clear()
        ok_suite, saida_suite = rodar_suite_testes()
        resumo = [l for l in saida_suite.splitlines() if l.startswith(("Ran ", "OK", "FAILED"))]
        (st.success if ok_suite else st.error)(" · ".join(resumo) or "Sem saída")
        st.code(saida_suite, language="text")

if arquivo is not None:
    conteudo, nome = arquivo.getvalue(), arquivo.name
elif usar_exemplo:
    conteudo, nome = cv.ENTRADA.read_bytes(), cv.ENTRADA.name
else:
    st.info("Envie um arquivo CSV na barra lateral para começar.")
    st.stop()

with st.spinner("Limpando e validando a planilha..."):
    try:
        r = processar(conteudo)
    except ValueError as erro:
        st.error(f"Não foi possível processar **{nome}**: {erro}")
        st.stop()
    except Exception as erro:  # arquivo corrompido, formato inesperado etc.
        st.error(f"Erro ao ler **{nome}**: {erro}")
        st.stop()

rel = r["relatorio"].copy()
rel["Categoria"] = rel.apply(categoria, axis=1)
melhorias = rel[rel["Categoria"].notna()]
erros_antes = sum(x[4] for x in r["antes"] if x[1] != "Todas as colunas esperadas presentes")
falhas_depois = [x for x in r["depois"] if not x[2]]
pendentes = r["limpo"][r["limpo"]["Pendências"] != ""]

st.subheader(f"Resultado: {nome}")
c1, c2, c3, c4, c5 = st.columns(5)
c1.metric("Linhas", f"{len(r['original'])} → {len(r['limpo'])}",
          help="Linhas na planilha original → na planilha limpa (duplicatas exatas removidas)")
c2.metric("Erros encontrados", erros_antes, help="Ocorrências reprovadas pelas validações na planilha original")
c3.metric("Melhorias aplicadas", len(melhorias), help="Correções registradas no relatório")
c4.metric("Pendências p/ revisão", len(pendentes), help="Linhas que precisam de decisão humana")
c5.metric("Validações aprovadas", f"{len(r['depois']) - len(falhas_depois)}/{len(r['depois'])}")

if falhas_depois:
    st.warning(f"{len(falhas_depois)} verificação(ões) ainda falharam após a limpeza – veja a aba Validação.")
else:
    st.success("Todas as validações passaram na planilha limpa.")

base_nome = Path(nome).stem + "_limpa"
with st.container(horizontal=True):
    st.download_button("Baixar CSV", r["csv"], f"{base_nome}.csv", "text/csv",
                       icon=":material/download:", type="primary")
    st.download_button("Baixar Excel", r["excel"], f"{base_nome}.xlsx",
                       "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                       icon=":material/download:", type="primary")

aba_limpa, aba_melhorias, aba_validacao, aba_pend, aba_original = st.tabs(
    ["Planilha limpa", "Melhorias", "Validação", f"Pendências ({len(pendentes)})", "Original"])

with aba_limpa:
    st.dataframe(
        r["limpo"], width="stretch", hide_index=True,
        column_config={
            "Receita": st.column_config.NumberColumn(format="R$ %.2f"),
            "Data do Pedido": st.column_config.DateColumn(format="DD/MM/YYYY"),
        })

with aba_melhorias:
    resumo = (melhorias.groupby("Categoria").size().rename("Quantidade")
              .sort_values(ascending=False).reset_index())
    col_a, col_b = st.columns([2, 3])
    col_a.markdown("**Melhorias por tipo**")
    col_a.dataframe(resumo, width="stretch", hide_index=True)
    col_b.markdown("**Erros por item do diagnóstico (planilha original)**")
    erros_item = (pd.DataFrame([{"Item": x[0], "Ocorrências": x[4]} for x in r["antes"]
                                if x[1] != "Todas as colunas esperadas presentes"])
                  .groupby("Item", sort=False).sum().reset_index())
    col_b.dataframe(erros_item, width="stretch", hide_index=True)
    with st.expander(f"Relatório completo ({len(rel)} registros)"):
        st.dataframe(rel.drop(columns="Categoria"), width="stretch", hide_index=True)

with aba_validacao:
    col_a, col_b = st.columns(2)
    col_a.markdown("**Antes da limpeza**")
    col_a.dataframe(tabela_validacao(r["antes"]), width="stretch", hide_index=True)
    col_b.markdown("**Depois da limpeza**")
    col_b.dataframe(tabela_validacao(r["depois"]), width="stretch", hide_index=True)

with aba_pend:
    if pendentes.empty:
        st.success("Nenhuma pendência.")
    else:
        st.caption("Itens que o script não pode decidir sozinho: confirme com a área comercial.")
        st.dataframe(pendentes[["ID Pedido", "Nome do Cliente", "Data do Pedido", "Receita",
                                "Produto", "Status", "Pendências"]],
                     width="stretch", hide_index=True,
                     column_config={"Receita": st.column_config.NumberColumn(format="R$ %.2f"),
                                    "Data do Pedido": st.column_config.DateColumn(format="DD/MM/YYYY")})

with aba_original:
    st.dataframe(r["original"], width="stretch", hide_index=True)
