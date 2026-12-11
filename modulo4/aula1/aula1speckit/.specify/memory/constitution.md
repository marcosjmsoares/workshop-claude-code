<!--
Sync Impact Report
- Version change: (template, não ratificado) → 1.0.0
- Princípios definidos:
  - [PRINCIPLE_1_NAME] → I. Front-end Puro (Client-Side Only)
  - [PRINCIPLE_2_NAME] → II. Persistência Local
  - [PRINCIPLE_3_NAME] → III. Distribuição Probabilística Testável
  - [PRINCIPLE_4_NAME] → IV. Responsividade Obrigatória
  - [PRINCIPLE_5_NAME] → V. Assets Organizados em Disco
- Seções adicionadas: Restrições Técnicas; Fluxo de Desenvolvimento e Quality Gates
- Seções removidas: nenhuma
- Templates: nenhum template foi modificado (eles leem a constituição em tempo de execução)
- TODOs adiados:
  - TODO(PROJECT_NAME): nome do produto não informado; usado o nome do diretório "Aula1 Speckit".
-->

# Aula1 Speckit Constitution

## Core Principles

### I. Front-end Puro (Client-Side Only)

A aplicação MUST executar inteiramente no navegador, sem backend próprio.

- MUST NOT existir servidor de aplicação, API própria, banco de dados remoto ou funções
  serverless mantidas pelo projeto.
- Toda lógica de negócio (regras, cálculos, sorteios, validações) MUST rodar no client-side.
- A aplicação MUST funcionar servida como arquivos estáticos (ex.: abrir via servidor estático
  simples ou hospedagem estática), sem etapa de runtime no servidor.
- Dependências externas carregadas em runtime (CDNs) SHOULD ser evitadas; quando usadas, MUST
  ter versão fixa.

**Rationale**: elimina custo e complexidade de infraestrutura, simplifica deploy e garante que o
comportamento seja reproduzível localmente.

### II. Persistência Local

Todo estado que precisa sobreviver a um recarregamento MUST ser persistido no próprio navegador.

- O mecanismo padrão é `localStorage`; `IndexedDB` MAY ser usado para volumes maiores ou dados
  binários, com justificativa no plano.
- O acesso à persistência MUST ficar isolado em um único módulo (camada de storage), nunca
  espalhado pelos componentes.
- Os dados persistidos MUST ter chave com prefixo do projeto e campo de versão de schema, com
  migração explícita quando o schema mudar.
- Leituras MUST tolerar ausência, corrupção ou bloqueio do storage (try/catch e fallback para o
  estado padrão) sem quebrar a aplicação.

**Rationale**: sem backend, o navegador é a única fonte de persistência; isolá-la e versioná-la
evita perda de dados e acoplamento.

### III. Distribuição Probabilística Testável

Toda lógica aleatória MUST ser determinística sob teste e ter sua distribuição verificável.

- A fonte de aleatoriedade MUST ser injetável (ex.: função `rng()` recebida por parâmetro);
  chamadas diretas a `Math.random()` fora do módulo de RNG são proibidas.
- MUST existir um RNG com seed para testes, garantindo resultados reproduzíveis.
- Pesos/probabilidades MUST ser declarados como dados (configuração), não embutidos em lógica
  condicional, e MUST ser validados (não negativos, soma coerente).
- Cada distribuição MUST ter teste estatístico automatizado que execute N amostras e verifique
  que as frequências observadas ficam dentro de uma tolerância definida em relação às esperadas.

**Rationale**: aleatoriedade não testável esconde bugs de viés; injeção de RNG e testes
estatísticos tornam o comportamento auditável.

### IV. Responsividade Obrigatória

Toda interface MUST ser utilizável de 320px de largura até desktop.

- Layout MUST ser mobile-first, usando unidades relativas, flexbox/grid e media queries.
- MUST NOT haver scroll horizontal da página em nenhuma largura suportada.
- Alvos de toque MUST ter no mínimo 44×44px; a interface MUST funcionar com toque e teclado.
- Toda feature MUST ser verificada nos breakpoints de referência (mobile ~375px, tablet ~768px,
  desktop ≥1280px) antes de ser considerada concluída.

**Rationale**: o uso esperado inclui celulares; responsividade tratada depois gera retrabalho.

### V. Assets Organizados em Disco

Assets estáticos MUST viver como arquivos no repositório, em estrutura previsível.

- Imagens, ícones, fontes, áudio e dados estáticos MUST ficar sob um diretório raiz de assets
  (ex.: `assets/`), separados por tipo (`assets/images/`, `assets/fonts/`, `assets/audio/`,
  `assets/data/`).
- Nomes de arquivos MUST ser em minúsculas, kebab-case, sem espaços nem acentos.
- Assets MUST ser referenciados por caminho relativo; MUST NOT ser embutidos como data URI
  grande nem buscados de hosts externos não versionados.
- Assets não referenciados MUST ser removidos; assets pesados SHOULD ser otimizados antes do
  commit.

**Rationale**: organização previsível facilita manutenção, revisão e funcionamento offline.

## Restrições Técnicas

- Stack: HTML, CSS e JavaScript/TypeScript executados no navegador; ferramentas de build
  (ex.: bundler) são permitidas desde que o artefato final seja estático.
- Sem coleta de dados para serviços externos; dados do usuário permanecem no dispositivo.
- A aplicação MUST funcionar nas versões atuais de Chrome, Firefox, Safari e Edge.

## Fluxo de Desenvolvimento e Quality Gates

- Todo plano (`/speckit-plan`) MUST passar pelo Constitution Check, confirmando os cinco
  princípios.
- Uma feature só é concluída quando: testes automatizados passam (incluindo os estatísticos do
  Princípio III), a verificação responsiva do Princípio IV foi feita e não há chamadas a backend.
- Revisões MUST rejeitar: `Math.random()` fora do módulo de RNG, acesso direto ao storage fora
  da camada de persistência e assets fora da estrutura definida.

## Governance

- Esta constituição prevalece sobre outras práticas do projeto.
- Emendas MUST ser feitas via `/speckit-constitution`, com Sync Impact Report e justificativa.
- Versionamento semântico: MAJOR para remoção ou redefinição incompatível de princípios; MINOR
  para novo princípio ou seção, ou expansão material; PATCH para esclarecimentos de redação.
- Violações só são aceitas se justificadas na seção Complexity Tracking do plano.
- A conformidade MUST ser verificada em cada plano, revisão e análise (`/speckit-analyze`).

**Version**: 1.0.0 | **Ratified**: 2026-10-23 | **Last Amended**: 2026-10-23
