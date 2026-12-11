status: pronta
dono: T1-lider
depende-de: —

# Registrar exceção no DESIGN_SYSTEM: grid em barras horizontais

`sections/clientes/charts/RankingHorizontalChart.tsx` usa `<CartesianGrid {...GRID} vertical horizontal={false} />`. Em barras horizontais o eixo de valor é o X, então a grade útil é a vertical.

Pedidos (QA-02.09):
- Registrar a regra como "grid só no eixo de valor".
- Registrar também a altura `max(CHART_HEIGHT, n×22+40)` para rankings horizontais longos, como o de 22 estados.


## Resolução (líder)
Registrado em .team/DESIGN_SYSTEM.md (grid no eixo de valor + altura variável).
