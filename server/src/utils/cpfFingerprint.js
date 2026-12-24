import { createHmac } from 'node:crypto';
import { env } from '../config/env.js';

// "Carimbo" do CPF: HMAC-SHA-256 com um segredo só do servidor (CPF_PEPPER).
//
// Por que existe, se o CPF já é guardado com Argon2?
//  - O Argon2 usa um "salt" aleatório: o mesmo CPF gera hashes diferentes, então o banco não
//    consegue comparar nem impor UNIQUE sobre ele. O carimbo, ao contrário, é sempre o mesmo
//    para o mesmo CPF, e por isso pode ter UNIQUE na coluna `cpf_hmac`.
//  - Um hash comum (sem segredo) seria quebrável: o CPF tem só ~1 bilhão de combinações.
//    Com o segredo (CPF_PEPPER), quem roubar só o banco não consegue testar CPFs.
// O Argon2 continua sendo gravado em `cpf` (segunda camada, usada na recuperação de senha).
const PREFIX = 'nexus:cpf:v1:'; // "v1" permite trocar o método no futuro sem confusão

export function cpfFingerprint(cpf) {
  const digits = String(cpf).replace(/\D/g, '');
  if (digits.length !== 11) throw new Error('cpfFingerprint: o CPF deve ter 11 dígitos.');
  return createHmac('sha256', env.cpfPepper).update(PREFIX + digits).digest('hex'); // 64 caracteres
}
