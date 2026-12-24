import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';

const server = app.listen(env.port, () => {
  console.log(`Servidor Nexus rodando em http://localhost:${env.port}`);
  console.log(`Frontend permitido (CORS): ${env.frontendUrl}`);
});

// Ctrl+C: fecha o servidor e a conexão com o banco antes de sair.
async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);