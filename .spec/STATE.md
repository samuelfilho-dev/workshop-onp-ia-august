# Project State — agendamento-api

## Decisions

Decisões aprovadas no fechamento da [RFC-001](rfcs/rfc-001-stack-e-arquitetura.md) em 2026-08-01.

| ID | Decisão | Escolha | Status | Origem |
| --- | --- | --- | --- | --- |
| AD-001 | Runtime | Node.js 22 LTS (TypeScript estrito). **Go descartado** — CPU-bound via `worker_threads`/workers BullMQ dedicados | active | RFC-001 §3, §12 |
| AD-002 | Framework HTTP | NestJS + adapter Fastify (`@nestjs/platform-fastify`); instância Fastify crua só no bootstrap (`main.ts`) | active | RFC-001 §4 |
| AD-003 | ORM | Prisma 7 nos repositories; SQL cru tipado permitido em hot paths medidos | active | RFC-001 §5 |
| AD-004 | Banco de dados | PostgreSQL 17; lock otimista + `FOR UPDATE`/unique constraint para escrita disputada | active | RFC-001 §6 |
| AD-005 | Fila / cache / pub-sub | Redis + BullMQ (workers em processos separados, via `@nestjs/bullmq`) | active | RFC-001 §7 |
| AD-006 | Arquitetura | Monólito modular em camadas (controller → service → repository), módulos NestJS por domínio, API stateless; services dependem só de interfaces (tokens DI) | active | RFC-001 §8 |
| AD-007 | Validação de entrada | `class-validator` + `class-transformer` via `ValidationPipe` global (`whitelist`, `transform`) | active | RFC-001 §10.5 |

**Gatilhos de revisão ativos (RFC-001 §10.3):** serviços poliglotas → reavaliar RabbitMQ como broker; Prisma como gargalo medido em produção → migrar o repository afetado para Drizzle.

## Handoff

- **Estado atual:** RFC-001 fechada e aprovada. Esqueleto do projeto criado na raiz seguindo a §8: módulos `orders` (exemplar completo: controller/service/repository com token DI), `scheduling`, `restaurants`, `customers`, `notifications`; `shared/database` (PrismaService), `shared/queue` (BullMQ), `shared/realtime` (placeholder); `docker-compose.yml` com PostgreSQL 17 + Redis 7. Sem modelos de domínio ainda — `prisma/schema.prisma` vazio de models. Nota Prisma 7: connection URL vive em `prisma.config.ts` (CLI/Migrate) e no driver adapter `@prisma/adapter-pg` dentro do `PrismaService` (runtime) — não mais no schema. Build (`nest build`) e `prisma generate` verificados em 2026-08-01; boot em runtime ainda não testado (requer `docker compose up`).
- **Próximo passo:** Specify da primeira feature (sugestão: agendamento de pedido — é o coração do domínio e onde vive a concorrência de slots).
