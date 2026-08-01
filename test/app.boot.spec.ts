import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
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

describe('AppModule (boot)', () => {
  // @spec:AC-001
  it('compila e inicializa sem Postgres/Redis no ar', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(QueueModule)
      .useModule(QueueModuleStub)
      .overrideProvider(PrismaService)
      .useValue(new PrismaServiceStub())
      .compile();

    await moduleRef.init();
    expect(moduleRef.get(AppModule)).toBeDefined();

    await moduleRef.close();
  });
});
