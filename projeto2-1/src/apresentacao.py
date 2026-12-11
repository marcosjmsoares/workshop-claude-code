"""Monta a apresentação HTML (slides) a partir dos KPIs calculados."""
from __future__ import annotations

import json
from datetime import datetime
from html import escape

import pandas as pd

CHART_JS = "https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js"


# ---------------------------------------------------------------- formatação
def brl(x: float, casas: int = 2) -> str:
    s = f"{x:,.{casas}f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {s}"


def brl_k(x: float) -> str:
    if abs(x) >= 1_000_000:
        return brl(x / 1_000_000, 2) + " mi"
    if abs(x) >= 1_000:
        return brl(x / 1_000, 1) + " mil"
    return brl(x)


def pct(x: float, casas: int = 1) -> str:
    return f"{x:.{casas}f}%".replace(".", ",")


def num(x: float) -> str:
    return f"{x:,.0f}".replace(",", ".")


def data_br(s: str) -> str:
    return datetime.strptime(s, "%Y-%m-%d").strftime("%d/%m/%Y")


def _r(s: pd.Series, casas: int = 2) -> list:
    return [None if pd.isna(v) else round(float(v), casas) for v in s]


# ---------------------------------------------------------------- slides
def _tabela(df: pd.DataFrame, colunas: dict[str, tuple[str, callable]]) -> str:
    head = "".join(f"<th>{escape(t)}</th>" for t, _ in colunas.values())
    linhas = []
    for _, row in df.iterrows():
        cels = "".join(f"<td>{escape(str(fmt(row[c])))}</td>" for c, (_, fmt) in colunas.items())
        linhas.append(f"<tr>{cels}</tr>")
    return f'<table><thead><tr>{head}</tr></thead><tbody>{"".join(linhas)}</tbody></table>'


def montar_slides(r: dict, t: dict[str, pd.DataFrame]) -> list[dict]:
    q = r["qualidade"]
    slides: list[dict] = []
    total = r["receita_total"]

    # 1. capa
    slides.append({"tipo": "capa", "titulo": "Análise de Vendas do E-commerce",
                   "subtitulo": f"Período: {data_br(r['periodo_inicio'])} a {data_br(r['periodo_fim'])} · {r['dias']} dias"})

    # 2. visão geral
    cards = [
        ("Receita total", brl_k(total)),
        ("Pedidos", num(r["pedidos"])),
        ("Ticket médio", brl(r["ticket_medio"])),
        ("Unidades vendidas", num(r["unidades"])),
        ("Receita média/dia", brl_k(total / r["dias"])),
        ("Clientes ativos", f"{r['clientes_ativos']} de {r['clientes_cadastrados']}"),
        ("Produtos vendidos", f"{r['produtos_vendidos']} de {r['produtos_cadastrados']}"),
        ("Itens por pedido", f"{r['itens_por_pedido']:.2f}".replace(".", ",")),
    ]
    slides.append({"titulo": "Visão geral", "cards": cards, "bullets": [
        f"{num(r['pedidos'])} pedidos em {r['dias']} dias: cerca de {num(r['pedidos'] / r['dias'])} pedidos por dia, volume muito estável.",
        f"Todos os {r['clientes_cadastrados']} clientes cadastrados compraram no período: base pequena e muito recorrente.",
        "Cada pedido tem um único produto (1 linha por venda), com média de "
        f"{r['itens_por_pedido']:.1f}".replace(".", ",") + " unidades.",
    ]})

    # 3. evolução diária
    d = t["receita_diaria"]
    melhor, pior = d.loc[d["total"].idxmax()], d.loc[d["total"].idxmin()]
    metade = len(d) // 2
    var = (d["total"].iloc[metade:].sum() / d["total"].iloc[:metade].sum() - 1) * 100
    slides.append({"titulo": "Evolução diária da receita", "bullets": [
        f"Melhor dia: {data_br(melhor['dia'])} com {brl_k(melhor['total'])}; pior: {data_br(pior['dia'])} com {brl_k(pior['total'])}.",
        f"Média diária de {brl_k(d['total'].mean())}, variação de {pct(d['total'].std() / d['total'].mean() * 100, 0)} (desvio/média).",
        f"Segunda quinzena vs primeira: {'+' if var >= 0 else ''}{pct(var)} de receita.",
    ], "charts": [{"type": "line", "money": True, "labels": [data_br(x)[:5] for x in d["dia"]], "datasets": [
        {"label": "E-commerce", "data": _r(d["ecommerce"])},
        {"label": "Loja física", "data": _r(d["loja_fisica"])},
        {"label": "Total", "data": _r(d["total"])},
    ]}]})

    # 4. canais
    c = t["por_canal"].set_index("canal_venda")
    e, l = c.loc["ecommerce"], c.loc["loja_fisica"]
    slides.append({"titulo": "Canais de venda", "bullets": [
        f"E-commerce gera {pct(e['pct_receita'])} da receita ({brl_k(e['receita'])}) com {num(e['pedidos'])} pedidos.",
        f"Ticket médio do e-commerce ({brl(e['ticket_medio'])}) é {pct((e['ticket_medio'] / l['ticket_medio'] - 1) * 100)} maior que o da loja física ({brl(l['ticket_medio'])}).",
        f"Loja física responde por {pct(l['pct_receita'])} da receita.",
    ], "charts": [
        {"type": "doughnut", "money": True, "labels": ["E-commerce", "Loja física"], "datasets": [
            {"label": "Receita", "data": _r(pd.Series([e["receita"], l["receita"]]))}]},
        {"type": "bar", "money": True, "labels": ["E-commerce", "Loja física"], "datasets": [
            {"label": "Ticket médio", "data": _r(pd.Series([e["ticket_medio"], l["ticket_medio"]]))}]},
    ]})

    # 5. categorias
    cat = t["por_categoria"]
    cv = cat[cat["receita"] > 0]
    top3 = cv.head(3)
    sem_venda = cat.loc[cat["receita"] == 0, "categoria"].tolist()
    bullets = [
        f"{top3.iloc[0]['categoria']} lidera com {pct(top3.iloc[0]['pct_receita'])} da receita; as 3 maiores ({', '.join(top3['categoria'])}) somam {pct(top3['pct_receita'].sum())}.",
        f"Maior ticket médio: {cv.loc[cv['ticket_medio'].idxmax(), 'categoria']} ({brl(cv['ticket_medio'].max())}). "
        f"{cv.loc[cv['pedidos'].idxmax(), 'categoria']} tem mais pedidos ({num(cv['pedidos'].max())}) mas ticket de {brl(cv.loc[cv['pedidos'].idxmax(), 'ticket_medio'])}.",
    ]
    if sem_venda:
        bullets.append(f"Categoria sem nenhuma venda no período: {', '.join(sem_venda)} (ver slide de preços).")
    slides.append({"titulo": "Receita por categoria", "bullets": bullets, "charts": [
        {"type": "bar", "horizontal": True, "stacked": True, "money": True, "labels": cv["categoria"].tolist(), "datasets": [
            {"label": "E-commerce", "data": _r(cv["receita_ecommerce"])},
            {"label": "Loja física", "data": _r(cv["receita_loja_fisica"])},
        ]}]})

    # 6. produtos e marcas
    tp = t["top_produtos"]
    tr = tp[tp["ranking"] == "receita"]
    tu = tp[tp["ranking"] == "unidades"]
    marcas = t["por_marca"].head(10)
    slides.append({"titulo": "Produtos e marcas", "bullets": [
        f"Os 2 produtos líderes ({tr.iloc[0]['nome_produto']} e {tr.iloc[1]['nome_produto']}) somam {pct(tr.head(2)['pct_receita'].sum())} da receita.",
        f"O top 10 de produtos concentra {pct(tr['pct_receita'].sum())} da receita, entre {r['produtos_vendidos']} produtos vendidos.",
        f"Mais vendido em unidades: {tu.iloc[0]['nome_produto']} ({num(tu.iloc[0]['unidades'])} un., ticket {brl(tu.iloc[0]['ticket_medio'])}). Marca líder: {marcas.iloc[0]['marca']} ({pct(marcas.iloc[0]['pct_receita'])}).",
    ], "charts": [
        {"type": "bar", "horizontal": True, "money": True, "title": "Top 10 produtos por receita",
         "labels": tr["nome_produto"].tolist(), "datasets": [{"label": "Receita", "data": _r(tr["receita"])}]},
        {"type": "bar", "horizontal": True, "money": True, "title": "Top 10 marcas por receita",
         "labels": marcas["marca"].tolist(), "datasets": [{"label": "Receita", "data": _r(marcas["receita"])}]},
    ]})

    # 7. geografia
    uf = t["por_estado"]
    slides.append({"titulo": "Receita por estado", "bullets": [
        f"Vendas em {len(uf)} UFs. Líder: {uf.iloc[0]['estado']} com {pct(uf.iloc[0]['pct_receita'])} ({brl_k(uf.iloc[0]['receita'])}).",
        f"Os 5 maiores estados somam {pct(uf.head(5)['pct_receita'].sum())}: receita bem distribuída, puxada pelo nº de clientes em cada UF.",
        f"Maior receita por cliente: {uf.loc[uf['receita_por_cliente'].idxmax(), 'estado']} ({brl_k(uf['receita_por_cliente'].max())}/cliente).",
    ], "charts": [{"type": "bar", "money": True, "labels": uf["estado"].tolist(), "datasets": [
        {"label": "Receita", "data": _r(uf["receita"])}]}]})

    # 8. clientes
    cl = t["clientes"]
    n20 = max(1, round(len(cl) * 0.2))
    a = cl[cl["classe_abc"] == "A"]
    slides.append({"titulo": "Clientes: concentração (Pareto)", "bullets": [
        f"Os 20% maiores clientes ({n20}) geram {pct(cl.head(n20)['pct_receita'].sum())} da receita: concentração baixa, sem dependência de poucos clientes.",
        f"Classe A (80% da receita) reúne {len(a)} dos {len(cl)} clientes.",
        f"Frequência média de {cl['pedidos'].mean():.0f} pedidos por cliente no mês; {pct((cl['canais'] == 2).mean() * 100, 0)} compram nos dois canais.",
    ], "charts": [{"type": "pareto", "money": True, "labels": [n.split()[0] + " " + n.split()[-1] for n in cl["nome_cliente"]],
                   "datasets": [{"label": "Receita", "data": _r(cl["receita"])},
                                {"label": "% acumulado", "data": _r(cl["pct_acumulado"], 1)}]}],
        "tabela": _tabela(cl.head(5), {
            "nome_cliente": ("Cliente", str), "estado": ("UF", str),
            "receita": ("Receita", brl_k), "pedidos": ("Pedidos", num)})})

    # 9. sazonalidade
    s = t["dia_semana_hora"]
    faixas = [c for c in s.columns if "h)" in c]
    tot_faixa = s[faixas].sum()
    melhor_dia = s.loc[s["media_por_dia"].idxmax()]
    pior_dia = s.loc[s["media_por_dia"].idxmin()]
    slides.append({"titulo": "Quando os clientes compram", "bullets": [
        f"Melhor dia da semana (média por dia): {melhor_dia['dia_semana']} ({brl_k(melhor_dia['media_por_dia'])}); mais fraco: {pior_dia['dia_semana']} ({brl_k(pior_dia['media_por_dia'])}).",
        f"Tarde e noite concentram {pct((tot_faixa.iloc[2] + tot_faixa.iloc[3]) / tot_faixa.sum() * 100)} da receita; madrugada só {pct(tot_faixa.iloc[0] / tot_faixa.sum() * 100)}.",
        "Campanhas e atendimento devem priorizar o período das 12h às 24h.",
    ], "charts": [{"type": "bar", "stacked": True, "money": True, "labels": s["dia_semana"].tolist(),
                   "datasets": [{"label": f, "data": _r(s[f])} for f in faixas]}]})

    # 10. preços vs concorrência
    pm = t["preco_vs_mercado"]
    pc = t["por_concorrente"]
    pos = pm.groupby(["categoria", "posicao"]).size().unstack(fill_value=0)
    ordem = ["Mais barato (>5% abaixo)", "Na média (±5%)", "Mais caro (>5% acima)"]
    pos = pos.reindex(columns=ordem, fill_value=0)
    tot_conc = pc[pc["categoria"] == "TOTAL"]
    sem_tenis = pm[pm["categoria"] != "Tênis"]
    tenis = pm[pm["categoria"] == "Tênis"]
    bullets = [
        f"De {len(pm)} produtos monitorados: {num((pm['posicao'] == ordem[0]).sum())} mais baratos, "
        f"{num((pm['posicao'] == ordem[1]).sum())} na média e {num((pm['posicao'] == ordem[2]).sum())} mais caros que a média dos concorrentes.",
    ]
    if len(tenis):
        bullets.append(f"Tênis: todos os {len(tenis)} produtos custam ~{pct(tenis['dif_vs_media_pct'].mean(), 0)} acima da concorrência (o dobro do preço) "
                       "e não tiveram nenhuma venda. Forte indício de erro de preço.")
    dif = sem_tenis["dif_vs_media_pct"].mean()
    bullets.append(f"Sem Tênis, nossos preços ficam em média {pct(abs(dif))} {'acima' if dif >= 0 else 'abaixo'} da média do mercado; "
                   f"concorrente mais agressivo: {tot_conc.loc[tot_conc['pct_mais_baratos'].idxmin(), 'nome_concorrente']}.")
    conc_cat = pc[(pc["categoria"] != "TOTAL") & (pc["categoria"] != "Tênis")].groupby("nome_concorrente")["dif_pct_media"].mean()
    slides.append({"titulo": "Preço vs concorrência", "nota": f"Snapshot de preços coletado em {', '.join(data_br(x) for x in q['datas_coleta_concorrentes'])}.",
                   "bullets": bullets, "charts": [
        {"type": "bar", "horizontal": True, "stacked": True, "title": "Posição de preço por categoria (nº de produtos)",
         "labels": pos.index.tolist(), "datasets": [{"label": o, "data": pos[o].tolist()} for o in ordem],
         "colors": ["#3aa676", "#9aa3ad", "#d9534f"]},
        {"type": "bar", "percent": True, "title": "Nosso preço vs concorrente (dif. média %, sem Tênis)",
         "labels": conc_cat.index.tolist(), "datasets": [{"label": "Diferença %", "data": _r(conc_cat)}]},
    ]})

    # 11. desconto
    ds = t["desconto"]
    dt = ds[ds["canal_venda"] == "todos"].sort_values("desconto_pct", ascending=False)
    dc = ds[ds["canal_venda"] != "todos"].pivot(index="categoria", columns="canal_venda", values="desconto_pct").reindex(dt["categoria"])
    geral = (1 - dt["receita"].sum() / dt["receita_tabela"].sum()) * 100
    perda = dt["receita_tabela"].sum() - dt["receita"].sum()
    mx = dc.stack().idxmax()
    slides.append({"titulo": "Desconto praticado vs preço de tabela", "bullets": [
        f"Desconto médio de {pct(geral)} sobre o preço de tabela: {brl_k(perda)} deixados na mesa no período.",
        f"Cerca de {pct(dt['pct_vendas_com_desconto'].mean(), 0)} das vendas saem abaixo do preço de tabela.",
        f"Maior desconto: {mx[0]} na {'loja física' if mx[1] == 'loja_fisica' else 'e-commerce'} ({pct(dc.loc[mx])}). Revisar a política de desconto do canal.",
    ], "charts": [{"type": "bar", "percent": True, "labels": dc.index.tolist(), "datasets": [
        {"label": "E-commerce", "data": _r(dc["ecommerce"])},
        {"label": "Loja física", "data": _r(dc["loja_fisica"])},
    ]}]})

    # 12. qualidade
    slides.append({"titulo": "Qualidade dos dados", "bullets": [
        f"{q['vendas_produto_sem_cadastro']} vendas ({brl_k(q['receita_produto_sem_cadastro'])}) referem {q['produtos_sem_cadastro']} produtos que não existem no cadastro: mantidas como “Sem cadastro”.",
        f"{q['concorrentes_reparadas']} linha do arquivo de concorrentes estava com todos os campos no 1º campo (separados por espaços) e foi reparada.",
        "Preços usam separadores decimais diferentes entre arquivos (ponto em produtos, vírgula em vendas/concorrentes): normalizados.",
        "Preços de concorrentes vêm de um único dia: a comparação é um retrato, não uma tendência.",
        "Marcas e produtos não batem em vários casos (ex.: “Camisa Social” da Brastemp): revisar o cadastro.",
    ]})

    # 13. conclusões
    conclusoes = [
        f"E-commerce é o motor ({pct(e['pct_receita'], 0)} da receita) e tem ticket maior: priorizar investimento no canal digital.",
        f"{', '.join(top3['categoria'])} somam {pct(top3['pct_receita'].sum(), 0)} da receita: proteger estoque e preço dessas categorias.",
    ]
    if len(tenis):
        conclusoes.append("Corrigir urgentemente os preços de Tênis (≈2× o mercado, zero vendas): receita potencial perdida.")
    conclusoes += [
        f"Revisar descontos, sobretudo {mx[0]} na {'loja física' if mx[1] == 'loja_fisica' else 'e-commerce'}: o desconto médio de {pct(geral)} custou {brl_k(perda)}.",
        f"Concentrar campanhas à tarde/noite (12h–24h) e reforçar a {pior_dia['dia_semana']}, o dia da semana mais fraco.",
        "Base de clientes pequena e fiel (50 ativos): programas de fidelidade e aquisição de novos clientes são o próximo passo.",
        "Saneamento de cadastro (produtos órfãos, marcas inconsistentes) e coleta contínua de preços de concorrentes.",
    ]
    slides.append({"titulo": "Conclusões e recomendações", "bullets": conclusoes, "lista_numerada": True})
    return slides


# ---------------------------------------------------------------- HTML
CSS = """
:root{--bg:#f7f8fa;--card:#ffffff;--fg:#1d2330;--muted:#5d6675;--border:#e3e6eb;--accent:#2a6fdb;
--c1:#2a6fdb;--c2:#e8833a;--c3:#3aa676;--c4:#8b5cf6;--c5:#d9534f;--grid:#e3e6eb}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#12151b;--card:#1b2029;--fg:#e8ebf0;--muted:#9aa3ad;
--border:#2b313c;--accent:#6aa0ff;--c1:#6aa0ff;--c2:#f0a060;--c3:#5cc48f;--c4:#a98bfa;--c5:#ef7a76;--grid:#2b313c}}
*{box-sizing:border-box}
html{scroll-snap-type:y mandatory}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
section{min-height:100vh;scroll-snap-align:start;padding:48px max(16px,5vw);display:flex;flex-direction:column;justify-content:center;gap:20px;
border-bottom:1px solid var(--border)}
h1{font-size:clamp(2rem,5vw,3.4rem);margin:0;line-height:1.1}
h2{font-size:clamp(1.4rem,3vw,2.1rem);margin:0}
.num{color:var(--muted);font-size:.85rem;letter-spacing:.08em;text-transform:uppercase}
.capa{background:linear-gradient(135deg,var(--accent),var(--c4));color:#fff}
.capa .sub{font-size:1.2rem;opacity:.9}
.grid{display:grid;grid-template-columns:minmax(260px,1fr) 2fr;gap:24px;align-items:start}
.grid.dois{grid-template-columns:1fr 1fr}
ul,ol{margin:0;padding-left:1.2em}li{margin:.4em 0}
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px}
.chart{position:relative;height:min(52vh,440px)}
.chart-title{font-size:.9rem;color:var(--muted);margin:0 0 8px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
.kpi .v{font-size:1.6rem;font-weight:700}.kpi .l{color:var(--muted);font-size:.85rem}
.nota{color:var(--muted);font-size:.85rem}
table{border-collapse:collapse;width:100%;font-size:.85rem;margin-top:12px}
th,td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:left}
td:nth-child(n+3),th:nth-child(n+3){text-align:right}
.conclusoes li{font-size:1.1rem}
#pos{position:fixed;right:16px;bottom:12px;color:var(--muted);font-size:.8rem;background:var(--card);border:1px solid var(--border);
border-radius:999px;padding:4px 10px}
@media (max-width:900px){.grid,.grid.dois{grid-template-columns:1fr}html{scroll-snap-type:none}.chart{height:340px}}
"""

JS = r"""
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const PAL = ['--c1','--c2','--c3','--c4','--c5'].map(css);
const brl = v => 'R$ ' + Number(v).toLocaleString('pt-BR',{maximumFractionDigits:0});
const brlFull = v => Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const pctf = v => Number(v).toLocaleString('pt-BR',{maximumFractionDigits:1}) + '%';
Chart.defaults.color = css('--muted');
Chart.defaults.borderColor = css('--grid');
Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;

function build(el, s){
  const colors = s.colors || PAL;
  const fmtTick = s.money ? brl : s.percent ? pctf : (v => v);
  const fmtTip = s.money ? brlFull : s.percent ? pctf : (v => v);
  const horiz = !!s.horizontal;
  let type = s.type, datasets, options = {responsive:true, maintainAspectRatio:false,
    plugins:{legend:{display: s.datasets.length > 1 || type==='doughnut', position:'bottom'},
      tooltip:{callbacks:{label: c => `${c.dataset.label}: ${fmtTip(c.raw)}`}}}};
  if (type === 'doughnut'){
    datasets = s.datasets.map(d => ({...d, backgroundColor: colors, borderColor: css('--card')}));
    options.plugins.tooltip.callbacks.label = c => `${c.label}: ${fmtTip(c.raw)}`;
  } else if (type === 'pareto'){
    type = 'bar';
    datasets = [
      {...s.datasets[0], backgroundColor: colors[0], yAxisID:'y', order:2},
      {...s.datasets[1], type:'line', borderColor: colors[1], backgroundColor: colors[1], yAxisID:'y1', pointRadius:0, order:1,
       tooltip:{callbacks:{label: c => `% acumulado: ${pctf(c.raw)}`}}}];
    options.plugins.legend.display = true;
    options.scales = {x:{ticks:{display:false},grid:{display:false}},
      y:{ticks:{callback: brl}}, y1:{position:'right', min:0, max:100, grid:{display:false}, ticks:{callback: pctf}}};
    options.plugins.tooltip.callbacks.label = c => c.datasetIndex ? `% acumulado: ${pctf(c.raw)}` : `Receita: ${brlFull(c.raw)}`;
  } else {
    datasets = s.datasets.map((d,i) => ({...d,
      backgroundColor: s.datasets.length === 1 && s.percent ? d.data.map(v => v < 0 ? colors[2] : colors[4] || colors[1]) : colors[i % colors.length],
      borderColor: colors[i % colors.length], borderRadius: type==='bar' ? 4 : 0,
      pointRadius: type==='line' ? 2 : undefined, tension: .25,
      borderWidth: type==='line' ? (d.label==='Total' ? 3 : 2) : 0}));
    const val = {ticks:{callback: fmtTick}, stacked: !!s.stacked, beginAtZero:true};
    const cat = {stacked: !!s.stacked, grid:{display:false}, ticks:{autoSkip: !horiz}};
    if (horiz){ options.indexAxis = 'y'; options.scales = {x: val, y: cat}; }
    else options.scales = {x: cat, y: val};
  }
  new Chart(el, {type, data:{labels: s.labels, datasets}, options});
}

const lazy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting && !e.target.dataset.done){
    e.target.dataset.done = 1; build(e.target, CHARTS[e.target.dataset.id]); lazy.unobserve(e.target);
  }}), {rootMargin:'200px'});
document.querySelectorAll('canvas[data-id]').forEach(c => lazy.observe(c));

const secs = [...document.querySelectorAll('section')];
const pos = document.getElementById('pos');
const atual = () => secs.reduce((b,s,i) => Math.abs(s.getBoundingClientRect().top) < Math.abs(secs[b].getBoundingClientRect().top) ? i : b, 0);
const upd = () => pos.textContent = `${atual()+1} / ${secs.length}`;
addEventListener('scroll', upd, {passive:true}); upd();
addEventListener('keydown', e => {
  const k = e.key; let d = 0;
  if (['ArrowRight','ArrowDown','PageDown',' '].includes(k)) d = 1;
  if (['ArrowLeft','ArrowUp','PageUp'].includes(k)) d = -1;
  if (!d) return;
  e.preventDefault();
  const i = Math.min(secs.length-1, Math.max(0, atual()+d));
  secs[i].scrollIntoView({behavior:'smooth'});
});
"""


def gerar_html(r: dict, t: dict[str, pd.DataFrame]) -> str:
    slides = montar_slides(r, t)
    charts: list[dict] = []
    partes = []
    n = len(slides)
    for i, s in enumerate(slides, 1):
        if s.get("tipo") == "capa":
            partes.append(f'<section class="capa"><div class="num">Apresentação · dados de e-commerce</div>'
                          f'<h1>{escape(s["titulo"])}</h1><div class="sub">{escape(s["subtitulo"])}</div>'
                          f'<div class="sub">Use ↓ / → para avançar</div></section>')
            continue
        tag = "ol" if s.get("lista_numerada") else "ul"
        bullets = "".join(f"<li>{escape(b)}</li>" for b in s.get("bullets", []))
        texto = f'<div class="card"><{tag}>{bullets}</{tag}>'
        if s.get("nota"):
            texto += f'<p class="nota">{escape(s["nota"])}</p>'
        texto += s.get("tabela", "") + "</div>"
        corpo = ""
        if s.get("cards"):
            kpis = "".join(f'<div class="card kpi"><div class="v">{escape(v)}</div><div class="l">{escape(l)}</div></div>'
                           for l, v in s["cards"])
            corpo = f'<div class="cards">{kpis}</div>{texto}'
        elif s.get("charts"):
            blocos = []
            for c in s["charts"]:
                charts.append(c)
                titulo = f'<p class="chart-title">{escape(c["title"])}</p>' if c.get("title") else ""
                blocos.append(f'<div class="card">{titulo}<div class="chart"><canvas data-id="{len(charts) - 1}" '
                              f'role="img" aria-label="{escape(c.get("title", s["titulo"]))}"></canvas></div></div>')
            if len(blocos) == 1:
                corpo = f'<div class="grid">{texto}{blocos[0]}</div>'
            else:
                corpo = f'{texto}<div class="grid dois">{"".join(blocos)}</div>'
        else:
            corpo = f'<div class="{"conclusoes" if s.get("lista_numerada") else ""}">{texto}</div>'
        partes.append(f'<section><div class="num">{i:02d} / {n:02d}</div><h2>{escape(s["titulo"])}</h2>{corpo}</section>')

    dados_js = json.dumps(charts, ensure_ascii=False).replace("</", "<\\/")
    return f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Análise de Vendas</title>
<style>{CSS}</style>
</head>
<body>
{''.join(partes)}
<div id="pos"></div>
<script src="{CHART_JS}"></script>
<script>const CHARTS = {dados_js};
{JS}</script>
</body>
</html>
"""
