import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { ORDERS_REPOSITORY, PrismaOrdersRepository } from './orders.repository';
import { OrdersService } from './orders.service';

// Módulo exemplar das camadas da RFC-001 §8: controller → service → repository (via token DI)
@Module({
  controllers: [OrdersController],
  providers: [
    OrdersService,
    { provide: ORDERS_REPOSITORY, useClass: PrismaOrdersRepository },
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
