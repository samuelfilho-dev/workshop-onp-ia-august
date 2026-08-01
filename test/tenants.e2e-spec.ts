import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { InMemoryTenantsRepository } from '../src/modules/tenants/testing/in-memory-tenants.repository';
import { TENANTS_REPOSITORY } from '../src/modules/tenants/tenants.repository';
import { PrismaService } from '../src/shared/database/prisma.service';
import { QueueModule } from '../src/shared/queue/queue.module';

// Dublê: substitui a conexão real com o Redis (BullMQ) por um módulo vazio
@Module({})
class QueueModuleStub {}

// Dublê: substitui a conexão real com o Postgres (Prisma) por um objeto inerte
class PrismaServiceStub {
  onModuleInit = jest.fn();
  onModuleDestroy = jest.fn();
}

// Mesmo algoritmo de dígito verificador de src/shared/validation — gera CNPJ/CPF
// válidos e únicos por teste, sem colidir com os dados de outros casos do arquivo.
function calcCheckDigit(digits: number[], weights: number[]): number {
  const sum = digits.reduce((acc, digit, index) => acc + digit * weights[index], 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

function buildValidCnpj(seq: number): string {
  const base = `${String(seq).padStart(8, '0')}0001`.split('').map(Number);
  const d1 = calcCheckDigit(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcCheckDigit([...base, d1], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return [...base, d1, d2].join('');
}

function buildValidCpf(seq: number): string {
  const base = String(seq).padStart(9, '0').split('').map(Number);
  const d1 = calcCheckDigit(base, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcCheckDigit([...base, d1], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return [...base, d1, d2].join('');
}

let sequencia = 0;
function proximaSequencia(): number {
  sequencia += 1;
  return sequencia;
}

function buildPayload(overrides: { cnpj?: string; cpf?: string; email?: string } = {}) {
  const n = proximaSequencia();

  return {
    responsavel: {
      nomeCompleto: 'Maria da Silva',
      cpf: overrides.cpf ?? buildValidCpf(n),
      email: overrides.email ?? `admin${n}@example.com`,
      telefone: '11999999999',
      senha: 'senha123',
    },
    empresa: {
      cnpj: overrides.cnpj ?? buildValidCnpj(n),
      razaoSocial: 'Restaurante da Maria LTDA',
      nomeFantasia: 'Restaurante da Maria',
      categoria: 'RESTAURANTE',
      emailComercial: `contato${n}@example.com`,
      telefone: '1133334444',
    },
    endereco: {
      cep: '01001000',
      logradouro: 'Praça da Sé',
      numero: '100',
      bairro: 'Sé',
      cidade: 'São Paulo',
      uf: 'SP',
    },
  };
}

describe('Tenants (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(QueueModule)
      .useModule(QueueModuleStub)
      .overrideProvider(PrismaService)
      .useValue(new PrismaServiceStub())
      .overrideProvider(TENANTS_REPOSITORY)
      .useClass(InMemoryTenantsRepository)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    configureApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /tenants cria a empresa e o administrador juntos, empresa ACTIVE @spec:AC-007', async () => {
    const payload = buildPayload();

    const response = await app.inject({ method: 'POST', url: '/tenants', payload });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.id).toEqual(expect.any(String));
    expect(body.admin.id).toEqual(expect.any(String));
    expect(body.status).toBe('ACTIVE');
    expect(body.admin.email).toBe(payload.responsavel.email);
  });

  it('POST /tenants não deixa nenhum registro de empresa quando o cadastro falha (atomicidade) @spec:AC-008', async () => {
    const primeiro = buildPayload();
    await app.inject({ method: 'POST', url: '/tenants', payload: primeiro });

    const segundo = buildPayload({ email: primeiro.responsavel.email });
    const resposta = await app.inject({ method: 'POST', url: '/tenants', payload: segundo });
    expect(resposta.statusCode).toBe(409);

    const disponibilidade = await app.inject({
      method: 'GET',
      url: `/tenants/availability/cnpj/${segundo.empresa.cnpj}`,
    });
    expect(disponibilidade.json().available).toBe(true);
  });

  it('POST /tenants recusa CNPJ já cadastrado com 409 @spec:AC-011', async () => {
    const primeiro = buildPayload();
    const primeiraResposta = await app.inject({ method: 'POST', url: '/tenants', payload: primeiro });
    expect(primeiraResposta.statusCode).toBe(201);

    const segundo = buildPayload({ cnpj: primeiro.empresa.cnpj });
    const segundaResposta = await app.inject({ method: 'POST', url: '/tenants', payload: segundo });

    expect(segundaResposta.statusCode).toBe(409);
    expect(segundaResposta.json().message).toMatch(/cnpj/i);
  });

  it('POST /tenants recusa e-mail de login já usado com 409 @spec:AC-012', async () => {
    const primeiro = buildPayload();
    await app.inject({ method: 'POST', url: '/tenants', payload: primeiro });

    const segundo = buildPayload({ email: primeiro.responsavel.email });
    const resposta = await app.inject({ method: 'POST', url: '/tenants', payload: segundo });

    expect(resposta.statusCode).toBe(409);
    expect(resposta.json().message).toMatch(/mail/i);
  });

  it('POST /tenants aceita payload sem nenhum dado fiscal ou financeiro @spec:AC-015', async () => {
    const payload = buildPayload();
    expect(payload.empresa).not.toHaveProperty('regimeTributario');
    expect(payload.empresa).not.toHaveProperty('banco');

    const response = await app.inject({ method: 'POST', url: '/tenants', payload });

    expect(response.statusCode).toBe(201);
  });

  it('GET /tenants/:id retorna os dados cadastrais sem informações sensíveis @spec:AC-016', async () => {
    const payload = buildPayload();
    const criado = await app.inject({ method: 'POST', url: '/tenants', payload });
    const id = criado.json().id;

    const resposta = await app.inject({ method: 'GET', url: `/tenants/${id}` });

    expect(resposta.statusCode).toBe(200);
    const body = resposta.json();
    expect(body.cnpj).toBe(payload.empresa.cnpj);
    expect(body.admin).toEqual({
      id: expect.any(String),
      nomeCompleto: payload.responsavel.nomeCompleto,
      email: payload.responsavel.email,
    });
    expect(JSON.stringify(body)).not.toMatch(/senha/i);
  });

  it('GET /tenants/:id avisa 404 quando o tenant não existe @spec:AC-017', async () => {
    const resposta = await app.inject({
      method: 'GET',
      url: '/tenants/00000000-0000-0000-0000-000000000000',
    });

    expect(resposta.statusCode).toBe(404);
  });

  it('GET /tenants/availability/cnpj/:cnpj informa disponibilidade e recusa CNPJ malformado @spec:AC-018', async () => {
    const payload = buildPayload();
    await app.inject({ method: 'POST', url: '/tenants', payload });

    const cadastrado = await app.inject({
      method: 'GET',
      url: `/tenants/availability/cnpj/${payload.empresa.cnpj}`,
    });
    expect(cadastrado.statusCode).toBe(200);
    expect(cadastrado.json().available).toBe(false);

    const livre = await app.inject({
      method: 'GET',
      url: `/tenants/availability/cnpj/${buildValidCnpj(proximaSequencia())}`,
    });
    expect(livre.statusCode).toBe(200);
    expect(livre.json().available).toBe(true);

    const malformado = await app.inject({ method: 'GET', url: '/tenants/availability/cnpj/123' });
    expect(malformado.statusCode).toBe(400);
  });

  it('GET /tenants/availability/email/:email informa disponibilidade do e-mail @spec:AC-019', async () => {
    const payload = buildPayload();
    await app.inject({ method: 'POST', url: '/tenants', payload });

    const usado = await app.inject({
      method: 'GET',
      url: `/tenants/availability/email/${encodeURIComponent(payload.responsavel.email)}`,
    });
    expect(usado.statusCode).toBe(200);
    expect(usado.json().available).toBe(false);

    const emailLivre = `livre${proximaSequencia()}@example.com`;
    const livre = await app.inject({
      method: 'GET',
      url: `/tenants/availability/email/${encodeURIComponent(emailLivre)}`,
    });
    expect(livre.statusCode).toBe(200);
    expect(livre.json().available).toBe(true);
  });
});
