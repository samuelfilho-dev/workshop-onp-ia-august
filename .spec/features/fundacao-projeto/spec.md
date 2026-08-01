# Spec: Fundação do projeto

> feature: fundacao-projeto
> status: rascunho

## Contexto

O repositório tem apenas o esqueleto da RFC-001 (módulos NestJS vazios, schema Prisma sem modelos, sem testes, sem Swagger). Antes da primeira feature de negócio ([cadastro-tenant](../cadastro-tenant/spec.md), PRD 002), é preciso a fundação executável: infraestrutura de testes (Jest), modelo de dados multi-tenant do ADR-001 (tabelas `tenants` e `users`), documentação OpenAPI/Swagger publicada pela API e validação global de entrada.

## Histórias

### US-001 — Infraestrutura de testes executável

Como equipe de desenvolvimento, quero rodar `npm test` com Jest configurado para TypeScript, para que cada critério de aceite do projeto vire um teste executável e o gate mecânico (verify/audit) funcione.

#### AC-001 — a suíte de testes roda e a aplicação inicializa

- **Dado** o repositório com as dependências instaladas e sem Postgres/Redis no ar
- **Quando** a suíte de testes executa (`npm test`)
- **Então** o Jest roda os testes em TypeScript e o módulo raiz da aplicação (`AppModule`) compila e inicializa sem erros (com as conexões externas substituídas por dublês de teste)

### US-002 — Modelo de dados multi-tenant

Como equipe de desenvolvimento, quero os modelos `Tenant` e `User` no schema Prisma com as constraints do ADR-001, para que os dados de cada restaurante fiquem isolados por `tenant_id` e duplicidades (CNPJ, e-mail, CPF) sejam impossíveis no banco.

#### AC-002 — o schema define a empresa (tenant) com CNPJ único

- **Dado** o schema Prisma do projeto
- **Quando** o schema é inspecionado
- **Então** existe o modelo `Tenant` com: `cnpj` único; `razaoSocial`, `nomeFantasia`, `categoria`, `emailComercial`, `telefone` e endereço completo (`cep`, `logradouro`, `numero`, `complemento` opcional, `bairro`, `cidade`, `uf`, `codigoMunicipioIbge` opcional) obrigatórios; dados fiscais (`inscricaoEstadual`, `inscricaoMunicipal`, `cnaePrincipal`, `regimeTributario`) e financeiros (`banco`, `agencia`, `conta`, `tipoConta`, `chavePix`) opcionais; `status` com default `ACTIVE`

#### AC-003 — o schema define o usuário pessoa física vinculado ao tenant

- **Dado** o schema Prisma do projeto
- **Quando** o schema é inspecionado
- **Então** existe o modelo `User` com `tenantId` obrigatório (relação com `Tenant`), `email` único global, `cpf` único global, `nomeCompleto`, `telefone`, `senhaHash` e `role` com valor possível `ADMIN`

#### AC-004 — a migration inicial cria as tabelas no banco

- **Dado** o diretório `prisma/migrations`
- **Quando** o SQL da migration inicial é inspecionado
- **Então** ele cria as tabelas `tenants` e `users` com unique indexes de `cnpj`, `email` e `cpf` e chave estrangeira `users.tenant_id → tenants.id`

### US-003 — Documentação viva da API (Swagger)

Como equipe (backend e frontend), quero um documento OpenAPI publicado pela própria API, para que toda rota desenvolvida fique documentada automaticamente e o wizard de cadastro seja implementado sem ler o código do backend.

#### AC-005 — o documento OpenAPI fica disponível na API

- **Dado** a aplicação no ar
- **Quando** alguém acessa a documentação (`GET /docs` para a UI e `GET /docs/json` para o documento)
- **Então** recebe um documento OpenAPI 3.x com o título do projeto e a lista de rotas registradas

### US-004 — Validação global de entrada

Como equipe de desenvolvimento, quero validação automática dos DTOs em todas as rotas, para que payloads inválidos sejam rejeitados com resposta 400 padronizada sem código manual em cada controller.

#### AC-006 — payload inválido é rejeitado em qualquer rota

- **Dado** a aplicação com o pipe de validação global configurado (whitelist + transform + forbidNonWhitelisted)
- **Quando** uma rota recebe payload com campo de tipo errado ou campo desconhecido
- **Então** a resposta é 400 com a lista de mensagens de erro, e o campo desconhecido é recusado (não chega ao service)

## Fora de escopo

- Modelos de pedidos, cardápio, agendamento (features futuras).
- Autenticação/login (JWT, sessão) — o cadastro apenas cria a credencial.
- Row-Level Security no PostgreSQL (mitigação adicional citada no ADR-001; a v1 usa escopo em camada de aplicação).
- Pipeline de CI.

## Suposições

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-001 | Os testes automatizados rodam sem serviços externos (Postgres/Redis desligados): a camada de acesso a dados é substituída por dublês em memória nos testes; prova contra banco real fica para uma feature futura de CI/integração | confirmada | Confirmada pelo dono do produto em 2026-08-01 |
| ASM-002 | Jest com ts-jest (caminho pavimentado NestJS 11), não SWC/vitest | confirmada | Confirmada pelo dono do produto em 2026-08-01 |
| ASM-003 | O documento Swagger fica em `/docs` (UI) e `/docs/json` (JSON), sem autenticação na v1 | confirmada | Confirmada pelo dono do produto em 2026-08-01 |

## Perguntas em aberto

Nenhuma.
