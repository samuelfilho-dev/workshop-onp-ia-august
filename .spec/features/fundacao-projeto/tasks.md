# Tasks: Fundação do projeto

> feature: fundacao-projeto

## T-001 — Configurar Jest/ts-jest, dependências e teste de boot [concluida]
- Refs: US-001, AC-001
- Arquivos: package.json, jest.config.ts, test/app.boot.spec.ts
- Esforço: medio
- Notas: instala TODAS as dependências novas do projeto nesta tarefa (jest, ts-jest, @types/jest, supertest não é necessário — Fastify usa inject —, @nestjs/swagger, bcryptjs, @types/bcryptjs), para que package.json não seja tocado por outras tarefas. Script `test` = `jest`. O teste de boot compila o AppModule com dublês para PrismaService e conexão BullMQ (sem Postgres/Redis no ar).

## T-002 — Modelos Prisma Tenant/User e migration inicial [concluida]
- Refs: US-002, AC-002, AC-003, AC-004
- Arquivos: prisma/schema.prisma, prisma/migrations/000_init/migration.sql, prisma/migrations/migration_lock.toml, test/prisma-schema.spec.ts
- Esforço: medio
- Notas: enums `TenantStatus` (ACTIVE, SUSPENDED — PENDING_VERIFICATION fica de fora: decisão do produto foi nascer ACTIVE), `RegimeTributario` (MEI, SIMPLES_NACIONAL, LUCRO_PRESUMIDO, LUCRO_REAL), `UserRole` (ADMIN), `TipoConta` (CORRENTE, POUPANCA, PAGAMENTO). Índices únicos: tenants.cnpj, users.email, users.cpf. Índice composto users(tenant_id) para o padrão do ADR-001. O teste valida o schema (parse) e o SQL da migration.

## T-003 — Setup compartilhado da aplicação: Swagger + validação global [concluida]
- Refs: US-003, US-004, AC-005, AC-006
- Arquivos: src/app.setup.ts, src/main.ts, test/app-setup.e2e-spec.ts
- Esforço: medio
- Notas: extrai a configuração comum (ValidationPipe global com whitelist+forbidNonWhitelisted+transform, DocumentBuilder/SwaggerModule em /docs e /docs/json) para `configureApp(app)` usada por main.ts E pelos testes e2e — o que o teste prova é o mesmo que produção roda. Depende de T-001 (dependência @nestjs/swagger instalada).
