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

describe('Tenants Swagger doc (e2e)', () => {
  let app: NestFastifyApplication;
  let document: any;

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

    const resposta = await app.inject({ method: 'GET', url: '/docs/json' });
    document = resposta.json();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /docs/json descreve todas as rotas do cadastro com schemas e erros 400/404/409 @spec:AC-020', async () => {
    expect(document.paths['/tenants']).toBeDefined();
    expect(document.paths['/tenants/{id}']).toBeDefined();
    expect(document.paths['/tenants/availability/cnpj/{cnpj}']).toBeDefined();
    expect(document.paths['/tenants/availability/email/{email}']).toBeDefined();

    const post = document.paths['/tenants'].post;
    expect(post.responses['201']).toBeDefined();
    expect(post.responses['400']).toBeDefined();
    expect(post.responses['409']).toBeDefined();
    const createSchemaRef = post.requestBody.content['application/json'].schema.$ref;
    expect(createSchemaRef).toBeDefined();
    const createSchemaName = createSchemaRef.split('/').pop();
    expect(document.components.schemas[createSchemaName].properties).toEqual(
      expect.objectContaining({
        responsavel: expect.anything(),
        empresa: expect.anything(),
        endereco: expect.anything(),
      }),
    );

    const getById = document.paths['/tenants/{id}'].get;
    expect(getById.responses['200']).toBeDefined();
    expect(getById.responses['404']).toBeDefined();

    const availabilityCnpj = document.paths['/tenants/availability/cnpj/{cnpj}'].get;
    expect(availabilityCnpj.responses['200']).toBeDefined();
    expect(availabilityCnpj.responses['400']).toBeDefined();

    const availabilityEmail = document.paths['/tenants/availability/email/{email}'].get;
    expect(availabilityEmail.responses['200']).toBeDefined();
  });
});
