import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  // no .env file, rely on the real environment
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.js',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
