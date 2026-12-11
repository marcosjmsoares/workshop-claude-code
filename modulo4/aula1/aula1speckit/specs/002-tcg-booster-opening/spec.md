# Feature Specification: Abertura de Boosters Pokémon TCG — Set 151

**Feature Branch**: `002-tcg-booster-opening`

**Created**: 2026-10-23

**Status**: Draft

**Input**: User description: "Crie um jogo web de abrir boosters do Pokémon TCG. Antes de tudo,
escreva um script Python (download_cards.py) que baixe todas as cartas do set 151 da API
pokemontcg.io (filtro set.id:sv3pt5) e organize em ./assets/ em 7 pastas por raridade
[...]. Cada pacote tem 6 cartas únicas, exibidas da mais comum até a mais rara, com animação de
revelação carta por carta. As 4 primeiras são sempre comuns; a 5ª é incomum (90%) ou rara (10%);
a 6ª: rara 60%, dupla rara 25%, arte secreta 10%, dupla arte secreta 4,5%, legendária 0,5%.
Coleção persistente com filtros por raridade e contagem de cópias. Front-end puro, responsivo,
sem backend. Fora do escopo: trocas, batalhas, login, compra de boosters."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preparar o acervo de cartas do set 151 (Priority: P1)

Antes do jogo existir, o mantenedor executa um utilitário de linha de comando
(`download_cards.py`) que obtém todas as cartas do set Pokémon TCG "151" a partir do serviço
público de dados de cartas, baixa a imagem de cada uma e a guarda localmente em `./assets/`,
dentro de uma de 7 pastas de raridade do jogo. A partir daí o jogo funciona apenas com esses
arquivos locais.

**Why this priority**: sem o acervo local não há cartas para sortear nem exibir; é pré-requisito
de todas as outras histórias (o usuário pediu explicitamente que seja feito "antes de tudo").

**Independent Test**: com conexão à internet e pasta `./assets/` vazia, executar o utilitário e
verificar que cada carta do set existe como arquivo `.jpg` exatamente na pasta correspondente à
sua raridade, e que um relatório final informa quantas cartas foram salvas por pasta.

**Acceptance Scenarios**:

1. **Given** `./assets/` vazia, **When** o utilitário é executado, **Then** todas as cartas do
   set 151 são salvas como `.jpg`, cada uma em exatamente uma das 7 pastas, segundo a tabela de
   mapeamento de raridades (FR-002).
2. **Given** o set retorna mais cartas do que cabem em uma página de resultados, **When** o
   utilitário é executado, **Then** todas as páginas são percorridas e nenhuma carta fica de fora.
3. **Given** as cartas já foram baixadas, **When** o utilitário é executado de novo, **Then**
   arquivos existentes não são baixados novamente e o resultado final é idêntico.
4. **Given** uma carta tem uma raridade fora da tabela de mapeamento, **When** o utilitário é
   executado, **Then** a carta não é salva e aparece no relatório final como "raridade não
   mapeada", e o utilitário termina indicando falha.
5. **Given** a rede falha no meio do download, **When** o utilitário termina, **Then** ele
   informa quais cartas faltaram e indica falha; uma nova execução completa só as que faltam.

---

### User Story 2 - Abrir um booster (Priority: P2)

O jogador abre um booster gratuitamente. As 6 cartas são reveladas uma a uma, da mais comum até
a mais rara, com uma animação de revelação; cartas mais raras recebem destaque visual maior. Ao
final, o jogador vê o resumo das 6 cartas e pode abrir outro booster.

**Why this priority**: é o núcleo da experiência do jogo.

**Independent Test**: com o acervo preparado, abrir um booster e verificar que vêm 6 cartas
distintas, que as 4 primeiras são Comuns, a 5ª é Incomum ou Rara, a 6ª é Rara ou superior, e que
a revelação acontece carta por carta na ordem de raridade.

**Acceptance Scenarios**:

1. **Given** o jogo está aberto, **When** o jogador escolhe abrir um booster, **Then** um pacote
   de 6 cartas é gerado e a revelação começa pela 1ª carta.
2. **Given** a revelação está em andamento, **When** o jogador toca/clica ou usa o teclado para
   avançar, **Then** a próxima carta é revelada com animação.
3. **Given** a revelação está em andamento, **When** o jogador escolhe pular, **Then** todas as
   cartas restantes são exibidas no resumo imediatamente.
4. **Given** um booster qualquer, **When** suas cartas são inspecionadas, **Then** nenhuma carta
   aparece duas vezes no mesmo booster.
5. **Given** a 6ª carta é Dupla Arte Secreta ou Lendária, **When** ela é revelada, **Then** recebe
   destaque visual exclusivo, mais intenso que o das demais raridades.
6. **Given** o jogador terminou de ver um booster, **When** escolhe abrir outro, **Then** um novo
   booster é gerado sem custo e sem limite de quantidade.

---

### User Story 3 - Ver a coleção (Priority: P3)

O jogador acessa a coleção, onde vê as cartas que já obteve com a quantidade de cópias de cada
uma, filtra por raridade e acompanha quantas cartas do set já possui. A coleção continua igual
após fechar e reabrir o jogo.

**Why this priority**: dá propósito às aberturas, mas depende delas para ter conteúdo.

**Independent Test**: abrir alguns boosters, anotar as cartas obtidas, recarregar a página e
verificar que a coleção mostra exatamente essas cartas com as contagens corretas, e que o filtro
por raridade exibe somente cartas da raridade escolhida.

**Acceptance Scenarios**:

1. **Given** o jogador obteve a mesma carta em 3 boosters diferentes, **When** abre a coleção,
   **Then** a carta aparece uma vez com a indicação "×3".
2. **Given** o jogador abriu boosters, **When** fecha e reabre o navegador, **Then** a coleção e
   as contagens permanecem idênticas.
3. **Given** a coleção tem cartas de várias raridades, **When** o jogador seleciona um filtro de
   raridade, **Then** apenas cartas daquela raridade são exibidas; ao limpar o filtro, todas
   voltam.
4. **Given** o jogador possui N cartas distintas de um set com T cartas, **When** vê a coleção,
   **Then** o progresso exibido é N/T, no total e por raridade.
5. **Given** uma carta ainda não foi obtida, **When** o jogador vê a coleção, **Then** ela aparece
   como bloqueada, sem revelar a arte.

---

### Edge Cases

- **Raridade com poucas cartas**: se a 5ª e a 6ª carta sortearem a mesma raridade (Rara), devem
  ser cartas diferentes; o sorteio repete a escolha da carta (não da raridade) até obter uma
  carta ainda não presente no pacote.
- **Raridade sem cartas no acervo**: se uma raridade com probabilidade > 0 não tiver nenhuma
  carta (ou tiver menos cartas do que o pacote exige, como menos de 4 Comuns), o jogo não inicia e
  exibe uma mensagem clara indicando o problema no acervo.
- **Acervo ausente**: se o utilitário ainda não foi executado, o jogo mostra uma mensagem
  orientando a prepará-lo, em vez de quebrar.
- **Armazenamento indisponível, cheio ou corrompido** (ex.: modo privado): o jogo funciona, avisa
  que a coleção pode não ser salva e nunca apaga dados existentes sem aviso.
- **Recarregar durante a revelação**: o booster é considerado aberto no momento em que é gerado;
  todas as 6 cartas já estão na coleção, sem perda nem duplicação.
- **Cliques rápidos repetidos** em "abrir booster": cada booster é gerado e contado uma única vez.
- **Imagem de carta ausente ou ilegível**: a carta é exibida com um verso/placeholder e seu nome,
  sem quebrar a revelação.
- **Tela de 320px de largura**: abertura e coleção utilizáveis sem rolagem horizontal.

## Requirements *(mandatory)*

### Functional Requirements

**Preparação do acervo (utilitário `download_cards.py`)**

- **FR-001**: O utilitário MUST obter **todas** as cartas do set Pokémon TCG "151"
  (identificador de set `sv3pt5`) da base pública pokemontcg.io, percorrendo todas as páginas de
  resultado.
- **FR-002**: O utilitário MUST classificar cada carta em uma das 7 raridades do jogo segundo a
  raridade informada pela base, e salvá-la na pasta correspondente sob `./assets/`:

  | Pasta | Raridade no jogo | Raridades da base |
  |-------|------------------|-------------------|
  | `01_comum` | Comum | Common |
  | `02_incomum` | Incomum | Uncommon |
  | `03_raras` | Rara | Rare, Rare Holo |
  | `04_duplo_raras` | Dupla Rara | Double Rare, Rare Ultra, Ultra Rare, Rare Holo EX, Rare Holo GX, Rare Holo V, Rare Holo VMAX |
  | `05_arte_secreta` | Arte Secreta | Illustration Rare |
  | `06_duplo_arte_secreta` | Dupla Arte Secreta | Special Illustration Rare, Rare Rainbow, Rare Secret |
  | `07_legendaria` | Lendária | Hyper Rare |

- **FR-003**: Cada carta MUST ser salva como **um** arquivo de imagem no formato JPG (`.jpg`),
  com nome único e estável derivado do identificador da carta, dentro da pasta da sua raridade.
- **FR-004**: O utilitário MUST gerar, junto aos arquivos, um índice do acervo com, para cada
  carta: identificador, número no set, nome, raridade do jogo e caminho da imagem. O jogo usa
  esse índice para saber quais cartas existem.
- **FR-005**: O utilitário MUST ser idempotente (não rebaixar arquivos existentes, salvo pedido
  explícito) e MUST terminar com um relatório: total por pasta, cartas com raridade não mapeada e
  cartas que falharam; MUST sinalizar falha se houver qualquer carta não mapeada ou não salva.
- **FR-006**: O jogo MUST funcionar exclusivamente com o acervo local; durante o jogo nenhuma
  informação ou imagem é buscada em serviços externos.

**Composição do booster**

- **FR-007**: Cada booster MUST conter exatamente 6 cartas distintas (nenhuma carta repetida no
  mesmo booster).
- **FR-008**: A raridade de cada posição MUST ser sorteada de forma independente pelas tabelas:

  | Posição | Comum | Incomum | Rara | Dupla Rara | Arte Secreta | Dupla Arte Secreta | Lendária |
  |---------|-------|---------|------|------------|--------------|--------------------|----------|
  | 1–4 | 100% | 0% | 0% | 0% | 0% | 0% | 0% |
  | 5 | 0% | 90% | 10% | 0% | 0% | 0% | 0% |
  | 6 | 0% | 0% | 60% | 25% | 10% | 4,5% | 0,5% |

- **FR-009**: Dentro da raridade sorteada, a carta MUST ser escolhida com probabilidade uniforme
  entre as cartas daquela raridade **ainda não presentes no booster**.
- **FR-010**: As tabelas de probabilidade MUST ser definidas como dados ajustáveis e validadas
  ao iniciar (valores não negativos, soma de 100% em cada posição, cada raridade com
  probabilidade > 0 tem cartas suficientes no acervo); configuração inválida MUST impedir o
  início do jogo com mensagem clara.
- **FR-011**: O sorteio MUST ser reprodutível sob teste: com a mesma semente, a sequência de
  boosters gerados MUST ser idêntica.
- **FR-012**: O jogo MUST exibir ao jogador as probabilidades de cada posição (transparência).

**Revelação**

- **FR-013**: As cartas MUST ser reveladas uma a uma, em ordem da mais comum para a mais rara
  (posições 1 → 6), cada uma com animação de revelação.
- **FR-014**: O jogador MUST poder avançar carta a carta (toque, clique ou teclado) e pular para
  o resumo a qualquer momento.
- **FR-015**: Cada uma das 7 raridades MUST ter identificação visual distinta; Arte Secreta,
  Dupla Arte Secreta e Lendária MUST ter efeito de revelação especial, e Lendária MUST ter efeito
  exclusivo. Quando o jogador preferir movimento reduzido, os efeitos MUST ser substituídos por
  destaque estático.
- **FR-016**: Abrir boosters MUST ser gratuito e ilimitado; não existe moeda, preço nem loja.

**Coleção**

- **FR-017**: Toda carta obtida MUST ser adicionada à coleção no momento em que o booster é
  gerado, incrementando a contagem de cópias daquela carta.
- **FR-018**: A coleção MUST listar todas as cartas do set, mostrando as obtidas (arte + contagem
  "×N") e as não obtidas (bloqueadas, sem revelar a arte), ordenadas pelo número no set.
- **FR-019**: A coleção MUST permitir filtrar por uma ou mais raridades e exibir o progresso
  (cartas distintas obtidas / total do set), no total e por raridade.
- **FR-020**: O jogador MUST poder ver uma carta obtida em tamanho ampliado.
- **FR-021**: A coleção MUST persistir no próprio navegador entre sessões, sem conta e sem
  servidor, com formato versionado para permitir migrações futuras.
- **FR-022**: O jogador MUST poder apagar a coleção mediante confirmação explícita.

**Plataforma**

- **FR-023**: O jogo MUST rodar inteiramente no navegador, servido como arquivos estáticos, sem
  backend.
- **FR-024**: Todas as telas MUST ser utilizáveis de 320px de largura até desktop, com toque e
  teclado.

**Fora do escopo**: trocas entre jogadores, batalhas, login/contas, compra de boosters (moedas,
loja ou dinheiro real).

### Key Entities *(include if feature involves data)*

- **Carta**: item do set 151; identificador único, número no set, nome, raridade do jogo,
  imagem local.
- **Raridade do jogo**: uma das 7 (Comum, Incomum, Rara, Dupla Rara, Arte Secreta, Dupla Arte
  Secreta, Lendária); ordem fixa, pasta de acervo, raridades de origem mapeadas, estilo visual.
- **Tabela de probabilidade de posição**: para cada uma das 6 posições do booster, a
  probabilidade de cada raridade.
- **Booster**: resultado de uma abertura; 6 cartas distintas em ordem de posição.
- **Coleção**: para cada carta obtida, a quantidade de cópias e a data da primeira obtenção;
  inclui versão de formato.
- **Acervo**: conjunto de arquivos de imagem por pasta de raridade + índice de cartas, produzido
  pelo utilitário de preparação.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Após uma execução bem-sucedida do utilitário, 100% das cartas do set 151 existem
  localmente, cada uma em exatamente uma pasta de raridade, e a soma das cartas nas 7 pastas é
  igual ao total de cartas do set informado pela base.
- **SC-002**: Em uma simulação de 1.000.000 de boosters, a frequência de cada raridade na 5ª e na
  6ª posição fica a ±0,1 ponto percentual da probabilidade configurada (ex.: Lendária entre 0,4% e
  0,6%), e 100% dos boosters têm 6 cartas distintas, 4 Comuns nas posições 1–4 e posição 6 Rara
  ou superior.
- **SC-003**: Um novo jogador abre seu primeiro booster em no máximo 2 interações a partir da
  tela inicial, sem instruções.
- **SC-004**: Cada carta é revelada em menos de 1 segundo percebido após a interação do jogador,
  e a revelação completa de um booster (sem pular) leva menos de 20 segundos.
- **SC-005**: 100% da coleção (cartas e contagens) é preservada após recarregar a página ou
  fechar e reabrir o navegador.
- **SC-006**: Abertura e coleção são utilizáveis sem rolagem horizontal em 320px, 375px, 768px e
  1280px de largura.
- **SC-007**: Aplicar um filtro de raridade na coleção atualiza a lista em menos de 1 segundo
  percebido.

## Assumptions

- **Feature independente da 001**: esta especificação define um jogo novo com regras próprias
  (6 cartas, 7 raridades, sem moedas). Ela não altera a feature `001-pokemon-booster-opening`.
- **"Ultra Rare"**: no set 151 a base de dados usa a grafia "Ultra Rare" para as cartas ex de arte
  completa; ela é tratada como equivalente a "Rare Ultra" e vai para `04_duplo_raras`. Qualquer
  outra raridade não listada é reportada como não mapeada (FR-005).
- **Formato das imagens**: a base pode fornecer imagens em formato diferente de JPG; nesse caso o
  utilitário converte a imagem para JPG antes de salvar, para cumprir FR-003.
- **Uso da base pública**: o utilitário respeita os limites de uso do serviço sem chave de acesso;
  uma chave pode ser fornecida opcionalmente pelo mantenedor para limites maiores.
- **Nomes das pastas**: os nomes `01_comum` … `07_legendaria` foram definidos pelo usuário e usam
  underscore, divergindo da convenção kebab-case de assets da constituição (Princípio V); a
  divergência deve ser justificada no plano.
- **Acervo versionado**: o acervo gerado acompanha o projeto, para que o jogo funcione sem
  executar o utilitário após obter o código.
- **Ordem "da mais comum para a mais rara"**: equivale à ordem das posições 1 → 6; quando a 5ª e
  a 6ª são ambas Raras, a ordem entre elas é a da posição.
- **Contagem de cópias**: todas as cópias obtidas são somadas, sem limite.
- Uso das imagens das cartas é para fins educacionais e não comerciais.
- Progresso é por navegador/dispositivo; limpar os dados do navegador apaga a coleção.
