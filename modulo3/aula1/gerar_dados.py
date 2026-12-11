"""Gera um arquivo vendas.csv de exemplo."""

import random
from datetime import date, timedelta

import pandas as pd

random.seed(42)

produtos = {
    "Notebook": ("Eletrônicos", 3500.0),
    "Mouse": ("Acessórios", 80.0),
    "Teclado": ("Acessórios", 150.0),
    "Monitor": ("Eletrônicos", 1200.0),
    "Headset": ("Acessórios", 250.0),
    "Cadeira Gamer": ("Móveis", 1100.0),
    "Mesa": ("Móveis", 700.0),
}
regioes = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"]
vendedores = ["Ana", "Bruno", "Carla", "Diego", "Elisa"]

inicio = date(2025, 1, 1)
linhas = []
for i in range(1, 501):
    produto = random.choice(list(produtos))
    categoria, preco = produtos[produto]
    quantidade = random.randint(1, 10)
    linhas.append(
        {
            "id_venda": i,
            "data": inicio + timedelta(days=random.randint(0, 364)),
            "produto": produto,
            "categoria": categoria,
            "regiao": random.choice(regioes),
            "vendedor": random.choice(vendedores),
            "quantidade": quantidade,
            "preco_unitario": preco,
            "total": round(quantidade * preco, 2),
        }
    )

pd.DataFrame(linhas).sort_values("data").to_csv("vendas.csv", index=False)
print("vendas.csv gerado com", len(linhas), "linhas")
