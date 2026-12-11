# Feature Specification: Jogo de Abertura de Boosters Pokémon

**Feature Branch**: `001-pokemon-booster-opening`

**Created**: 2026-10-23

**Status**: Draft

**Input**: User description: "Crie um jogo web de abrir boosters do Pokémon" + complementos: "dupla arte
secreta 4.5%, legendária 0.5%. Coleção, compra de boosters."

## Clarifications

### Session 2026-10-23

- Q: As probabilidades de raridade valem por carta ou por booster? → A: Por booster, com carta
  de destaque garantida: cartas 1–4 são Comum (70%) ou Incomum (30%); a carta 5 (destaque) é
  Rara 95%, Dupla Arte Secreta 4,5% ou Lendária 0,5%.
- Q: Como o jogador obtém mais moedas? → A: Recompensa diária de 300 moedas ao abrir o jogo (uma
  vez por dia de calendário) + venda de cartas duplicadas com valor por raridade.
- Q: Quais informações de jogo cada carta exibe além de nome, número, raridade e imagem? →
  A: Tipo elemental e HP, com filtro por tipo na coleção.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Abrir um booster (Priority: P1)

O jogador possui um booster e o abre. As cartas são reveladas uma a uma, com destaque visual
proporcional à raridade (cartas Dupla Arte Secreta e Lendária recebem uma revelação especial).
Ao final, o jogador vê o resumo do booster aberto.

**Why this priority**: é o núcleo do jogo; sem a abertura não existe experiência nem coleção.

**Independent Test**: com um saldo inicial que permite ao menos um booster, o jogador abre um
booster e vê suas cartas reveladas com a raridade de cada uma identificada.

**Acceptance Scenarios**:

1. **Given** o jogador tem 1 booster disponível, **When** escolhe abrir, **Then** o booster é
   consumido e as cartas do booster são reveladas em sequência.
2. **Given** a revelação está em andamento, **When** o jogador toca/clica para avançar ou pular,
   **Then** a próxima carta (ou todas as restantes) é exibida.
3. **Given** uma carta Lendária é sorteada, **When** ela é revelada, **Then** recebe destaque
   visual exclusivo, diferente de todas as outras raridades.
4. **Given** um booster foi aberto, **When** o jogador recarrega a página, **Then** o booster não
   volta a estar disponível e as cartas obtidas continuam na coleção.

---

### User Story 2 - Comprar boosters (Priority: P2)

O jogador usa moedas do jogo para comprar boosters em uma loja. O saldo de moedas e a quantidade
de boosters possuídos ficam sempre visíveis.

**Why this priority**: é o laço de progressão que permite continuar abrindo boosters.

**Independent Test**: com saldo conhecido, o jogador compra um booster e verifica que o saldo
diminuiu exatamente pelo preço e que o inventário de boosters aumentou em 1.

**Acceptance Scenarios**:

1. **Given** saldo ≥ preço do booster, **When** o jogador compra 1 booster, **Then** o saldo é
   debitado pelo preço e o booster aparece no inventário.
2. **Given** saldo < preço do booster, **When** o jogador tenta comprar, **Then** a compra é
   bloqueada e uma mensagem informa quanto falta.
3. **Given** o jogador comprou boosters, **When** recarrega a página, **Then** saldo e inventário
   permanecem iguais.
4. **Given** o jogador ainda não abriu o jogo no dia de calendário atual, **When** abre o jogo,
   **Then** recebe 300 moedas uma única vez e vê um aviso da recompensa diária.
5. **Given** o jogador já recebeu a recompensa hoje, **When** recarrega a página, **Then** não
   recebe a recompensa novamente e vê quando a próxima estará disponível.

---

### User Story 3 - Ver a coleção (Priority: P3)

O jogador acessa a coleção, onde vê todas as cartas do catálogo: as obtidas (com quantidade de
cópias) e as ainda não obtidas (como silhueta/bloqueadas), além do progresso de conclusão.

**Why this priority**: dá objetivo de longo prazo e sentido às aberturas, mas depende das
aberturas para ter conteúdo.

**Independent Test**: após abrir boosters, a coleção mostra exatamente as cartas obtidas com as
contagens corretas e o percentual de conclusão coerente.

**Acceptance Scenarios**:

1. **Given** o jogador obteve 2 cópias de uma carta, **When** abre a coleção, **Then** a carta
   aparece desbloqueada com a indicação "×2".
2. **Given** uma carta nunca foi obtida, **When** o jogador vê a coleção, **Then** ela aparece
   bloqueada, sem revelar a arte.
3. **Given** a coleção tem cartas de várias raridades e tipos, **When** o jogador filtra por
   raridade e/ou tipo, **Then** apenas cartas que atendem a todos os filtros são exibidas.
4. **Given** o jogador obteve N cartas distintas de um catálogo de T cartas, **When** vê a
   coleção, **Then** o progresso exibido é N/T (e o percentual correspondente).
5. **Given** o jogador tem 3 cópias de uma carta Rara, **When** vende as duplicatas, **Then**
   2 cópias são removidas, o saldo aumenta em 60 moedas e 1 cópia permanece na coleção.
6. **Given** o jogador tem apenas 1 cópia de uma carta, **When** tenta vendê-la, **Then** a ação
   não está disponível.

---

### Edge Cases

- O armazenamento do navegador está vazio, bloqueado (modo privado) ou corrompido: o jogo inicia
  com o estado padrão (saldo inicial, coleção vazia) e avisa que o progresso pode não ser salvo.
- O jogador fecha/recarrega a página no meio da revelação: o booster já é considerado aberto e
  todas as suas cartas já estão na coleção (não há perda nem duplicação).
- Cliques repetidos rápidos em "comprar" ou "abrir": cada clique é processado uma única vez,
  sem débito duplo nem abertura de dois boosters por um.
- Saldo exatamente igual ao preço: a compra é permitida e o saldo vai a zero.
- O relógio do dispositivo é atrasado (data anterior à da última recompensa): nenhuma recompensa
  é concedida até que a data local seja posterior à última recompensa registrada.
- O jogo fica aberto durante a virada da meia-noite: a recompensa do novo dia é concedida na
  próxima vez que o jogo for aberto ou recarregado.
- Dados salvos de uma versão anterior do jogo: são migrados ou, se impossível, o jogador é avisado
  antes de qualquer reset.
- Uso em tela de 320px de largura: abertura, loja e coleção permanecem utilizáveis sem rolagem
  horizontal.

## Requirements *(mandatory)*

### Functional Requirements

**Abertura e raridade**

- **FR-001**: Cada booster MUST conter 5 cartas: 4 cartas comuns de slot (posições 1–4) e
  1 carta de destaque (posição 5), revelada por último.
- **FR-002**: O sistema MUST sortear a raridade por slot, de forma independente:
  - Slots 1–4: Comum 70%; Incomum 30%.
  - Slot 5 (destaque): Rara 95%; Dupla Arte Secreta 4,5%; Lendária 0,5%.
  Assim, todo booster contém ao menos 1 carta Rara ou superior, e Dupla Arte Secreta e Lendária
  só aparecem no slot de destaque (no máximo 1 por booster).
- **FR-003**: Após sortear a raridade, o sistema MUST escolher uma carta dessa raridade do
  catálogo com probabilidade uniforme entre as cartas daquela raridade.
- **FR-004**: As tabelas de probabilidades de cada slot MUST ser configuráveis como dado e
  validadas (valores não negativos, soma igual a 100% em cada tabela); configuração inválida MUST
  impedir o início do jogo com mensagem clara.
- **FR-005**: O sorteio MUST ser reprodutível sob teste: dada a mesma semente, a sequência de
  boosters gerados MUST ser idêntica.
- **FR-006**: A revelação MUST permitir avançar carta a carta e pular para o resumo.
- **FR-007**: Cada raridade MUST ter identificação visual distinta; Dupla Arte Secreta e Lendária
  MUST ter animação/efeito de revelação especial.
- **FR-008**: O jogo MUST exibir ao jogador as probabilidades de cada raridade (transparência).

**Economia e compra**

- **FR-009**: O jogador MUST iniciar com 500 moedas e 1 booster gratuito; o primeiro acesso
  conta como a recompensa diária daquele dia (não concede 300 moedas adicionais).
- **FR-010**: Um booster MUST custar 100 moedas; o jogador MUST poder comprar 1 ou 10 boosters
  por vez, se tiver saldo.
- **FR-011**: O jogador MUST receber uma recompensa diária de 300 moedas ao abrir o jogo, no
  máximo uma vez por dia de calendário (data local do dispositivo). Se a data atual for igual ou
  anterior à data da última recompensa, nada é concedido. A recompensa não acumula por dias
  ausentes.
- **FR-011a**: O jogador MUST poder vender cópias duplicadas de uma carta, mantendo sempre ao
  menos 1 cópia. Valor por cópia vendida: Comum 5; Incomum 10; Rara 30; Dupla Arte Secreta 150;
  Lendária 500 moedas. Os valores MUST ser configuráveis como dado.
- **FR-011b**: O jogador MUST poder vender as duplicatas de uma carta específica ou todas as
  duplicatas da coleção de uma vez, vendo antes o total de moedas a receber e confirmando
  quando a venda incluir alguma Dupla Arte Secreta ou Lendária.
- **FR-012**: Compras, aberturas, vendas e recompensas MUST ser atômicas: ou saldo, inventário e
  coleção são todos atualizados, ou nenhum é.

**Coleção**

- **FR-013**: A coleção MUST listar todas as cartas do catálogo, indicando obtidas (com contagem
  de cópias) e não obtidas (bloqueadas, sem revelar a arte).
- **FR-014**: A coleção MUST permitir filtrar por raridade e por tipo elemental (filtros
  combináveis) e ordenar por número do catálogo, raridade ou HP.
- **FR-014a**: Cada carta MUST exibir tipo elemental e HP (valor inteiro positivo, múltiplo de
  10) na revelação, na coleção (apenas cartas obtidas) e na visualização ampliada. Tipos
  suportados: Planta, Fogo, Água, Elétrico, Psíquico, Lutador, Sombrio, Metal, Dragão, Incolor.
- **FR-015**: A coleção MUST exibir o progresso (cartas distintas obtidas / total do catálogo) no
  geral e por raridade.
- **FR-016**: O jogador MUST poder ver uma carta obtida em tamanho ampliado.

**Persistência e plataforma**

- **FR-017**: Saldo, boosters possuídos, coleção e data da última recompensa diária MUST persistir
  entre sessões no próprio dispositivo, sem necessidade de conta ou conexão com servidor.
- **FR-018**: O jogador MUST poder reiniciar o progresso, mediante confirmação explícita.
- **FR-019**: Todas as telas MUST ser utilizáveis de 320px de largura até desktop, com toque e
  teclado.

### Key Entities *(include if feature involves data)*

- **Carta**: item do catálogo; número (único), nome do Pokémon, raridade, tipo elemental, HP,
  imagem.
- **Raridade**: Comum, Incomum, Rara, Dupla Arte Secreta, Lendária; possui probabilidade de
  sorteio por slot, valor de venda e estilo visual.
- **Booster**: pacote de 5 cartas; pode estar no inventário (fechado) ou ter sido aberto
  (gerando um resultado com 5 cartas).
- **Carteira**: saldo de moedas do jogador.
- **Coleção**: para cada carta, quantidade de cópias obtidas e data da primeira obtenção.
- **Estado do Jogador**: agrega carteira, inventário de boosters, coleção e marcos de tempo
  (data da última recompensa diária), com versão de formato para migração.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um novo jogador consegue abrir seu primeiro booster em até 3 interações a partir da
  tela inicial, sem instruções.
- **SC-002**: Em uma simulação de 1.000.000 de boosters, a frequência observada de cada raridade
  em cada slot fica dentro de ±0,1 ponto percentual da probabilidade configurada (ex.: Lendária
  entre 0,4% e 0,6% no slot de destaque), e 100% dos boosters têm ao menos 1 carta Rara ou
  superior.
- **SC-003**: 100% do progresso (saldo, boosters, coleção) é preservado após recarregar a página
  ou fechar e reabrir o navegador.
- **SC-004**: Comprar um booster e iniciar sua abertura leva menos de 10 segundos para o jogador.
- **SC-005**: Todas as telas são utilizáveis sem rolagem horizontal em larguras de 320px, 375px,
  768px e 1280px.
- **SC-006**: A revelação de cada carta responde à interação do jogador em menos de 1 segundo
  percebido.

## Assumptions

- Jogo single-player, sem contas, sem multiplayer, sem troca entre jogadores e sem dinheiro real;
  "moedas" são exclusivamente fictícias.
- O catálogo é um conjunto fixo e local de cartas (estimado em ~50 cartas, distribuídas entre as
  5 raridades, com ao menos 1 Lendária e algumas Dupla Arte Secreta), com imagens armazenadas
  junto ao jogo.
- A divisão Comum 70% / Incomum 30% nos slots 1–4 é um padrão de balanceamento ajustável;
  as taxas do slot de destaque (4,5% e 0,5%) foram definidas pelo usuário.
- Tamanho do booster (5 cartas), preço (100 moedas) e saldo inicial (500 moedas + 1 booster) são
  padrões de balanceamento ajustáveis.
- Não há garantia de raridade mínima por booster ("pity") nesta versão.
- Uso de nomes e imagens de Pokémon é para fins educacionais/não comerciais.
- Progresso é por dispositivo/navegador; limpar os dados do navegador apaga o progresso.
