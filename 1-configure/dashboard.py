"""Dashboard interativo da Copa do Mundo FIFA (1930-2014).

Execute com:  streamlit run dashboard.py
"""

from pathlib import Path

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

DATA_DIR = Path(__file__).parent / "data"

# Paleta categórica validada (ordem fixa) e rampa sequencial azul.
SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"]
BLUE_SEQ = ["#cde2fb", "#86b6ef", "#3987e5", "#1c5cab", "#0d366b"]
YELLOW_CARD = "#eda100"
RED_CARD = "#e34948"

TEAM_FIXES = {
    "Germany FR": "Germany",  # FIFA credita os resultados da Alemanha Ocidental à Alemanha
    "IR Iran": "Iran",
}

STAGE_MAP = {
    "Preliminary round": "Primeira fase",
    "First round": "Primeira fase",
    "Round of 16": "Oitavas de final",
    "Quarter-finals": "Quartas de final",
    "Semi-finals": "Semifinais",
    "Match for third place": "Disputa do 3º lugar",
    "Third place": "Disputa do 3º lugar",
    "Play-off for third place": "Disputa do 3º lugar",
    "Final": "Final",
}
STAGE_ORDER = [
    "Fase de grupos", "Primeira fase", "Oitavas de final", "Quartas de final",
    "Semifinais", "Disputa do 3º lugar", "Final",
]

RESULT_LABELS = {"V": "Vitória", "E": "Empate", "D": "Derrota"}


# --------------------------------------------------------------------------- #
# Carga e tratamento
# --------------------------------------------------------------------------- #
def clean_team(name: str) -> str:
    name = name.removeprefix('rn">').strip()
    if name.endswith("te d'Ivoire"):
        return "Côte d'Ivoire"
    return TEAM_FIXES.get(name, name)


def normalize_stage(stage: str) -> str:
    stage = stage.strip()
    if stage.startswith("Group"):
        return "Fase de grupos"
    return STAGE_MAP.get(stage, stage)


@st.cache_data
def load_cups() -> pd.DataFrame:
    cups = pd.read_csv(DATA_DIR / "WorldCups.csv", dtype={"Attendance": str})
    # Público usa "." como separador de milhar (ex.: 1.045.246).
    cups["Attendance"] = cups["Attendance"].str.replace(".", "", regex=False).astype(int)
    for col in ("Winner", "Runners-Up", "Third", "Fourth"):
        cups[col] = cups[col].map(clean_team)
    return cups


@st.cache_data
def load_matches() -> pd.DataFrame:
    matches = (
        pd.read_csv(DATA_DIR / "WorldCupMatches.csv")
        .dropna(how="all")              # o arquivo traz milhares de linhas vazias
        .drop_duplicates("MatchID")     # e 16 partidas repetidas
    )
    matches = matches.astype(
        {"Year": int, "MatchID": int, "Home Team Goals": int, "Away Team Goals": int}
    )
    for col in ("Home Team Name", "Away Team Name"):
        matches[col] = matches[col].map(clean_team)
    matches["City"] = matches["City"].str.strip()
    matches["Win conditions"] = matches["Win conditions"].str.strip()
    matches["Datetime"] = pd.to_datetime(
        matches["Datetime"].str.strip(), format="%d %b %Y - %H:%M", errors="coerce"
    )
    matches["Stage"] = matches["Stage"].map(normalize_stage)
    matches["Total Goals"] = matches["Home Team Goals"] + matches["Away Team Goals"]
    matches["Goal Diff"] = (matches["Home Team Goals"] - matches["Away Team Goals"]).abs()
    matches["Placar"] = (
        matches["Home Team Name"] + " " + matches["Home Team Goals"].astype(str)
        + " x " + matches["Away Team Goals"].astype(str) + " " + matches["Away Team Name"]
    )
    return matches.sort_values("Datetime").reset_index(drop=True)


@st.cache_data
def load_players(matches: pd.DataFrame) -> pd.DataFrame:
    players = pd.read_csv(DATA_DIR / "WorldCupPlayers.csv").drop_duplicates()
    players = players.merge(matches[["MatchID", "Year"]], on="MatchID", how="inner")
    events = players["Event"].fillna("")
    # Tokens: G40' gol | P42' gol de pênalti | MP pênalti perdido | Y amarelo | R / RSY vermelho
    players["Gols"] = events.str.count(r"(?<![A-Z])[GP]\d+'")
    players["Amarelos"] = events.str.count(r"(?<![A-Z])Y\d+'")
    players["Vermelhos"] = events.str.count(r"(?<![A-Z])(?:R|RSY)\d+'")
    return players


def team_long(matches: pd.DataFrame) -> pd.DataFrame:
    """Uma linha por seleção por partida (partidas decididas nos pênaltis contam como empate)."""
    cols = ["Year", "MatchID", "Stage", "Datetime", "Placar"]
    home = matches[cols].assign(
        Team=matches["Home Team Name"], Opponent=matches["Away Team Name"],
        GF=matches["Home Team Goals"], GA=matches["Away Team Goals"],
    )
    away = matches[cols].assign(
        Team=matches["Away Team Name"], Opponent=matches["Home Team Name"],
        GF=matches["Away Team Goals"], GA=matches["Home Team Goals"],
    )
    long = pd.concat([home, away], ignore_index=True)
    long["Result"] = np.select([long["GF"] > long["GA"], long["GF"] < long["GA"]], ["V", "D"], "E")
    return long


# --------------------------------------------------------------------------- #
# Helpers de visualização
# --------------------------------------------------------------------------- #
def style(fig: go.Figure, height: int = 360) -> go.Figure:
    fig.update_layout(
        height=height,
        margin=dict(l=8, r=8, t=8, b=8),
        barcornerradius=4,
        bargap=0.25,
        hoverlabel=dict(font_size=13),
        legend=dict(orientation="h", yanchor="bottom", y=1.02, x=0, title_text=""),
    )
    fig.update_xaxes(showgrid=False, title_text="")
    fig.update_yaxes(title_text="")
    return fig


def show(fig: go.Figure, height: int = 360) -> None:
    st.plotly_chart(style(fig, height), width="stretch", theme="streamlit")


def fmt_int(value: float) -> str:
    return f"{value:,.0f}".replace(",", ".")


# --------------------------------------------------------------------------- #
# App
# --------------------------------------------------------------------------- #
st.set_page_config(page_title="Copa do Mundo FIFA", page_icon="⚽", layout="wide")

cups_all = load_cups()
matches_all = load_matches()
players_all = load_players(matches_all)

with st.sidebar:
    st.header("Filtros")
    years = cups_all["Year"].tolist()
    start, end = st.select_slider(
        "Edições", options=years, value=(years[0], years[-1])
    )
    st.caption(
        "Fonte: dados históricos FIFA (1930–2014). Alemanha Ocidental (Germany FR) "
        "foi unificada com a Alemanha; jogos decididos nos pênaltis contam como empate."
    )

cups = cups_all[cups_all["Year"].between(start, end)]
matches = matches_all[matches_all["Year"].between(start, end)]
players = players_all[players_all["Year"].between(start, end)]
long = team_long(matches)

st.title("⚽ Copa do Mundo FIFA")
st.caption(f"Edições de {start} a {end} · {len(cups)} torneios")

# KPIs ----------------------------------------------------------------------
titles = cups["Winner"].value_counts()
total_goals = int(matches["Total Goals"].sum())
k1, k2, k3, k4, k5, k6 = st.columns(6)
k1.metric("Edições", len(cups))
k2.metric("Partidas", fmt_int(len(matches)))
k3.metric("Gols", fmt_int(total_goals))
k4.metric("Média de gols/jogo", f"{total_goals / max(len(matches), 1):.2f}".replace(".", ","))
k5.metric("Público total", f"{cups['Attendance'].sum() / 1e6:.1f} mi".replace(".", ","))
top_champions = titles[titles == titles.max()].index
k6.metric("Maior campeão", " / ".join(top_champions), f"{titles.max()} título(s)", delta_color="off")

tab_geral, tab_selecoes, tab_partidas, tab_jogadores, tab_dados = st.tabs(
    ["Visão geral", "Seleções", "Partidas", "Jogadores", "Dados"]
)

# Visão geral ----------------------------------------------------------------
with tab_geral:
    per_edition = (
        matches.groupby("Year")
        .agg(Partidas=("MatchID", "size"), Gols=("Total Goals", "sum"), Publico=("Attendance", "mean"))
        .reset_index()
    )
    per_edition["Média"] = per_edition["Gols"] / per_edition["Partidas"]
    per_edition = per_edition.merge(cups[["Year", "Country", "Attendance"]], on="Year")
    per_edition["Edição"] = per_edition["Year"].astype(str)

    c1, c2 = st.columns(2)
    with c1:
        st.subheader("Gols por edição")
        fig = px.bar(per_edition, x="Edição", y="Gols", custom_data=["Country", "Partidas"])
        fig.update_traces(
            marker_color=SERIES[0],
            hovertemplate="<b>%{x} · %{customdata[0]}</b><br>%{y} gols em %{customdata[1]} jogos<extra></extra>",
        )
        show(fig)
    with c2:
        st.subheader("Média de gols por partida")
        fig = px.line(per_edition, x="Edição", y="Média", markers=True, custom_data=["Country"])
        fig.update_traces(
            line=dict(color=SERIES[0], width=2), marker=dict(size=8),
            hovertemplate="<b>%{x} · %{customdata[0]}</b><br>%{y:.2f} gols/jogo<extra></extra>",
        )
        fig.update_layout(hovermode="x")
        show(fig)

    c3, c4 = st.columns(2)
    with c3:
        st.subheader("Público total por edição")
        fig = px.bar(per_edition, x="Edição", y="Attendance", custom_data=["Country"])
        fig.update_traces(
            marker_color=SERIES[0],
            hovertemplate="<b>%{x} · %{customdata[0]}</b><br>%{y:,.0f} torcedores<extra></extra>",
        )
        show(fig)
    with c4:
        st.subheader("Público médio por partida")
        fig = px.line(per_edition, x="Edição", y="Publico", markers=True, custom_data=["Country"])
        fig.update_traces(
            line=dict(color=SERIES[0], width=2), marker=dict(size=8),
            hovertemplate="<b>%{x} · %{customdata[0]}</b><br>%{y:,.0f} por jogo<extra></extra>",
        )
        fig.update_layout(hovermode="x")
        show(fig)

    st.subheader("Sedes e pódios")
    st.dataframe(
        cups.rename(columns={
            "Year": "Ano", "Country": "Sede", "Winner": "Campeão", "Runners-Up": "Vice",
            "Third": "3º", "Fourth": "4º", "GoalsScored": "Gols",
            "QualifiedTeams": "Seleções", "MatchesPlayed": "Jogos", "Attendance": "Público",
        }).sort_values("Ano", ascending=False),
        hide_index=True, width="stretch",
    )

# Seleções -------------------------------------------------------------------
with tab_selecoes:
    st.subheader("Quadro de pódios")
    podium = (
        cups.melt(id_vars="Year", value_vars=["Winner", "Runners-Up", "Third", "Fourth"],
                  var_name="Posição", value_name="Seleção")
        .replace({"Posição": {"Winner": "Campeão", "Runners-Up": "Vice", "Third": "3º lugar", "Fourth": "4º lugar"}})
    )
    places = ["Campeão", "Vice", "3º lugar", "4º lugar"]
    podium_tbl = podium.pivot_table(index="Seleção", columns="Posição", aggfunc="size", fill_value=0)
    podium_tbl = podium_tbl.reindex(columns=places, fill_value=0).sort_values(places, ascending=True)
    podium_long = podium_tbl.reset_index().melt(id_vars="Seleção", var_name="Posição", value_name="Vezes")
    fig = px.bar(
        podium_long, y="Seleção", x="Vezes", color="Posição", orientation="h",
        category_orders={"Posição": places, "Seleção": podium_tbl.index.tolist()},
        color_discrete_sequence=SERIES[:4],
    )
    fig.update_traces(hovertemplate="<b>%{y}</b><br>%{fullData.name}: %{x}<extra></extra>")
    fig.update_xaxes(dtick=1)
    show(fig, height=max(320, 26 * len(podium_tbl)))

    st.subheader("Ranking geral")
    table = (
        long.groupby("Team")
        .agg(
            Participações=("Year", "nunique"), Jogos=("MatchID", "size"),
            Vitórias=("Result", lambda r: (r == "V").sum()),
            Empates=("Result", lambda r: (r == "E").sum()),
            Derrotas=("Result", lambda r: (r == "D").sum()),
            **{"Gols pró": ("GF", "sum"), "Gols contra": ("GA", "sum")},
        )
    )
    table["Saldo"] = table["Gols pró"] - table["Gols contra"]
    table["Aproveitamento (%)"] = (
        100 * (3 * table["Vitórias"] + table["Empates"]) / (3 * table["Jogos"])
    ).round(1)
    table["Títulos"] = titles.reindex(table.index, fill_value=0)

    c1, c2 = st.columns([1, 2])
    with c1:
        metric = st.radio(
            "Métrica", ["Vitórias", "Gols pró", "Jogos", "Participações", "Saldo"], horizontal=False
        )
        top_n = st.slider("Quantidade de seleções", 5, 30, 15)
    with c2:
        top = table.sort_values(metric, ascending=False).head(top_n).iloc[::-1].reset_index()
        fig = px.bar(top, y="Team", x=metric, orientation="h", text=metric)
        fig.update_traces(
            marker_color=SERIES[0], textposition="outside", cliponaxis=False,
            hovertemplate="<b>%{y}</b><br>" + metric + ": %{x}<extra></extra>",
        )
        show(fig, height=max(320, 26 * top_n))

    st.subheader("Desempenho por seleção")
    teams = table.sort_values("Jogos", ascending=False).index.tolist()
    team = st.selectbox("Seleção", teams, index=teams.index("Brazil") if "Brazil" in teams else 0)
    row = table.loc[team]
    t1, t2, t3, t4, t5, t6 = st.columns(6)
    t1.metric("Títulos", int(row["Títulos"]))
    t2.metric("Participações", int(row["Participações"]))
    t3.metric("Jogos", int(row["Jogos"]))
    t4.metric("V / E / D", f"{row['Vitórias']:.0f} / {row['Empates']:.0f} / {row['Derrotas']:.0f}")
    t5.metric("Gols pró / contra", f"{row['Gols pró']:.0f} / {row['Gols contra']:.0f}")
    t6.metric("Aproveitamento", f"{row['Aproveitamento (%)']:.1f}%".replace(".", ","))

    team_games = long[long["Team"] == team]
    c1, c2 = st.columns(2)
    with c1:
        st.markdown("**Gols marcados e sofridos por edição**")
        by_year = team_games.groupby("Year")[["GF", "GA"]].sum().reset_index()
        by_year["Edição"] = by_year["Year"].astype(str)
        by_year = by_year.rename(columns={"GF": "Marcados", "GA": "Sofridos"})
        fig = px.bar(
            by_year, x="Edição", y=["Marcados", "Sofridos"], barmode="group",
            color_discrete_sequence=SERIES[:2],
        )
        fig.update_traces(hovertemplate="<b>%{x}</b><br>%{fullData.name}: %{y}<extra></extra>")
        show(fig)
    with c2:
        st.markdown("**Resultados por edição**")
        res = team_games.groupby(["Year", "Result"]).size().reset_index(name="Jogos")
        res["Edição"] = res["Year"].astype(str)
        res["Resultado"] = res["Result"].map(RESULT_LABELS)
        fig = px.bar(
            res, x="Edição", y="Jogos", color="Resultado",
            category_orders={"Resultado": list(RESULT_LABELS.values())},
            color_discrete_sequence=SERIES[:3],
        )
        fig.update_traces(hovertemplate="<b>%{x}</b><br>%{fullData.name}: %{y}<extra></extra>")
        show(fig)

    with st.expander(f"Todas as partidas de {team}"):
        st.dataframe(
            team_games.sort_values("Datetime", ascending=False)[["Year", "Stage", "Placar"]]
            .rename(columns={"Year": "Ano", "Stage": "Fase"}),
            hide_index=True, width="stretch",
        )

# Partidas -------------------------------------------------------------------
with tab_partidas:
    c1, c2 = st.columns(2)
    with c1:
        st.subheader("Placares mais frequentes")
        scores = pd.DataFrame({
            "Vencedor": matches[["Home Team Goals", "Away Team Goals"]].max(axis=1),
            "Perdedor": matches[["Home Team Goals", "Away Team Goals"]].min(axis=1),
        })
        grid = pd.crosstab(scores["Perdedor"], scores["Vencedor"])
        fig = go.Figure(go.Heatmap(
            z=grid.values, x=grid.columns, y=grid.index,
            colorscale=BLUE_SEQ, xgap=2, ygap=2,
            text=grid.where(grid > 0).values, texttemplate="%{text}",
            hovertemplate="Placar %{x} x %{y}<br>%{z} partidas<extra></extra>",
            colorbar=dict(title="Jogos"),
        ))
        style(fig, 400)
        fig.update_xaxes(title_text="Gols do time com mais gols", dtick=1)
        fig.update_yaxes(title_text="Gols do time com menos gols", dtick=1)
        st.plotly_chart(fig, width="stretch", theme="streamlit")
    with c2:
        st.subheader("Média de gols por fase")
        stage = (
            matches.groupby("Stage")
            .agg(Média=("Total Goals", "mean"), Jogos=("MatchID", "size"))
            .reindex([s for s in STAGE_ORDER if s in set(matches["Stage"])])
            .reset_index()
        )
        fig = px.bar(stage, x="Stage", y="Média", custom_data=["Jogos"], text_auto=".2f")
        fig.update_traces(
            marker_color=SERIES[0], textposition="outside", cliponaxis=False,
            hovertemplate="<b>%{x}</b><br>%{y:.2f} gols/jogo em %{customdata[0]} jogos<extra></extra>",
        )
        show(fig, 400)

    c3, c4 = st.columns(2)
    with c3:
        st.subheader("Maiores goleadas")
        st.dataframe(
            matches.sort_values(["Goal Diff", "Total Goals"], ascending=False)
            .head(10)[["Year", "Stage", "Placar", "Goal Diff"]]
            .rename(columns={"Year": "Ano", "Stage": "Fase", "Goal Diff": "Saldo"}),
            hide_index=True, width="stretch",
        )
    with c4:
        st.subheader("Jogos com mais gols")
        st.dataframe(
            matches.sort_values("Total Goals", ascending=False)
            .head(10)[["Year", "Stage", "Placar", "Total Goals"]]
            .rename(columns={"Year": "Ano", "Stage": "Fase", "Total Goals": "Gols"}),
            hide_index=True, width="stretch",
        )

    st.subheader("Estádios com mais jogos")
    stadiums = (
        matches.groupby(["Stadium", "City"])
        .agg(Jogos=("MatchID", "size"), Público=("Attendance", "sum"))
        .sort_values("Jogos", ascending=False).head(15).iloc[::-1].reset_index()
    )
    stadiums["Local"] = stadiums["Stadium"] + " (" + stadiums["City"] + ")"
    fig = px.bar(stadiums, y="Local", x="Jogos", orientation="h", custom_data=["Público"])
    fig.update_traces(
        marker_color=SERIES[0],
        hovertemplate="<b>%{y}</b><br>%{x} jogos · público %{customdata[0]:,.0f}<extra></extra>",
    )
    show(fig, 460)

# Jogadores ------------------------------------------------------------------
with tab_jogadores:
    st.caption("Os acentos de alguns nomes já vêm corrompidos no arquivo original (ex.: M�LLER).")
    c1, c2 = st.columns(2)
    with c1:
        st.subheader("Artilheiros")
        scorers = (
            players.groupby(["Player Name", "Team Initials"])
            .agg(Gols=("Gols", "sum"), Copas=("Year", "nunique"))
            .query("Gols > 0").sort_values("Gols", ascending=False).head(15).iloc[::-1].reset_index()
        )
        scorers["Jogador"] = scorers["Player Name"] + " (" + scorers["Team Initials"] + ")"
        fig = px.bar(scorers, y="Jogador", x="Gols", orientation="h", text="Gols", custom_data=["Copas"])
        fig.update_traces(
            marker_color=SERIES[0], textposition="outside", cliponaxis=False,
            hovertemplate="<b>%{y}</b><br>%{x} gols em %{customdata[0]} Copa(s)<extra></extra>",
        )
        show(fig, 480)
    with c2:
        st.subheader("Minuto dos gols")
        minutes = (
            players["Event"].dropna().str.findall(r"(?<![A-Z])[GP](\d+)'").explode().dropna().astype(int)
        )
        bins = [0, 15, 30, 45, 60, 75, 90, 120]
        labels = ["1–15", "16–30", "31–45", "46–60", "61–75", "76–90", "Prorrogação"]
        dist = pd.cut(minutes, bins=bins, labels=labels).value_counts().reindex(labels).reset_index()
        dist.columns = ["Intervalo", "Gols"]
        fig = px.bar(dist, x="Intervalo", y="Gols")
        fig.update_traces(
            marker_color=SERIES[0], hovertemplate="<b>%{x} min</b><br>%{y} gols<extra></extra>",
        )
        st.caption("Acréscimos entram no intervalo final de cada tempo.")
        show(fig, 440)

    st.subheader("Cartões por edição")
    st.caption("Os cartões foram introduzidos na Copa de 1970.")
    cards = players.groupby("Year")[["Amarelos", "Vermelhos"]].sum().reset_index()
    cards = cards[cards["Year"] >= 1970]
    cards["Edição"] = cards["Year"].astype(str)
    c3, c4 = st.columns(2)
    for col, kind, color in ((c3, "Amarelos", YELLOW_CARD), (c4, "Vermelhos", RED_CARD)):
        with col:
            st.markdown(f"**Cartões {kind.lower()}**")
            fig = px.bar(cards, x="Edição", y=kind)
            fig.update_traces(
                marker_color=color, hovertemplate="<b>%{x}</b><br>%{y} cartões<extra></extra>",
            )
            show(fig, 300)

# Dados ----------------------------------------------------------------------
with tab_dados:
    st.caption("Dados já tratados e filtrados pelo período selecionado.")
    for label, df, name in (
        ("Copas", cups, "copas.csv"),
        ("Partidas", matches, "partidas.csv"),
        ("Jogadores", players, "jogadores.csv"),
    ):
        st.subheader(label)
        st.dataframe(df, hide_index=True, width="stretch", height=280)
        st.download_button(
            f"Baixar {name}", df.to_csv(index=False).encode("utf-8"), file_name=name, mime="text/csv"
        )
