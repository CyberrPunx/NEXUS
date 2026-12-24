import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

// Limites do texto da regra. A coluna é TEXT (até 65.535 bytes), mas o servidor só aceita
// corpos de até 10 KB (express.json em app.js), então ficamos bem abaixo disso.
export const RULE_LIMITS = {
  textoMin: 20, // evita publicar uma regra vazia ou "teste" por engano
  textoMax: 4000, // caracteres (cerca de 600 palavras)
  textoMaxBytes: 8000, // acentos e emojis ocupam mais de 1 byte; mantém o corpo abaixo de 10 KB
};

const textoSchema = z
  .string()
  .min(1, 'Escreva o texto da regra.')
  .min(RULE_LIMITS.textoMin, `A regra deve ter no mínimo ${RULE_LIMITS.textoMin} caracteres.`)
  .max(RULE_LIMITS.textoMax, `A regra deve ter no máximo ${RULE_LIMITS.textoMax} caracteres.`)
  .refine(
    (texto) => Buffer.byteLength(texto, 'utf8') <= RULE_LIMITS.textoMaxBytes,
    'O texto é grande demais. Reduza o tamanho (muitos emojis ou símbolos ocupam mais espaço).',
  );

// Texto limpo: quebras de linha do Windows viram \n e as pontas são aparadas.
// Assim "igual ao texto vigente" não depende de espaço sobrando ou do tipo de quebra de linha.
export const normalizeRuleText = (value) =>
  typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : '';

/**
 * Valida o corpo de POST /api/admin/regra-comunidade:  { texto, baseId }
 *  - texto:  o texto da nova versão.
 *  - baseId: id da regra que o administrador estava vendo ao editar (null se ainda não existe
 *            nenhuma). Serve para não publicar por cima de uma versão que outro administrador
 *            publicou nesse meio-tempo.
 */
export function validatePublishInput(body) {
  const source = body ?? {};
  const texto = normalizeRuleText(source.texto);
  const fields = {};

  const parsed = textoSchema.safeParse(texto);
  if (!parsed.success) fields.texto = parsed.error.issues[0].message;

  const { baseId } = source;
  const baseIdOk = baseId === null || (Number.isInteger(baseId) && baseId > 0);
  if (!baseIdOk) fields.baseId = 'Versão de referência inválida. Recarregue a página.';

  if (Object.keys(fields).length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Há campos com dados inválidos. Confira e tente novamente.',
      fields,
    );
  }

  return { texto, baseId };
}
