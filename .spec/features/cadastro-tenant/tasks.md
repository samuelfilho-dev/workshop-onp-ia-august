# Tasks: Cadastro de tenant (restaurante) com primeiro admin

> feature: cadastro-tenant

## T-004 — Validadores de CNPJ/CPF/senha e DTOs do cadastro [concluida]
- Refs: US-005, AC-009, AC-010, AC-013, AC-015
- Arquivos: src/shared/validation/cnpj.validator.ts, src/shared/validation/cpf.validator.ts, src/shared/validation/cnpj.validator.spec.ts, src/shared/validation/cpf.validator.spec.ts, src/modules/tenants/dto/create-tenant.dto.ts, src/modules/tenants/dto/tenant-response.dto.ts, src/modules/tenants/dto/availability-response.dto.ts, src/modules/tenants/dto/create-tenant.dto.spec.ts
- Esforço: medio
- Notas: validadores custom class-validator com algoritmo de dígito verificador (rejeitam sequências repetidas tipo 111.111.111-11); aceitam com/sem máscara e normalizam para dígitos (ASM-007). Senha: min 8, ao menos 1 letra e 1 número. DTO aninhado: `{ empresa: {...}, responsavel: {...} }` espelhando as etapas do wizard; campos fiscais/financeiros opcionais (AC-015). A fundação já está concluída: jest configurado (jest.config.js), bcryptjs e @nestjs/swagger instalados, configureApp em src/app.setup.ts. A tag de rastreio @spec:AC-xxx vai NO TÍTULO do teste (it('... @spec:AC-009')), nunca em comentário. Não pare para fazer perguntas: execute, rode npx jest e commite.

## T-005 — Repositório, dublê em memória e serviço de cadastro atômico [concluida]
- Refs: US-005, AC-007, AC-008, AC-014
- Arquivos: src/modules/tenants/tenants.repository.ts, src/modules/tenants/testing/in-memory-tenants.repository.ts, src/modules/tenants/tenants.service.ts, src/modules/tenants/tenants.service.spec.ts
- Esforço: alto
- Notas: interface `TenantsRepository` (token DI) com `createTenantWithAdmin` transacional (implementação Prisma usa `$transaction`; unique violation P2002 vira erro de domínio CnpjJaCadastrado/EmailJaCadastrado/CpfJaCadastrado). Dublê em memória reproduz as constraints únicas e a atomicidade — é ele que os testes usam (ASM-001 da fundação). Tag @spec:AC-xxx no TÍTULO de cada teste. Não pare para fazer perguntas: execute, rode npx jest e commite. Service faz hash bcrypt (ASM-006) antes de persistir; nunca loga/retorna senha. Depende de T-004 (tipos dos DTOs).

## T-006 — Controller, rotas POST/GET e wiring do módulo [pendente]

- Refs: US-005, US-006, US-007, AC-007, AC-008, AC-011, AC-012, AC-015, AC-016, AC-017, AC-018, AC-019
- Arquivos: src/modules/tenants/tenants.controller.ts, src/modules/tenants/tenants.module.ts, src/app.module.ts, test/tenants.e2e-spec.ts
- Esforço: alto
- Notas: rotas do Design (POST /tenants 201, GET /tenants/:id 200/404, GET availability cnpj/email). Erros de domínio → 409 via exception filter ou mapeamento no controller. e2e sobe a app com configureApp (src/app.setup.ts) e o repository em memória — cobre o fluxo do wizard de ponta a ponta. Depende de T-004 e T-005 (já concluídas quando esta rodar). Tag @spec:AC-xxx no TÍTULO de cada teste. Não pare para fazer perguntas: execute, rode npx jest e commite.

## T-007 — Documentação Swagger das rotas do cadastro [pendente]

- Refs: US-008, AC-020
- Arquivos: src/modules/tenants/tenants.controller.ts, src/modules/tenants/dto/create-tenant.dto.ts, src/modules/tenants/dto/tenant-response.dto.ts, src/modules/tenants/dto/availability-response.dto.ts, test/tenants-swagger.e2e-spec.ts
- Esforço: medio
- Notas: decorators @ApiTags/@ApiOperation/@ApiResponse/@ApiProperty nos controllers e DTOs; teste consulta o documento gerado e verifica presença das 4 rotas, schemas e respostas 400/404/409. Mesmos arquivos de T-004/T-006 — roda depois deles. Tag @spec:AC-020 no TÍTULO do teste. Não pare para fazer perguntas: execute, rode npx jest e commite.
