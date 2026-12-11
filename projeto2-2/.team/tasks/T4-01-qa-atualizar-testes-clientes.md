status: pronta
dono: T5-qa
depende-de: QA-02 (resolvido por T4-clientes)

# Atualizar tests/clientes.test.ts após QA-02

1. Remover `canalPorCliente` do import (linha 10) e o `describe("canalPorCliente")`. A função foi removida por decisão do líder (LGPD), e hoje esse import quebra o `npm run typecheck` (TS2305).
2. Trocar `it.fails("ordena internamente…")` por `it`, porque QA-02.05 foi corrigido.
3. No teste "diasJanela conta só dias com venda", esperar `30`, porque agora são dias de calendário (QA-02.04).
4. Sugestões de testes novos:
   - `pseudonimo`: ("cus_71308b76151a", "Sra, Sarah Teixeira") deve dar "Cliente 71308b · S. T."; nome vazio deve dar "Cliente 71308b".
   - `ClienteResumo.cadastrado`.
   - `nivelConcentracao`, nos limiares 1,5 e 2,0.
   - `inicioJanela`.
