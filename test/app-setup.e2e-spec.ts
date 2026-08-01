import 'reflect-metadata';
import { Body, Controller, Module, Post } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { IsString } from 'class-validator';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/shared/database/prisma.service';
import { QueueModule } from '../src/shared/queue/queue.module';

// DTO/controller de prova: existe só para o teste exercitar a validação
// global (whitelist + forbidNonWhitelisted + transform) numa rota real.
class SampleDto {
  @IsString()
  nome!: string;
}

@Controller('test-validacao')
class ValidacaoTestController {
  @Post()
  criar(@Body() dto: SampleDto): SampleDto {
    return dto;
  }
}

@Module({ controllers: [ValidacaoTestController] })
class ValidacaoTestModule {}

// Dublê: substitui a conexão real com o Redis (BullMQ) por um módulo vazio
@Module({})
class QueueModuleStub {}

// Dublê: substitui a conexão real com o Postgres (Prisma) por um objeto inerte
class PrismaServiceStub {
  onModuleInit = jest.fn();
  onModuleDestroy = jest.fn();
}

describe('configureApp (Swagger + validação global)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, ValidacaoTestModule],
    })
      .overrideModule(QueueModule)
      .useModule(QueueModuleStub)
      .overrideProvider(PrismaService)
      .useValue(new PrismaServiceStub())
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    configureApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  // @spec:AC-005
  it('publica o documento OpenAPI em /docs (UI) e /docs/json (documento)', async () => {
    const ui = await app.inject({ method: 'GET', url: '/docs' });
    expect(ui.statusCode).toBe(200);

    const json = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(json.statusCode).toBe(200);

    const document = json.json();
    expect(document.openapi).toMatch(/^3\./);
    expect(document.info.title).toBe('Agendamento API');
    expect(document.paths).toBeDefined();
  });

  // @spec:AC-006
  it('rejeita com 400 payload com campo de tipo errado e campo desconhecido', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/test-validacao',
      payload: { nome: 123, campoDesconhecido: 'x' },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(Array.isArray(body.message)).toBe(true);
    expect(body.message.length).toBeGreaterThan(0);
  });
});
