import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// AD-003: o PrismaService só pode ser injetado por repositories (RFC-001 §8)
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
