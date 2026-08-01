import { Module } from '@nestjs/common';

// Producers e consumidores BullMQ (@nestjs/bullmq) — workers rodam em processos separados (RFC-001 §7, §8)
@Module({})
export class NotificationsModule {}
