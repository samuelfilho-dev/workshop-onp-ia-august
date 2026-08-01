# RFC-001: Stack Tecnológica e Arquitetura — Sistema de Agendamento de Pedidos para Restaurantes

**Status:** ✅ Fechada — aprovada em 2026-08-01
**Autor:** Claude (pesquisa) + equipe (decisão)
**Data:** 2026-08-01
**Decisões relacionadas:** AD-001 a AD-007 em `.specs/STATE.md` (status: active)
**Encerramento:** ver §12

---

## 1. Contexto e Problema

Sistema de agendamento de pedidos para restaurantes com dois painéis:

- **Painel do restaurante** — gestão de pedidos em tempo (quase) real, atualização de status, fila de preparo.
- **Painel do cliente** — quem pede o delivery: cardápio, criação/agendamento de pedidos, acompanhamento.

Características do negócio que dirigem a decisão técnica:

- **Tráfego grande** com picos previsíveis (horário de almoço/jantar).
- **Registros subindo em paralelo** — múltiplos clientes criando pedidos simultaneamente no mesmo restaurante; múltiplos restaurantes operando ao mesmo tempo.
- **Concorrência de escrita real**: dois clientes disputando o mesmo slot de agendamento; restaurante e cliente atualizando o mesmo pedido.
- Equipe **já domina**: Node.js, Express, Prisma ORM.

O objetivo desta RFC é debater se a stack dominada é a melhor escolha frente às alternativas, com critérios ponderados, e definir a arquitetura de aplicação.

## 2. Critérios e Pesos (definidos pelo negócio)

| Critério | Peso | O que mede aqui |
| --- | --- | --- |
| **Concorrência** | **10** | Capacidade de atender muitas requisições simultâneas com baixa latência (I/O concorrente, p99 sob carga) |
| **Manutenção** | **9** | Facilidade de evoluir o código: domínio da equipe, ecossistema, legibilidade, comunidade, contratação |
| **Paralelismo** | **8** | Uso real de múltiplos núcleos para trabalho simultâneo (CPU-bound, processamento em background) |

Pontuação: cada opção recebe nota de 1–10 por critério. **Total ponderado = conc×10 + par×8 + manut×9 (máx. 270).**

> Nota de honestidade metodológica: diferenças menores que ~5% no total ponderado estão dentro da margem de erro das notas e não devem decidir sozinhas — nesses casos o desempate é risco de entrega e domínio da equipe.

---

## 3. Decisão 1 — Runtime / Linguagem

### Evidências pesquisadas

- Em benchmark sintético (100 conexões concorrentes), Bun fez ~14,3k req/s vs ~5,2k do Node.js; porém **com banco de dados e serialização reais a diferença cai para ~3%** (12,4k vs 12,0k req/s). Em alta concorrência (200+ conexões) a vantagem do Bun encolhe e ele consome **50–75% mais RAM**.
- Go e Elixir têm modelos de concorrência superiores (goroutines / BEAM), e Go lidera em CPU-bound. No TechEmpower Round 23 (Fortunes), Go Fiber fez ~338k req/s vs ~78k do Express.
- Node.js: concorrência via event loop (excelente para I/O-bound, que é o perfil deste sistema), paralelismo via `worker_threads` e réplicas horizontais (cluster/containers).

### Matriz ponderada

| Opção | Concorrência (×10) | Paralelismo (×8) | Manutenção (×9) | **Total /270** |
| --- | --- | --- | --- | --- |
| **Node.js 22 LTS** | 8 → 80 | 6 → 48 | **10 → 90** (dominado) | **218** |
| Go | **10 → 100** | **10 → 80** | 5 → 45 (curva de aprendizado) | **225** |
| Elixir | 10 → 100 | 9 → 72 | 4 → 36 | 208 |
| Bun | 8 → 80 | 6 → 48 | 7 → 63 (ecossistema menor, menos maduro) | 191 |

### Recomendação: **Node.js 22 LTS** ✅ (com Go como challenger declarado)

Go vence numericamente por ~3% — **dentro da margem de erro**. O desempate é pragmático:

1. O sistema é **I/O-bound** (HTTP + banco + fila), o cenário onde o event loop do Node é mais forte; o gap de paralelismo é mitigado com réplicas horizontais stateless e workers de fila (Decisão 6).
2. Manutenção tem peso 9 e a nota do Go reflete a realidade da equipe hoje — o custo de reescrever domínio mental não aparece em benchmark.
3. ~~**Gatilho de revisão:** se surgir componente CPU-bound pesado, extrair em Go como serviço isolado.~~ **REMOVIDO no fechamento (2026-08-01): a equipe decidiu que Go está fora do projeto.** Componentes CPU-bound pesados serão tratados dentro do ecossistema Node: `worker_threads` para CPU-bound pontual e workers BullMQ dedicados em processos separados para processamento em lote. A arquitetura desacoplada (Decisão 6) continua permitindo extrair módulos como serviços — em Node.

## 4. Decisão 2 — Framework HTTP

### Evidências pesquisadas

- Benchmarks 2025 consistentes: **Fastify entrega 2–3× o throughput do Express** (ex.: ~76,8k vs ~38,5k req/s; em outro teste ~114k vs ~20k), com ~15–20% menos memória sob carga. Fastify tem validação de schema nativa (JSON Schema), plugins encapsulados, suporte HTTP/2 e logging estruturado (pino) por padrão.
- Express 5 segue mantido e é o mais dominado pela equipe, mas seu middleware chain e falta de validação/serialização nativas custam caro em alta concorrência.
- NestJS (com adapter Fastify) dá estrutura opinionada (DI, módulos, camadas prontas) com desempenho próximo do Fastify puro, ao custo de mais abstração/"mágica".
- Benchmarks do NestJS trocando de adapter: **~17k req/s com adapter Express → ~45k req/s com adapter Fastify** no mesmo endpoint — ou seja, o gargalo é o adapter, não o NestJS. Em workloads reais com espera de banco, a diferença residual para o Fastify puro tende a desaparecer no I/O wait.

### Matriz ponderada

| Opção | Concorrência (×10) | Paralelismo (×8) | Manutenção (×9) | **Total /270** |
| --- | --- | --- | --- | --- |
| **Fastify** | **9 → 90** | 7 → 56 | 8 → 72 (API próxima do Express, migração natural) | **218** |
| NestJS + adapter Fastify | 8 → 80 | 7 → 56 | **9 → 81** (estrutura em camadas imposta pelo framework) | **217** |
| Express 5 | 5 → 50 | 5 → 40 | 9 → 81 (dominado, mas sem estrutura imposta) | 171 |

### Decisão: **NestJS + adapter Fastify** ✅ (debatido e escolhido em 2026-08-01)

O empate técnico (217 vs 218 — dentro da margem de erro) foi resolvido em favor do NestJS pela equipe. Racional:

1. **A performance vem do adapter**: com `@nestjs/platform-fastify`, o NestJS herda o motor HTTP do Fastify (validação por schema, serialização rápida, pino logger) — o benchmark de ~45k req/s vs ~17k do adapter Express mostra que não se paga o preço do Express por usar NestJS.
2. **Manutenção (peso 9) é onde o NestJS brilha**: a arquitetura em camadas pedida (controller → service → repository) é a convenção nativa do framework — módulos, injeção de dependências e testabilidade vêm impostos pelo framework, não dependem de disciplina da equipe. Isso neutraliza o principal risco listado na §11 (monólito degradar em "big ball of mud").
3. **DI nativa viabiliza o desacoplamento da Decisão 6 sem código manual**: services dependem de tokens/interfaces de repository, e a troca de implementação (ex.: Prisma → Drizzle) é uma linha no provider do módulo.

**Custos aceitos:** curva de aprendizado de decorators/DI para quem vem de Express (dias, não semanas); mais abstração ("mágica") no bootstrap; atenção para usar recursos nativos do Fastify (hooks, schemas) através da API do Nest e não contorná-la. Regra: **plugins Fastify só via adapter oficial** — nunca acessar a instância crua fora do bootstrap.

Express fica descartado para este perfil de tráfego: pagar 2–3× em throughput contraria o critério de maior peso.

## 5. Decisão 3 — ORM / Acesso a Dados

### Evidências pesquisadas

- **Prisma 7 removeu o engine Rust**: até **3,4× mais rápido** que versões anteriores nos benchmarks oficiais e bundle ~90% menor — fechou boa parte do gap que popularizou o Drizzle.
- Drizzle: ~7,4kb, zero dependências, SQL transparente; ultrapassou o Prisma em adoção de projetos novos.
- Benchmarks de query pontuais: Kysely ~50ms, Drizzle ~75ms, Prisma ~110ms em certos tipos de consulta — mas **o round-trip do banco domina; para a maioria das aplicações a diferença é desprezível**.
- Para queries complexas (joins pesados, CTEs, window functions), a recomendação da literatura é query builder (Kysely) ou SQL cru tipado — qualquer ORM atrapalha.

### Matriz ponderada

| Opção | Concorrência (×10) | Paralelismo (×8) | Manutenção (×9) | **Total /270** |
| --- | --- | --- | --- | --- |
| Drizzle | **9 → 90** | **8 → 64** | 8 → 72 | **226** |
| **Prisma 7** | 7 → 70 | 7 → 56 | **9 → 81** (dominado; migrations excelentes) | **207** |
| Kysely | 9 → 90 | 8 → 64 | 6 → 54 (é query builder, não ORM; mais verboso) | 208 |

### Recomendação: **Prisma 7** ✅ com cláusula de contenção (Drizzle vence no papel — segundo ponto de debate)

Drizzle vence a matriz, mas aqui a arquitetura muda o cálculo: **o padrão Repository (Decisão 6) isola o ORM atrás de interfaces**, então o custo de troca futura é baixo e o risco de escolher "errado" é pequeno. Com Prisma 7 tendo fechado o gap de performance e a equipe já dominando schema, migrations e client:

- **Prisma 7** como padrão nos repositories.
- **SQL cru tipado (`$queryRaw`) liberado nos hot paths** identificados por métricas (ex.: verificação de disponibilidade de slot sob lock) — regra registrada em AD-003.
- Se métricas de produção mostrarem o Prisma como gargalo real, migrar repositories críticos para Drizzle é mudança localizada.

## 6. Decisão 4 — Banco de Dados

### Evidências pesquisadas

- Sob alta concorrência (256+ threads), **p99 do MongoDB passou de 250ms enquanto PostgreSQL ficou consistentemente abaixo de 10ms**; o MVCC do Postgres lida com leitura+escrita concorrente com menos contenção, especialmente em transações multi-operação.
- MongoDB 8.0 atinge throughput bruto de escrita maior (45k vs 32k ops/s), mas com contenção de locks em transações concorrentes e limite prático de 60s por transação.
- Pedido/agendamento é dado **fortemente relacional e transacional** (pedido ↔ itens ↔ slot ↔ restaurante ↔ cliente): integridade referencial e transações ACID são requisito, não preferência.

### Matriz ponderada

| Opção | Concorrência (×10) | Paralelismo (×8) | Manutenção (×9) | **Total /270** |
| --- | --- | --- | --- | --- |
| **PostgreSQL 17** | **9 → 90** | 8 → 64 | **9 → 81** | **235** |
| MongoDB 8 | 6 → 60 | 8 → 64 | 7 → 63 | 187 |

### Recomendação: **PostgreSQL 17** ✅ (vitória clara, sem ressalvas)

Único caso sem empate técnico. Mecanismos que resolvem diretamente "registros subindo em paralelo":

- **Lock otimista** (coluna `version`) para atualizações de pedido disputadas entre painel do restaurante e cliente.
- **`SELECT ... FOR UPDATE` / constraint de unicidade** para disputa de slot de agendamento — o banco garante que só um pedido ganha o slot, mesmo com N requisições paralelas.
- Read replicas para os painéis (leitura pesada) quando necessário.

## 7. Decisão 5 — Fila / Processamento Assíncrono

Picos de criação de pedidos não devem derrubar a API: aceitar rápido (validar + persistir + enfileirar) e processar o resto (notificações, confirmação, integração com painel) em background — é aqui que o paralelismo real acontece em Node.

### Evidências pesquisadas

- **BullMQ** (Redis): feito para Node.js, setup mínimo, workers em processos separados, retries/DLQ/rate limiting nativos.
- **RabbitMQ**: recomendado na literatura para *order processing* por roteamento flexível, acks e dead-letter queues; agnóstico de linguagem — brilha em microservices poliglotas.
- **Kafka**: milhões de msg/s, event backbone — dimensionado para um problema que este sistema não tem hoje.

### Matriz ponderada

| Opção | Concorrência (×10) | Paralelismo (×8) | Manutenção (×9) | **Total /270** |
| --- | --- | --- | --- | --- |
| **BullMQ + Redis** | 8 → 80 | 8 → 64 | **9 → 81** (Node-nativo; Redis já entra como cache) | **225** |
| RabbitMQ | **9 → 90** | 8 → 64 | 7 → 63 (mais um broker para operar) | 217 |
| Kafka | 10 → 100 | 9 → 72 | 4 → 36 (complexidade operacional alta) | 208 |

### Recomendação: **BullMQ + Redis** ✅

O Redis é reaproveitado como cache (cardápios, disponibilidade de slots) e pub/sub para tempo real dos painéis — uma peça de infraestrutura, três funções. **Gatilho de revisão:** se serviços em outra linguagem forem extraídos (ex.: o componente Go da Decisão 1), reavaliar RabbitMQ como broker inter-serviços.

## 8. Decisão 6 — Arquitetura de Aplicação

### Opções

1. **Monólito modular em camadas** — módulos por domínio (orders, scheduling, restaurants, customers, notifications), cada um com `controller → service → repository`, réplicas stateless + workers de fila.
2. **Microservices desde o início** — serviços separados por domínio, comunicação via broker.
3. **Clean/Hexagonal completa** — ports & adapters formais, use-cases, entities isoladas de framework.

### Matriz ponderada

| Opção | Concorrência (×10) | Paralelismo (×8) | Manutenção (×9) | **Total /270** |
| --- | --- | --- | --- | --- |
| **Monólito modular em camadas** | 8 → 80 | **8 → 64** (réplicas + workers) | **9 → 81** | **225** |
| Clean/Hexagonal completa | 8 → 80 | 8 → 64 | 7 → 63 (cerimônia alta para o tamanho da equipe) | 207 |
| Microservices day-1 | 9 → 90 | 9 → 72 | 5 → 45 (overhead operacional/distribuído prematuro) | 207 |

### Recomendação: **Monólito modular em camadas** ✅ — desacoplado o suficiente para virar microservices depois

Com a escolha do NestJS (Decisão 2), a estrutura segue as convenções do framework — módulos NestJS por domínio, DI nativa:

```
src/
├── modules/
│   ├── orders/
│   │   ├── orders.module.ts        # Declara controller, service e binding do repository (DI)
│   │   ├── orders.controller.ts    # HTTP: rotas, DTOs validados (class-validator/Zod), status codes
│   │   ├── orders.service.ts       # Regras de negócio: transações, locks, invariantes
│   │   ├── orders.repository.ts    # Interface (token DI) + implementação Prisma
│   │   └── dto/                    # Contratos de entrada/saída
│   ├── scheduling/                 # Slots, disponibilidade, concorrência de agendamento
│   ├── restaurants/                # Painel do restaurante
│   ├── customers/                  # Painel do cliente
│   └── notifications/              # Producers; consumidores BullMQ via @nestjs/bullmq (workers em processo separado)
├── shared/
│   ├── database/                   # PrismaModule: client, transações, helpers de lock
│   ├── queue/                      # BullModule: conexão Redis, definição de filas
│   ├── realtime/                   # Gateway WebSocket (@nestjs/websockets) + Redis pub/sub para os painéis
│   └── config/ errors/ logger/     # ConfigModule, exception filters, pino via adapter Fastify
├── app.module.ts                   # Composição dos módulos
└── main.ts                         # Bootstrap com FastifyAdapter
```

**Regras de dependência (o desacoplamento pedido):**

- Controller **só** conhece service; nunca toca ORM ou fila diretamente.
- Service **só** conhece interfaces de repository e de fila (injetadas por token de DI do Nest) — nunca `PrismaClient` ou `Queue` concretos. Trocar Prisma→Drizzle ou BullMQ→RabbitMQ é trocar o provider no `*.module.ts`, sem tocar em regra de negócio.
- Repository é o único lugar onde o ORM existe.
- Módulos não importam internals uns dos outros — só o que o módulo `exports` no seu `*.module.ts` (o NestJS impõe isso em runtime). É o corte que permite extrair um módulo como microservice depois.
- API stateless: sessão/estado em Redis, nunca em memória do processo → escala horizontal ilimitada.

**Como a arquitetura entrega os três critérios:**

| Critério | Mecanismo |
| --- | --- |
| Concorrência (10) | Fastify + event loop para I/O; locks otimistas/`FOR UPDATE` no Postgres para escrita disputada; idempotency keys nos endpoints de criação de pedido |
| Paralelismo (8) | N réplicas da API (containers) + M workers BullMQ em processos separados; `worker_threads` reservado para CPU-bound pontual |
| Manutenção (9) | Camadas com responsabilidade única, stack dominada, módulos extraíveis, testes por camada (service testável sem HTTP nem banco) |

---

## 9. Stack Recomendada (resumo)

| Camada | Escolha | Alternativa debatida | Margem |
| --- | --- | --- | --- |
| Runtime | **Node.js 22 LTS** | ~~Go~~ (descartado no fechamento) | Decisão final: 100% Node; CPU-bound via `worker_threads`/workers |
| Framework HTTP | **NestJS + adapter Fastify** | Fastify puro | Decidido em debate (2026-08-01): estrutura imposta pelo framework, mantendo o motor Fastify |
| ORM | **Prisma 7** + SQL cru em hot paths | Drizzle | Drizzle vence no papel; repository isola a troca |
| Banco | **PostgreSQL 17** | MongoDB | Vitória clara do Postgres |
| Fila/Cache/PubSub | **Redis + BullMQ** | RabbitMQ | Reuso de infra decide |
| Tempo real | **WebSocket/SSE + Redis pub/sub** | Polling | — |
| Arquitetura | **Monólito modular em camadas** | Microservices / Hexagonal | Extração futura preservada |

## 10. Pontos Abertos para o Debate

Todos os pontos foram resolvidos no fechamento (2026-08-01):

1. ~~**Fastify puro vs NestJS+Fastify**~~ — **RESOLVIDO: NestJS com adapter Fastify** (ver §4). A performance vem do adapter; a estrutura vem do framework.
2. ~~**Prisma vs Drizzle**~~ — **RESOLVIDO: Prisma 7**, conforme recomendação da §5. O padrão repository mantém a troca barata se métricas indicarem gargalo.
3. ~~**Gatilhos de revisão**~~ — **RESOLVIDO com alteração: o gatilho de extração em Go foi removido — Go está fora do projeto** (decisão da equipe no fechamento). Mantidos: serviço poliglota → reavaliar RabbitMQ; Prisma como gargalo medido → Drizzle no repository afetado. CPU-bound pesado → `worker_threads`/workers BullMQ dedicados (solução Node).
4. ~~**TypeScript estrito**~~ — **CONFIRMADO**, com `experimentalDecorators`/`emitDecoratorMetadata` habilitados (exigência do NestJS).
5. ~~**Validação de DTOs**~~ — **RESOLVIDO: `class-validator` + `class-transformer`** (caminho pavimentado da comunidade Nest).

## 11. Riscos e Mitigações

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Pico de tráfego acima do provisionado | Latência/timeout na criação de pedidos | API stateless + autoscaling horizontal; fila absorve o burst; rate limiting no Fastify |
| Dois clientes no mesmo slot | Overbooking | Constraint de unicidade + `FOR UPDATE` (o banco é o árbitro final) |
| Retry duplicando pedido | Cobrança/pedido duplicado | Idempotency key obrigatória no endpoint de criação |
| Redis fora do ar | Fila e tempo real param | Redis com persistência AOF + réplica; pedidos continuam sendo aceitos (fila é assíncrona, não bloqueia o caminho crítico) |
| Monólito virar "big ball of mud" | Manutenção degrada | Fronteiras de módulo impostas pelo sistema de módulos do NestJS (imports/exports explícitos) + lint de dependência (dependency-cruiser) no CI |
| Contornar o NestJS e acessar o Fastify cru | Perde validação/DI, cria acoplamento invisível | Regra de code review: instância Fastify só no bootstrap (`main.ts`); plugins via adapter oficial |

## 12. Encerramento (2026-08-01)

RFC debatida e **aprovada**. Decisões finais promovidas a `active` no `.specs/STATE.md` (AD-001 a AD-007):

- **Stack:** Node.js 22 LTS + TypeScript estrito · NestJS com adapter Fastify · Prisma 7 · PostgreSQL 17 · Redis + BullMQ · class-validator.
- **Arquitetura:** monólito modular em camadas (controller → service → repository), módulos NestJS por domínio, API stateless.
- **Alteração sobre a proposta original:** **Go foi descartado por decisão da equipe** — não existe mais gatilho de extração de serviço em Go (§3.3 e §10.3). O projeto é 100% Node.js; CPU-bound pesado será resolvido com `worker_threads` e workers BullMQ em processos dedicados.
- **Materialização:** esqueleto do projeto criado na raiz do repositório seguindo a estrutura da §8 (módulos `orders` — exemplar completo das camadas —, `scheduling`, `restaurants`, `customers`, `notifications`, mais `shared/database`, `shared/queue`, `shared/realtime`), com `docker-compose.yml` para PostgreSQL 17 + Redis 7.

Esta RFC não recebe mais alterações; novas decisões de arquitetura devem gerar novos `AD-NNN` no `STATE.md` (e nova RFC se houver debate).

---

## 13. Fontes

- [TechEmpower Framework Benchmarks Round 23](https://www.techempower.com/blog/2025/03/17/framework-benchmarks-round-23/)
- [Bun vs Node.js 2026 — benchmarks e guia](https://strapi.io/blog/bun-vs-nodejs-performance-comparison-guide)
- [JavaScript Runtime Performance 2026: Bun vs Node.js vs Deno](https://byteiota.com/javascript-runtime-performance-2026-bun-vs-node-js-vs-deno/)
- [Express.js vs Fastify — comparação aprofundada (Better Stack)](https://betterstack.com/community/guides/scaling-nodejs/fastify-express/)
- [Express vs Fastify vs NestJS: 2025 Performance Guide](https://drcodes.com/posts/express-vs-fastify-vs-nestjs-2025-performance-guide)
- [NestJS vs Fastify 2026 — performance e DX (Encore)](https://encore.dev/articles/nestjs-vs-fastify)
- [Fastify vs Express como adapter do NestJS](https://medium.com/@kirtanjoshik/fastify-vs-express-in-nestjs-the-performance-battle-you-need-to-know-about-ba8cc09afa69)
- [NestJS vs Fastify vs Express 2026 (index.dev)](https://www.index.dev/skill-vs-skill/backend-nestjs-vs-expressjs-vs-fastify)
- [The 2025 TypeScript ORM Battle: Prisma vs Drizzle vs Kysely](https://levelup.gitconnected.com/the-2025-typescript-orm-battle-prisma-vs-drizzle-vs-kysely-007ffdfded67)
- [Drizzle vs Prisma ORM 2026 (Makerkit)](https://makerkit.dev/blog/tutorials/drizzle-vs-prisma)
- [Prisma vs Kysely (DEPT Engineering)](https://engineering.deptagency.com/prisma-vs-kysely)
- [Kafka vs RabbitMQ vs SQS vs BullMQ — guia 2026](https://dev.to/pulkit5ingh/kafka-vs-rabbitmq-vs-sqs-vs-bullmq-stop-guessing-choose-the-right-one-2026-guide-1cp5)
- [BullMQ — site oficial](https://bullmq.io/)
- [PostgreSQL vs MongoDB: guia prático 2026 (DBLog)](https://dblog.co.kr/en/posts/postgresql-mongodb-part-4)
- [MongoDB vs PostgreSQL (AWS)](https://aws.amazon.com/compare/the-difference-between-mongodb-and-postgresql/)
