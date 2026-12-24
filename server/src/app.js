import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { UPLOADS_DIR, UPLOADS_URL_PREFIX } from './config/uploads.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import routes from './routes/index.js';

const app = express();

app.disable('x-powered-by'); // não anuncia que usamos Express

// CORS: só o frontend configurado pode acessar a API.
// credentials: true permite cookies (o frontend usa credentials: 'include').
app.use(cors({ origin: env.frontendUrl, credentials: true }));

// Lê corpos em JSON, com limite de tamanho.
app.use(express.json({ limit: '10kb' }));

// Lê os cookies da requisição (precisamos do cookie de sessão).
app.use(cookieParser());

// Imagens enviadas (ex.: GET /uploads/avatars/<arquivo>.jpg).
// Sem listagem de pasta, sem arquivos ocultos, e o navegador não "adivinha" o tipo.
app.use(
  UPLOADS_URL_PREFIX,
  express.static(UPLOADS_DIR, {
    index: false,
    dotfiles: 'deny',
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  }),
);

app.use('/api', routes);

// Sempre por último: 404 e tratamento de erros.
app.use(notFoundHandler);
app.use(errorHandler);

export default app;