import { Module } from '@nestjs/common';
import { TenantsController } from './tenants.controller';
import { PrismaTenantsRepository, TENANTS_REPOSITORY } from './tenants.repository';
import { TenantsService } from './tenants.service';

// Módulo das camadas da RFC-001 §8: controller → service → repository (via token DI)
@Module({
  controllers: [TenantsController],
  providers: [
    TenantsService,
    { provide: TENANTS_REPOSITORY, useClass: PrismaTenantsRepository },
  ],
  exports: [TenantsService],
})
export class TenantsModule {}
