import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma 7: a connection URL saiu do schema.prisma e vive aqui (usada pelo Migrate/CLI).
// O runtime usa o driver adapter no PrismaService.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://agendamento:agendamento@localhost:5432/agendamento',
  },
});
