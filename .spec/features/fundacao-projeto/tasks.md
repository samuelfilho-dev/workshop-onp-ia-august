# Tasks: Fundação do projeto

> feature: fundacao-projeto

## T-001 — Configurar Jest/ts-jest, dependências e teste de boot [concluida]
- Refs: US-001, AC-001
- Arquivos: package.json, jest.config.js, test/app.boot.spec.ts, src/app.module.ts, src/modules/customers/customers.module.ts, src/modules/notifications/notifications.module.ts, src/modules/orders/orders.controller.ts, src/modules/orders/orders.module.ts, src/modules/orders/orders.repository.ts, src/modules/orders/orders.service.ts, src/modules/restaurants/restaurants.module.ts, src/modules/scheduling/scheduling.module.ts, src/shared/database/prisma.module.ts, src/shared/database/prisma.service.ts, src/shared/errors/domain.error.ts, src/shared/queue/queue.module.ts, src/shared/realtime/realtime.module.ts
- Esforço: medio
- Notas: AMBIENTE JÁ PREPARADO pelo orquestrador — todas as dependências (jest, ts-jest, @types/jest, @nestjs/swagger, bcryptjs, @types/bcryptjs) JÁ ESTÃO instaladas em node_modules e o script `test` = `jest` já existe no package.json; NÃO rode npm install (não é permitido no ambiente headless). Crie jest.config.ts (ts-jest, testEnvironment node, roots test/ e src/) e o teste de boot, que compila o AppModule com dublês para PrismaService e conexão BullMQ (sem Postgres/Redis no ar). Rode os testes com `npx jest`. Não pare para fazer perguntas: execute, rode os testes e commite.

## T-002 — Modelos Prisma Tenant/User e migration inicial [concluida]
- Refs: US-002, AC-002, AC-003, AC-004
- Arquivos: prisma/schema.prisma, prisma/migrations/000_init/migration.sql, prisma/migrations/migration_lock.toml, test/prisma-schema.spec.ts
- Esforço: medio
- Notas: T-001 já garante jest instalado e configurado — se jest.config.ts não existir, siga mesmo assim criando só os seus arquivos e valide com `npx jest test/prisma-schema.spec.ts`; não pare para fazer perguntas. Enums `TenantStatus` (ACTIVE, SUSPENDED — PENDING_VERIFICATION fica de fora: decisão do produto foi nascer ACTIVE), `RegimeTributario` (MEI, SIMPLES_NACIONAL, LUCRO_PRESUMIDO, LUCRO_REAL), `UserRole` (ADMIN), `TipoConta` (CORRENTE, POUPANCA, PAGAMENTO). Índices únicos: tenants.cnpj, users.email, users.cpf. Índice composto users(tenant_id) para o padrão do ADR-001. O teste valida o schema (parse) e o SQL da migration.

## T-003 — Setup compartilhado da aplicação: Swagger + validação global [concluida]
- Refs: US-003, US-004, AC-005, AC-006
- Arquivos: src/app.setup.ts, src/main.ts, test/app-setup.e2e-spec.ts
- Esforço: medio
- Notas: extrai a configuração comum (ValidationPipe global com whitelist+forbidNonWhitelisted+transform, DocumentBuilder/SwaggerModule em /docs e /docs/json) para `configureApp(app)` usada por main.ts E pelos testes e2e — o que o teste prova é o mesmo que produção roda. @nestjs/swagger já está instalado em node_modules. Valide com `npx jest test/app-setup.e2e-spec.ts`; não pare para fazer perguntas: execute, rode os testes e commite.
