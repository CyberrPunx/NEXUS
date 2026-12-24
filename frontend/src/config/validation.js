// Limites e regras de validação do frontend, em um só lugar.
// O backend valida tudo de novo; estes valores devem ficar alinhados com ele.

// Vêm do banco (dbNexus):
export const FIELD_LIMITS = {
  nome: 150, // usuario.nome VARCHAR(150)
  sobrenome: 200, // usuario.sobrenome VARCHAR(200)
  email: 250, // usuario.email VARCHAR(250)
  username: 30, // usuario.username VARCHAR(30)
};

// Nome de usuário (mesmas regras do backend):
// letras minúsculas, números, ponto, underline e hífen; sem começar nem terminar com símbolo.
export const USERNAME_RULES = {
  minLength: 3, // regra do projeto
  maxLength: FIELD_LIMITS.username,
  pattern: /^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/,
  // Nomes que parecem ser da administração (o backend também bloqueia).
  reserved: ['admin', 'administrador', 'administracao', 'adm', 'nexus', 'root', 'suporte', 'moderador', 'moderacao', 'sistema'],
};

export const PASSWORD_RULES = {
  minLength: 8, // regra do projeto
  // Limite TÉCNICO (não é regra de negócio), igual ao do backend:
  // evita senhas gigantes que sobrecarregam o servidor no hash.
  maxLength: 128,
};

// Limites de imagem (iguais aos do backend: JPG/PNG/WebP, até 2 MB).
// O backend confere o conteúdo real do arquivo; aqui é só para avisar cedo.
// SVG fica de fora de propósito (pode conter script).
export const IMAGE_RULES = {
  acceptedTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxSizeBytes: 2 * 1024 * 1024, // 2 MB
};

// Apenas para pegar erro de digitação (ex.: ano 0200).
// NÃO é regra de negócio (idade mínima não foi definida).
export const MIN_BIRTH_DATE = '1900-01-01';