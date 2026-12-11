"""Corrige as inconsistências de data/planilha_vendas.csv.

Gera:
  data/planilha_vendas_corrigida.csv   -> planilha limpa
  data/planilha_vendas_corrigida.xlsx  -> mesma planilha em Excel (se openpyxl estiver instalado)
  data/relatorio_correcoes.csv         -> log de cada alteração feita (pedido, coluna, antes, depois, motivo)

Uso:
  python corrigir_vendas.py [entrada.csv] [saida.csv]
"""

import io
import re
import sys
import unicodedata
from datetime import datetime
from pathlib import Path

import pandas as pd

BASE = Path(__file__).resolve().parent
ENTRADA = BASE / "data" / "planilha_vendas.csv"
SAIDA = BASE / "data" / "planilha_vendas_corrigida.csv"
RELATORIO = BASE / "data" / "relatorio_correcoes.csv"

REGIOES_VALIDAS = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"]
STATUS_VALIDOS = {
    "fechado ganho": "Fechado Ganho",
    "closed won": "Fechado Ganho",
    "ganho": "Fechado Ganho",
    "fechado perdido": "Fechado Perdido",
    "closed lost": "Fechado Perdido",
    "perdido": "Fechado Perdido",
}
MESES = {
    "jan": 1, "janeiro": 1, "fev": 2, "fevereiro": 2, "mar": 3, "marco": 3,
    "abr": 4, "abril": 4, "mai": 5, "maio": 5, "jun": 6, "junho": 6,
    "jul": 7, "julho": 7, "ago": 8, "agosto": 8, "set": 9, "setembro": 9,
    "out": 10, "outubro": 10, "nov": 11, "novembro": 11, "dez": 12, "dezembro": 12,
}
PARTICULAS = {"da", "de", "do", "das", "dos", "e"}

log = []


def registrar(pedido, coluna, antes, depois, motivo):
    log.append({"ID Pedido": pedido, "Coluna": coluna, "Antes": antes,
                "Depois": depois, "Motivo": motivo})


def sem_acento(texto):
    return "".join(c for c in unicodedata.normalize("NFKD", texto)
                   if not unicodedata.combining(c))


def chave(texto):
    """Forma normalizada para comparação: minúsculas, sem acento, sem espaços extras."""
    return re.sub(r"\s+", " ", sem_acento(str(texto)).strip().lower())


def nome_proprio(texto):
    """'PEDRO DE OLIVEIRA' -> 'Pedro de Oliveira'."""
    palavras = re.sub(r"\s+", " ", texto.strip()).lower().split(" ")
    return " ".join(p if (i > 0 and p in PARTICULAS) else p.capitalize()
                    for i, p in enumerate(palavras))


def converter_data(valor):
    """Aceita DD/MM/AAAA, AAAA-MM-DD e '5 jan. 2024' / '3 março 2024'."""
    v = valor.strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(v, fmt).date()
        except ValueError:
            pass
    m = re.fullmatch(r"(\d{1,2})\s+([a-zçã]+)\.?\s+(\d{4})", sem_acento(v).lower())
    if m and m.group(2) in MESES:
        return datetime(int(m.group(3)), MESES[m.group(2)], int(m.group(1))).date()
    return None


def converter_receita(valor):
    """'R$ 4320.00' / 'R$ 4.320,00' -> 4320.0"""
    v = valor.replace("R$", "").replace(" ", "").strip()
    if not v:
        return None
    if "," in v:  # padrão brasileiro
        v = v.replace(".", "").replace(",", ".")
    return float(v)


COLUNAS_OBRIGATORIAS = ["ID Pedido", "Nome do Cliente", "Região", "Representante",
                        "Data do Pedido", "Receita", "Produto", "Status", "Observações"]


def ler_csv(caminho):
    """Lê o CSV (caminho ou arquivo em memória) e devolve só as colunas obrigatórias."""
    df = ler_csv_bruto(caminho)
    faltando = [c for c in COLUNAS_OBRIGATORIAS if c not in df.columns]
    if faltando:
        raise ValueError(f"Colunas obrigatórias ausentes: {', '.join(faltando)}")
    return df[COLUNAS_OBRIGATORIAS]


def ler_csv_bruto(caminho):
    """Lê o CSV com todas as colunas, aceitando UTF-8/Latin-1 e separador , ou ;."""
    if isinstance(caminho, bytes):
        conteudo = caminho
    elif hasattr(caminho, "read"):
        conteudo = caminho.read()
    else:
        conteudo = Path(caminho).read_bytes()
    if not conteudo.strip():
        raise ValueError("O arquivo está vazio")
    for encoding in ("utf-8-sig", "latin-1"):
        try:
            for sep in (",", ";"):
                df = pd.read_csv(io.BytesIO(conteudo), dtype=str, keep_default_na=False,
                                 encoding=encoding, sep=sep)
                if len(df.columns) > 1:
                    break
            break
        except UnicodeDecodeError:
            continue
    df.columns = [c.strip() for c in df.columns]
    return df


def main(entrada=ENTRADA, saida=SAIDA, relatorio_path=RELATORIO):
    log.clear()
    df = ler_csv(entrada)
    df = df.apply(lambda s: s.str.strip())
    original = df.copy()
    pid = df["ID Pedido"]

    # --- Itens 5: padronização de texto (nomes, região, representante) ---
    for col in ["Nome do Cliente", "Representante"]:
        df[col] = df[col].map(lambda v: nome_proprio(v) if v else v)
    mapa_regiao = {chave(r): r for r in REGIOES_VALIDAS}
    df["Região"] = df["Região"].map(lambda v: mapa_regiao.get(chave(v), v) if v else v)

    # --- Item 3: status gravado em Observações ---
    for i in df.index:
        obs = chave(df.at[i, "Observações"])
        if not df.at[i, "Status"] and obs in STATUS_VALIDOS:
            registrar(pid[i], "Status", "", STATUS_VALIDOS[obs],
                      "Status estava gravado na coluna Observações")
            df.at[i, "Status"] = STATUS_VALIDOS[obs]
            df.at[i, "Observações"] = ""

    # --- Item 6: status padronizado ---
    df["Status"] = df["Status"].map(lambda v: STATUS_VALIDOS.get(chave(v), v) if v else v)

    # --- Item 4: datas em formato único ---
    datas = df["Data do Pedido"].map(converter_data)
    for i in df.index[datas.isna()]:
        registrar(pid[i], "Data do Pedido", df.at[i, "Data do Pedido"], "",
                  "Data não reconhecida - revisar")
    df["Data do Pedido"] = datas

    # --- Item 7: receita numérica ---
    df["Receita"] = df["Receita"].map(converter_receita)

    # Log das padronizações simples (texto, data, receita, status)
    for col in ["Nome do Cliente", "Região", "Representante", "Status",
                "Data do Pedido", "Receita"]:
        for i in df.index:
            antes, depois = original.at[i, col], df.at[i, col]
            depois_txt = "" if pd.isna(depois) else (
                depois.isoformat() if hasattr(depois, "isoformat") else
                f"{depois:.2f}" if isinstance(depois, float) else str(depois))
            if antes and depois_txt and antes != depois_txt and not (
                    col == "Status" and not antes):
                registrar(pid[i], col, antes, depois_txt, "Padronização de formato")

    # --- Item 2: preenchimento de campos vazios dedutíveis ---
    rep_regioes = df[df["Representante"] != ""].groupby("Representante")["Região"] \
        .agg(lambda s: set(s) - {""})
    reg_reps = df[df["Região"] != ""].groupby("Região")["Representante"] \
        .agg(lambda s: set(s) - {""})
    cli_regioes = df[df["Região"] != ""].groupby("Nome do Cliente")["Região"].agg(set)

    for i in df.index:
        if not df.at[i, "Região"]:
            cliente, rep = df.at[i, "Nome do Cliente"], df.at[i, "Representante"]
            regioes = cli_regioes.get(cliente, set())
            motivo = f"Inferida pelo histórico do cliente {cliente}"
            if len(regioes) != 1:
                regioes = rep_regioes.get(rep, set())
                motivo = f"Inferida pelo representante {rep} (atende só essa região)"
            if len(regioes) == 1:
                df.at[i, "Região"] = next(iter(regioes))
                registrar(pid[i], "Região", "", df.at[i, "Região"], motivo)
            else:
                registrar(pid[i], "Região", "", "", "Não foi possível inferir - revisar")
        if not df.at[i, "Representante"]:
            reps = reg_reps.get(df.at[i, "Região"], set())
            if len(reps) == 1:
                df.at[i, "Representante"] = next(iter(reps))
                registrar(pid[i], "Representante", "", df.at[i, "Representante"],
                          f"Inferido: único representante da região {df.at[i, 'Região']}")
            else:
                registrar(pid[i], "Representante", "", "", "Não foi possível inferir - revisar")

    # Receita/Status ausentes não são dedutíveis: apenas sinalizar
    df["Pendências"] = ""

    def pendencia(i, texto):
        df.at[i, "Pendências"] = "; ".join(filter(None, [df.at[i, "Pendências"], texto]))

    for i in df.index:
        if pd.isna(df.at[i, "Receita"]):
            pendencia(i, "Receita ausente")
            registrar(pid[i], "Receita", "", "", "Receita ausente - revisar com o comercial")
        if not df.at[i, "Status"]:
            pendencia(i, "Status ausente")
        if not df.at[i, "Região"] or not df.at[i, "Representante"]:
            pendencia(i, "Região/representante ausente")

    # --- Item 1: duplicatas ---
    df["_cliente"] = df["Nome do Cliente"].map(chave)
    chave_exata = ["_cliente", "Data do Pedido", "Receita", "Produto"]
    exatas = df.duplicated(subset=chave_exata, keep="first")
    for i in df.index[exatas]:
        primeiro = df[(df[chave_exata] == df.loc[i, chave_exata]).all(axis=1)].index[0]
        registrar(pid[i], "(linha)", "", "removida",
                  f"Duplicata exata do pedido {pid[primeiro]}")
    df = df[~exatas].copy()

    chave_prov = ["_cliente", "Receita", "Produto"]
    grupos = df[df["Receita"].notna()].groupby(chave_prov)["ID Pedido"].agg(list)
    for ids in grupos[grupos.map(len) > 1]:
        for i in df.index[df["ID Pedido"].isin(ids[1:])]:
            pendencia(i, f"Possível duplicata do pedido {ids[0]} - confirmar")
            registrar(df.at[i, "ID Pedido"], "(linha)", "", "mantida",
                      f"Possível duplicata do pedido {ids[0]} (mesmo cliente, valor e produto)")

    # Observações que só repetiam o problema já tratado
    redundantes = {"duplicado", "possivel duplicado", "receita ausente", "sem representante"}
    df["Observações"] = df["Observações"].map(lambda v: "" if chave(v) in redundantes else v)

    # --- Item 8: ordenar cronologicamente ---
    df = df.drop(columns="_cliente").sort_values(["Data do Pedido", "ID Pedido"])

    # --- Item 9: gravar com quebra de linha final e BOM (acentos corretos no Excel) ---
    saida = Path(saida)
    df.to_csv(saida, index=False, encoding="utf-8-sig", float_format="%.2f",
              lineterminator="\n")
    relatorio = pd.DataFrame(log).sort_values("ID Pedido", kind="stable")
    relatorio.to_csv(relatorio_path, index=False, encoding="utf-8-sig", lineterminator="\n")

    try:
        df.to_excel(saida.with_suffix(".xlsx"), index=False)
        xlsx = f" e {saida.with_suffix('.xlsx').name}"
    except ImportError:
        xlsx = " (instale openpyxl para gerar também .xlsx)"

    ganho = df.loc[df["Status"] == "Fechado Ganho", "Receita"].sum()
    print(f"Linhas: {len(original)} -> {len(df)}")
    print(f"Alterações registradas: {len(log)}")
    print(f"Linhas com pendências: {(df['Pendências'] != '').sum()}")
    print(f"Receita Fechado Ganho: R$ {ganho:,.2f}".replace(",", "X").replace(".", ",").replace("X", "."))
    print(f"Gerado: {saida.name}{xlsx}, {Path(relatorio_path).name}")
    return df, relatorio


if __name__ == "__main__":
    main(*sys.argv[1:3])
