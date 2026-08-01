# ADR-001: Multi-tenancy com Banco de Dados Único e Schema Compartilhado

- **Data**: 2026-08-01
- **Status**: Aceito
- **Decisores**: Equipe do projeto
- **Tags**: arquitetura, multi-tenancy, banco-de-dados, cadastro

## Contexto e Problema

O produto atende dois perfis distintos de usuário ([PRD 001](../prds/001-definicao-inicias-produto.md)): o **restaurante** (cliente direto, pessoa jurídica com CNPJ obrigatório, que contrata o software) e o **cliente do restaurante** (consumidor final, que faz pedidos no marketplace). O [PRD 002](../prds/002-fluxo-cadastro-cliente-v1.md) define que os cadastros dos dois perfis seguem fluxos separados e estabelece o restaurante como **tenant** do sistema.

Era preciso decidir como isolar os dados de cada restaurante (pedidos, cardápios, agendamentos, clientes) no PostgreSQL 17 já escolhido na [RFC-001](../rfcs/rfc-001-stack-e-arquitetura.md).

## Direcionadores da Decisão

- Clientes diretos são **pequenos e médios restaurantes** — volume de dados por tenant é modesto; o número de tenants pode crescer.
- Equipe pequena, operação simples: uma única instância de banco, um único pipeline de migrations (Prisma 7).
- O marketplace exige consultas **cross-tenant** (ex.: listar restaurantes próximos ao consumidor).
- Custo de infraestrutura baixo na fase inicial do produto.

## Opções Consideradas

- Banco único com schema compartilhado e coluna discriminadora `tenant_id`
- Banco único com um schema PostgreSQL por tenant
- Um banco de dados por tenant

## Resultado da Decisão

Opção escolhida: **banco único com schema compartilhado e coluna `tenant_id`**. Todos os tenants (restaurantes) vivem na tabela de restaurantes; toda tabela com dados pertencentes a um restaurante carrega `tenant_id` (FK para o restaurante) e é filtrada por ele em todas as consultas. O cadastro do restaurante (PRD 002) é o fluxo que **cria o tenant**; o cadastro do consumidor final será definido em PRD próprio — este ADR não fixa se o registro do consumidor será global (uma conta para todo o marketplace) ou escopado por tenant, apenas garante que ambos os modelos são suportados pelo schema compartilhado.

### Consequências Positivas

- Uma migration, um backup, uma conexão pool — operação mínima para a equipe atual.
- Consultas cross-tenant do marketplace são SQL comum, sem federação.
- Onboarding de tenant é um `INSERT`, sem provisionamento de infraestrutura.

### Consequências Negativas

- Isolamento é **lógico, não físico**: um filtro `tenant_id` esquecido vaza dados entre restaurantes. Mitigação obrigatória: escopo de tenant aplicado em camada central (extension do Prisma Client / repository base), nunca manualmente em cada query — com Row-Level Security do PostgreSQL como reforço se necessário.
- *Noisy neighbor*: um tenant com carga alta afeta os demais (mitigável com índices compostos iniciando por `tenant_id` e rate limiting).
- Backup/restore ou exclusão (LGPD) de um único tenant exige operações filtradas, não drop de banco.

## Prós e Contras das Opções

### Banco único, schema compartilhado (`tenant_id`) ✅ Escolhida

- ✅ Operação e migrations únicas; menor custo; cross-tenant trivial
- ✅ Suporte natural do Prisma 7 (um schema, um client)
- ❌ Isolamento depende de disciplina/tooling na aplicação

### Schema por tenant

- ✅ Isolamento maior sem múltiplos bancos
- ❌ Prisma não gerencia N schemas dinâmicos bem; migrations multiplicadas por tenant
- ❌ Consultas cross-tenant (marketplace) tornam-se complexas

### Banco por tenant

- ✅ Isolamento físico máximo; backup/restore por tenant trivial
- ❌ Custo e complexidade operacional incompatíveis com equipe e fase atuais
- ❌ Inviabiliza o marketplace com consultas simples

## Links

- [PRD 001 — Definições iniciais do produto](../prds/001-definicao-inicias-produto.md)
- [PRD 002 — Fluxo de cadastro de cliente v1](../prds/002-fluxo-cadastro-cliente-v1.md)
- [RFC-001 — Stack e arquitetura](../rfcs/rfc-001-stack-e-arquitetura.md) (PostgreSQL 17, Prisma 7, monólito modular NestJS)
