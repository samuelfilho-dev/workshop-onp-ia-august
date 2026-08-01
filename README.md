# agendamento-api

Sistema de agendamento de pedidos para restaurantes — dois painéis (restaurante e cliente), alto tráfego, escrita concorrente.

**Stack e arquitetura:** definidas na [RFC-001](.specs/rfcs/rfc-001-stack-e-arquitetura.md) (fechada em 2026-08-01). Decisões ativas em [.specs/STATE.md](.specs/STATE.md).

- Node.js 22 LTS + TypeScript estrito
- NestJS com adapter **Fastify** (instância Fastify crua só em `src/main.ts`)
- Prisma 7 + PostgreSQL 17 (lock otimista + `FOR UPDATE` para escrita disputada)
- Redis + BullMQ (fila, cache e pub/sub)
- Monólito modular em camadas: `controller → service → repository`, módulos por domínio

## Estrutura

```
src/
├── modules/          # Um módulo NestJS por domínio (orders é o exemplar das camadas)
│   ├── orders/ scheduling/ restaurants/ customers/ notifications/
├── shared/
│   ├── database/     # PrismaModule (repositories são os únicos consumidores)
│   ├── queue/        # BullMQ (conexão Redis)
│   ├── realtime/     # WebSocket + Redis pub/sub (placeholder)
│   └── errors/       # DomainError base
├── app.module.ts
└── main.ts           # Bootstrap com FastifyAdapter + ValidationPipe global
```

## Rodando

```bash
docker compose up -d      # PostgreSQL 17 + Redis 7
cp .env.example .env
npm install
npm run prisma:generate
npm run start:dev
```

## Regras de arquitetura (RFC-001 §8)

- Controller só conhece service; service só conhece interfaces (tokens DI); ORM só existe em repositories.
- Módulos não importam internals uns dos outros — só o que o módulo exporta.
- API stateless: estado compartilhado vive no Redis/Postgres, nunca em memória do processo.
