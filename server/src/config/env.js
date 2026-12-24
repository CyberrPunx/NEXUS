import dotenv from 'dotenv';

// Lê o arquivo .env e coloca os valores em process.env
dotenv.config({ quiet: true });

// Variável obrigatória: se faltar, o servidor nem inicia.
function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name} (confira o arquivo .env)`);
  }
  return value;
}

// Segredo usado para assinar a sessão. Precisa ser longo e imprevisível.
function requiredSecret(name, minLength) {
  const value = required(name);
  if (value.length < minLength) {
    throw new Error(
      `${name} é curto demais (mínimo de ${minLength} caracteres). ` +
        `Gere um com: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`,
    );
  }
  return value;
}

// Número positivo opcional, com valor padrão.
function positiveNumber(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} deve ser um número maior que zero.`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  // Origem (endereço) do frontend que pode acessar a API. Vite usa a 5173.
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  databaseUrl: required('DATABASE_URL'),
  // Sessão (login)
  jwtSecret: requiredSecret('JWT_SECRET', 32),
  sessionHours: positiveNumber('SESSION_HOURS', 8), // duração da sessão
  // Segredo do "carimbo" do CPF (HMAC). É o que permite achar CPF repetido sem guardar o CPF.
  // NÃO é o mesmo do JWT_SECRET. Faça backup: se for perdido ou trocado, o sistema deixa de
  // reconhecer CPFs já cadastrados (a duplicidade passa a não ser detectada para eles).
  cpfPepper: requiredSecret('CPF_PEPPER', 32),
};

export const isProduction = env.nodeEnv === 'production';