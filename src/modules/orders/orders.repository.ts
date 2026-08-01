import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/database/prisma.service';

export const ORDERS_REPOSITORY = Symbol('ORDERS_REPOSITORY');

// AD-006: services dependem desta interface, nunca do Prisma diretamente.
// Contratos (métodos) são definidos junto com a primeira feature.
export interface OrdersRepository {}

@Injectable()
export class PrismaOrdersRepository implements OrdersRepository {
  constructor(private readonly prisma: PrismaService) {}
}
