# Spec: Cadastro de tenant (restaurante) com primeiro admin

> feature: cadastro-tenant
> status: rascunho

## Contexto

Primeira feature de negócio do produto (PRD 002, ADR-001): o restaurante (obrigatoriamente pessoa jurídica com CNPJ) se cadastra no site e vira um **tenant** da plataforma. Uma empresa não faz login — quem loga é uma pessoa física; por isso o cadastro cria, na mesma transação, a empresa (registro em `tenants`) e o primeiro usuário administrador (registro em `users`, pessoa física responsável, vinculada ao tenant). Os campos foram levantados a partir do onboarding de iFood/Rappi e dos dados exigidos para emissão futura de NF e cobrança em nome do tenant; a lista foi aprovada pelo dono do produto em 2026-08-01.

## Design (inline)

**Fluxo de telas aprovado — wizard de 4 etapas com envio único:**

1. **Responsável** — nome completo, CPF, e-mail, telefone, senha (será o primeiro admin do painel). O wizard valida a disponibilidade do e-mail nesta etapa (GET de disponibilidade).
2. **Empresa** — CNPJ, razão social, nome fantasia, categoria (RESTAURANTE, MERCADO, MERCEARIA, PADARIA), e-mail comercial, telefone. O wizard valida a disponibilidade do CNPJ nesta etapa.
3. **Endereço** — CEP, logradouro, número, complemento, bairro, cidade, UF.
4. **Revisão e envio** — um único `POST /tenants` atômico cria tenant + admin; o tenant nasce `ACTIVE` (decisão do produto — sem etapa de verificação na v1).

Dados fiscais (regime tributário, CNAE, IE/IM) e financeiros (banco/agência/conta/PIX) **não aparecem no wizard**: são todos opcionais no cadastro inicial e serão completados no painel em feature futura (decisão do produto). As colunas já existem no schema (feature fundacao-projeto).

**Rotas (padrão do projeto: POST cadastra, GET busca) — todas no documento Swagger:**

| Método e rota | Uso |
|---|---|
| `POST /tenants` | Cadastro atômico empresa + primeiro admin (tela 4) |
| `GET /tenants/:id` | Busca dados do tenant cadastrado |
| `GET /tenants/availability/cnpj/:cnpj` | Wizard tela 2 — CNPJ já cadastrado? |
| `GET /tenants/availability/email/:email` | Wizard tela 1 — e-mail de login já usado? |

**Módulo:** `src/modules/tenants/` (novo, seguindo camadas da RFC-001: controller → service → repository via token de DI; Prisma só no repository; dublê em memória do repository para os testes — ver ASM-001 da fundação).

## Histórias

### US-005 — Cadastro do restaurante com primeiro administrador

Como dono de restaurante, quero me cadastrar informando os dados da minha empresa e os meus dados pessoais, para que minha empresa entre na plataforma e eu seja o primeiro administrador do painel dela.

#### AC-007 — o cadastro cria a empresa e o administrador juntos

- **Dado** um payload válido com dados da empresa e do responsável
- **Quando** o cadastro é enviado (`POST /tenants`)
- **Então** a resposta é 201 com os identificadores do tenant e do usuário criado; a empresa nasce ativa (`status = ACTIVE`) e o responsável nasce vinculado a ela com papel de administrador (`role = ADMIN`)

#### AC-008 — nada é criado pela metade (atomicidade)

- **Dado** um payload cuja criação do usuário falha (ex.: e-mail já cadastrado por outro tenant)
- **Quando** o cadastro é enviado
- **Então** nenhum registro de empresa fica criado — tenant e admin nascem na mesma transação ou nada nasce

#### AC-009 — CNPJ inválido é recusado na hora

- **Dado** um payload com CNPJ de dígito verificador inválido (ou tamanho errado)
- **Quando** o cadastro é enviado
- **Então** a resposta é 400 com mensagem indicando o CNPJ como inválido

#### AC-010 — CPF inválido do responsável é recusado

- **Dado** um payload com CPF de dígito verificador inválido
- **Quando** o cadastro é enviado
- **Então** a resposta é 400 com mensagem indicando o CPF como inválido

#### AC-011 — CNPJ já cadastrado é recusado como conflito

- **Dado** uma empresa já cadastrada com determinado CNPJ
- **Quando** um novo cadastro chega com o mesmo CNPJ
- **Então** a resposta é 409 (conflito) informando que o CNPJ já está cadastrado

#### AC-012 — e-mail de login já usado é recusado como conflito

- **Dado** um usuário já cadastrado com determinado e-mail
- **Quando** um novo cadastro chega com o mesmo e-mail de responsável
- **Então** a resposta é 409 informando que o e-mail já está em uso

#### AC-013 — senha fraca é recusada

- **Dado** um payload com senha com menos de 8 caracteres ou sem letra ou sem número
- **Quando** o cadastro é enviado
- **Então** a resposta é 400 com mensagem sobre a política de senha

#### AC-014 — a senha nunca fica em texto claro

- **Dado** um cadastro válido enviado
- **Quando** a empresa e o admin são criados
- **Então** a senha é armazenada apenas como hash (bcrypt) e não aparece em nenhuma resposta da API

#### AC-015 — dados fiscais e financeiros não são exigidos no cadastro

- **Dado** um payload válido sem nenhum dado fiscal (regime tributário, CNAE, IE, IM) nem financeiro (banco, conta, PIX)
- **Quando** o cadastro é enviado
- **Então** a resposta é 201 — esses dados são opcionais e serão completados depois no painel

### US-006 — Consulta do cadastro

Como administrador recém-cadastrado, quero consultar os dados da minha empresa, para conferir o que ficou registrado.

#### AC-016 — busca do tenant retorna os dados sem informações sensíveis

- **Dado** uma empresa cadastrada
- **Quando** ela é buscada (`GET /tenants/:id`)
- **Então** a resposta é 200 com os dados cadastrais da empresa, sem hash de senha nem dados do usuário além do necessário (id, nome, e-mail do admin)

#### AC-017 — busca de tenant inexistente avisa que não achou

- **Dado** um identificador que não corresponde a nenhuma empresa
- **Quando** a busca é feita
- **Então** a resposta é 404

### US-007 — Validação antecipada no wizard (disponibilidade)

Como dono de restaurante preenchendo o wizard, quero saber na hora se meu CNPJ ou meu e-mail já estão cadastrados, para não descobrir o problema só na revisão final.

#### AC-018 — o wizard consulta disponibilidade do CNPJ

- **Dado** um CNPJ já cadastrado e um CNPJ livre
- **Quando** o wizard consulta a disponibilidade (`GET /tenants/availability/cnpj/:cnpj`)
- **Então** a resposta é 200 com `available: false` para o já cadastrado e `available: true` para o livre; CNPJ malformado responde 400

#### AC-019 — o wizard consulta disponibilidade do e-mail

- **Dado** um e-mail de login já usado e um e-mail livre
- **Quando** o wizard consulta a disponibilidade (`GET /tenants/availability/email/:email`)
- **Então** a resposta é 200 com `available: false` para o já usado e `available: true` para o livre

### US-008 — Rotas documentadas no Swagger

Como equipe de frontend, quero todas as rotas do cadastro descritas no documento OpenAPI, para implementar o wizard sem ler o código do backend.

#### AC-020 — o documento OpenAPI descreve todas as rotas do cadastro

- **Dado** a aplicação no ar com o Swagger da fundação
- **Quando** o documento OpenAPI é consultado (`GET /docs/json`)
- **Então** ele contém `POST /tenants`, `GET /tenants/{id}` e as duas rotas de disponibilidade, com schemas de request/response e as respostas de erro (400, 404, 409) descritas

## Fora de escopo

- Login/autenticação (JWT, sessão, recuperação de senha) — feature futura.
- Edição do cadastro (PATCH/PUT) e complemento de dados fiscais/financeiros no painel — feature futura.
- Convite de outros usuários/funcionários do tenant.
- Verificação do CNPJ na Receita Federal / enriquecimento externo.
- E-mail de confirmação/boas-vindas.
- Upload de logo e imagem de capa.
- Cadastro do consumidor final (PRD próprio).

## Suposições

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-004 | E-mail do usuário é único GLOBAL (é a credencial de login da plataforma inteira, não por tenant) | confirmada | Confirmada pelo dono do produto em 2026-08-01 |
| ASM-005 | CPF do usuário é único global na v1 — uma pessoa não pode ser admin de dois tenants (destravar isso é mudança futura) | confirmada | Confirmada pelo dono do produto em 2026-08-01 |
| ASM-006 | Hash de senha com bcrypt (bcryptjs, custo 10) — sem dependência nativa, suficiente para a v1 | confirmada | Confirmada pelo dono do produto em 2026-08-01 |
| ASM-007 | CNPJ/CPF são aceitos com ou sem máscara e armazenados só com dígitos | confirmada | Confirmada pelo dono do produto em 2026-08-01 |

## Perguntas em aberto

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-001 | Quais grupos de campos entram na tabela tenants? | respondida | Todos os propostos: identificação, fiscal, endereço, contato, negócio, financeiro e status (aprovado em 2026-08-01) |
| Q-002 | Dados fiscais são obrigatórios no cadastro inicial? | respondida | Não — todos opcionais; etapa fiscal vira feature separada no painel (aprovado em 2026-08-01) |
| Q-003 | Fluxo de telas: wizard multi-etapa ou formulário único? | respondida | Wizard com POST único e atômico ao final; sem a etapa fiscal → 4 etapas (aprovado em 2026-08-01) |
| Q-004 | Tenant nasce em qual status? | respondida | ACTIVE direto; validação apenas do dígito verificador do CNPJ (aprovado em 2026-08-01) |
