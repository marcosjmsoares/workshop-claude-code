# Contrato: Telas e interações

Aplicação de página única com navegação por abas (rodapé no mobile, topo a partir de 768px).
Saldo de moedas e quantidade de boosters ficam sempre visíveis no cabeçalho.

| Tela | Rota (hash) | Conteúdo | Requisitos |
|------|-------------|----------|------------|
| Início | `#/` | Booster em destaque, botão **Abrir booster** (desabilitado se 0), atalho para Loja, aviso de recompensa diária | FR-009, FR-011, SC-001 |
| Abertura | `#/open` | Revelação sequencial das 5 cartas; **Próxima** / **Pular**; resumo final com **Abrir outro** e **Ver coleção** | FR-001, FR-006, FR-007 |
| Loja | `#/shop` | Comprar 1 (100) ou 10 (1000); tabela de probabilidades por slot; mensagem "faltam X moedas" | FR-008, FR-010 |
| Coleção | `#/collection` | Grade de cartas (obtidas com ×N; não obtidas como silhueta), filtros raridade + tipo, ordenação (número/raridade/HP), progresso geral e por raridade, **Vender duplicatas** (por carta e todas) | FR-011a/b, FR-013–FR-016 |
| Carta ampliada | diálogo sobre a Coleção | Imagem grande, nome, nº, raridade, tipo, HP, cópias, vender duplicatas | FR-014a, FR-016 |
| Configurações | `#/settings` | **Reiniciar progresso** com confirmação digitando "REINICIAR" | FR-018 |

## Interações

- Revelação: clique/toque na carta, Enter ou Espaço → próxima; Esc ou **Pular** → resumo.
- Slot 5 é revelado por último com animação especial para DAS (dourada) e Lendária (exclusiva
  arco-íris); com `prefers-reduced-motion`, apenas destaque estático.
- Botões de ação ficam desabilitados enquanto a operação é processada (sem duplo processamento).
- Venda que inclua DAS ou Lendária exige diálogo de confirmação mostrando o total.

## Avisos (toasts / banners)

| Situação | Mensagem |
|----------|----------|
| Recompensa diária concedida | "+300 moedas! Volte amanhã para mais." |
| Storage indisponível / falha ao salvar | "Seu progresso pode não ser salvo neste navegador." |
| Save corrompido | Diálogo: "Não foi possível ler seu progresso. Começar de novo?" |
| Save de versão mais nova | "Este progresso é de uma versão mais nova do jogo." (sem sobrescrever) |
| Config inválida | Tela de erro com a lista de problemas (FR-004) |

## Breakpoints verificados

320, 375, 768 e 1280 px: sem rolagem horizontal; alvos ≥ 44×44 px.
