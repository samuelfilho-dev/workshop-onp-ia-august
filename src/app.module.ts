import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CustomersModule } from './modules/customers/customers.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { OrdersModule } from './modules/orders/orders.module';
import { RestaurantsModule } from './modules/restaurants/restaurants.module';
import { SchedulingModule } from './modules/scheduling/scheduling.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { PrismaModule } from './shared/database/prisma.module';
import { QueueModule } from './shared/queue/queue.module';
import { RealtimeModule } from './shared/realtime/realtime.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    QueueModule,
    RealtimeModule,
    OrdersModule,
    SchedulingModule,
    RestaurantsModule,
    CustomersModule,
    NotificationsModule,
    TenantsModule,
  ],
})
export class AppModule {}
