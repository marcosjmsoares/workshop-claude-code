"""Validações genéricas da planilha corrigida (valem para qualquer CSV de vendas).

Usado pelo app Streamlit e pelos testes. Cada verificação devolve
(item do diagnóstico, descrição, passou?, detalhe, quantidade de ocorrências).
"""


import pandas as pd

import corrigir_vendas as cv

REGIOES = set(cv.REGIOES_VALIDAS)
STATUS = set(cv.STATUS_VALIDOS.values())


def _ids(df, mascara, limite=10):
    ids = df.loc[mascara, "ID Pedido"].tolist()
    extra = f" (+{len(ids) - limite})" if len(ids) > limite else ""
    return ", ".join(map(str, ids[:limite])) + extra


def validar(conteudo: bytes):
    """Recebe os bytes do CSV corrigido e devolve a lista de verificações."""
    df = cv.ler_csv_bruto(conteudo)
    pend = df.get("Pendências", pd.Series("", index=df.index))
    resultados = []

    def checar(item, descricao, falhas, detalhe_ok="OK"):
        por_linha = hasattr(falhas, "any")
        qtd = int(falhas.sum()) if por_linha else int(bool(falhas))
        detalhe = (f"Pedidos: {_ids(df, falhas)}" if por_linha else str(falhas)) \
            if qtd else detalhe_ok
        resultados.append((item, descricao, qtd == 0, detalhe, qtd))

    faltando = [c for c in cv.COLUNAS_OBRIGATORIAS + ["Pendências"] if c not in df.columns]
    checar("Estrutura", "Todas as colunas esperadas presentes",
           f"Faltando: {', '.join(faltando)}" if faltando else "")
    if any(c in faltando for c in cv.COLUNAS_OBRIGATORIAS):
        return resultados

    checar("Estrutura", "IDs de pedido únicos", df["ID Pedido"].duplicated(keep=False))
    checar("Estrutura", "Sem espaços extras nos textos",
           df.apply(lambda s: (s != s.str.strip()) | s.str.contains(r"\s{2,}")).any(axis=1))

    chave = (df["Nome do Cliente"].map(cv.chave) + "|" + df["Data do Pedido"] + "|"
             + df["Receita"] + "|" + df["Produto"])
    checar("1. Duplicatas", "Nenhuma duplicata exata", chave.duplicated(keep=False))

    for col in ["Região", "Representante", "Status"]:
        checar("2. Campos vazios", f"{col} preenchido ou sinalizado em Pendências",
               (df[col] == "") & (pend == ""))
    checar("2. Campos vazios", "Receita ausente sinalizada em Pendências",
           (df["Receita"] == "") & ~pend.str.contains("Receita ausente"))

    checar("3. Coluna errada", "Observações sem valores de status",
           df["Observações"].map(cv.chave).isin(cv.STATUS_VALIDOS.keys()))

    datas_ok = pd.to_datetime(df["Data do Pedido"], format="%Y-%m-%d", errors="coerce").notna()
    checar("4. Datas", "Datas no formato AAAA-MM-DD e válidas",
           ~datas_ok & (df["Data do Pedido"] != ""))

    for col in ["Nome do Cliente", "Representante"]:
        checar("5. Maiúsculas/minúsculas", f"{col} com nome próprio padronizado",
               (df[col] != "") & (df[col] != df[col].map(cv.nome_proprio)))
    checar("5. Maiúsculas/minúsculas", "Região dentro das 5 regiões oficiais",
           (df["Região"] != "") & ~df["Região"].isin(REGIOES))

    checar("6. Status", "Status dentro da lista padrão",
           (df["Status"] != "") & ~df["Status"].isin(STATUS))

    checar("7. Receita", "Receita numérica (sem R$)",
           (df["Receita"] != "") & ~df["Receita"].str.fullmatch(r"\d+(\.\d+)?"))

    datas = df["Data do Pedido"]
    checar("8. Ordem", "Linhas em ordem cronológica",
           "" if datas.tolist() == sorted(datas.tolist()) else "Datas fora de ordem")

    problemas = []
    if not conteudo.startswith(b"\xef\xbb\xbf"):
        problemas.append("sem BOM UTF-8")
    if not conteudo.endswith(b"\n"):
        problemas.append("sem quebra de linha final")
    checar("9. Formato do arquivo", "UTF-8 com BOM e quebra de linha final",
           ", ".join(problemas))

    return resultados
