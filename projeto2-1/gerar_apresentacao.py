"""Gera os KPIs (output/kpis/) e a apresentação HTML (output/apresentacao.html).

Uso: python gerar_apresentacao.py
"""
from __future__ import annotations

import json
from pathlib import Path

from src.apresentacao import gerar_html
from src.carregar import carregar
from src.kpis import calcular

OUT = Path(__file__).resolve().parent / "output"


def main() -> None:
    dados = carregar()
    resumo, tabelas = calcular(dados)

    kpi_dir = OUT / "kpis"
    kpi_dir.mkdir(parents=True, exist_ok=True)
    (kpi_dir / "resumo.json").write_text(json.dumps(resumo, ensure_ascii=False, indent=2), encoding="utf-8")
    for nome, df in tabelas.items():
        df.round(4).to_csv(kpi_dir / f"{nome}.csv", index=False, encoding="utf-8")

    html_path = OUT / "apresentacao.html"
    html_path.write_text(gerar_html(resumo, tabelas), encoding="utf-8")

    print(f"KPIs: {len(tabelas) + 1} arquivos em {kpi_dir}")
    print(f"Apresentação: {html_path}")


if __name__ == "__main__":
    main()
