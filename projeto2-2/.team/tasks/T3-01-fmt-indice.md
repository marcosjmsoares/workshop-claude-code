status: pronta
dono: T1-lider
depende-de: —

# Pedido do T3-pricing: formatador de índice com 2 casas

`lib/format.ts` não tem formatador de número com 2 casas decimais (índice de preço "1,07"). `fmtDec` só tem 1 casa.
Hoje `sections/pricing/index.tsx` usa um helper local `fmtIndice` com `toLocaleString("pt-BR", { min/max 2 casas })`.

Pedido: adicionar em `lib/format.ts`
```ts
const dec2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtDec2 = (v: number) => dec2.format(v);
```
Quando existir, T3 troca o helper local por `fmtDec2`.


## Resolução (líder)
`fmtDec2` adicionado em lib/format.ts.
