import { Inject, Injectable } from '@nestjs/common';
import { ORDERS_REPOSITORY, OrdersRepository } from './orders.repository';

@Injectable()
export class OrdersService {
  constructor(
    @Inject(ORDERS_REPOSITORY)
    private readonly ordersRepository: OrdersRepository,
  ) {}
}
