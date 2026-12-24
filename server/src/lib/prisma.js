import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client.ts';
import { env, isProduction } from '../config/env.js';

// O Prisma 7 precisa de um "adapter" (driver) para falar com o banco.
// Quebramos a DATABASE_URL (mysql://usuario:senha@host:porta/banco) em partes.
const url = new URL(env.databaseUrl);

const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.slice(1),
  connectionLimit: 5,
  // MySQL 8 local, sem SSL, costuma exigir isto para autenticar.
  // Só em desenvolvimento; em produção o ideal é usar SSL.
  allowPublicKeyRetrieval: !isProduction,
});

// Uma única instância para a aplicação inteira (não crie outra em outros arquivos).
export const prisma = new PrismaClient({ adapter });