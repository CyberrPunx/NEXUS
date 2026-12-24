// Tempo de uma postagem, no estilo das redes sociais.
//
//   menos de 1 min  -> "32s"          1 a 59 min  -> "5 min"
//   1 a 23 h        -> "10h"          1 a 6 dias  -> "1d"
//   7 dias          -> "1 sem"
//   MAIS de 1 semana -> data completa: "27 de nov. de 2026" (ver PostCard: fica abaixo da postagem)
//
// Para "1 sem" aparecer por mais tempo (ex.: até 2 semanas), aumente RELATIVE_LIMIT_DAYS.
export const RELATIVE_LIMIT_DAYS = 8; // abaixo disso mostra tempo relativo; a partir daí, a data

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Data completa em português: "27 de nov. de 2026". */
export function formatFullDate(iso) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Data e hora por extenso (para o title e para leitores de tela): "27 de novembro de 2026 às 15:04". */
export function formatDateTime(iso) {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' });
}

/**
 * Devolve { label, isDate }:
 * - isDate false: label é o tempo relativo ("32s", "10h", "1d", "1 sem").
 * - isDate true: passou de uma semana; label é a data completa.
 * `now` existe para os testes e para o relógio da tela (ms).
 */
export function postTime(iso, now = Date.now()) {
  const diff = Math.max(0, now - new Date(iso).getTime()); // relógio do aparelho adiantado não gera tempo negativo

  if (diff < MINUTE) return { label: `${Math.max(1, Math.floor(diff / SECOND))}s`, isDate: false };
  if (diff < HOUR) return { label: `${Math.floor(diff / MINUTE)} min`, isDate: false };
  if (diff < DAY) return { label: `${Math.floor(diff / HOUR)}h`, isDate: false };
  if (diff < 7 * DAY) return { label: `${Math.floor(diff / DAY)}d`, isDate: false };
  if (diff < RELATIVE_LIMIT_DAYS * DAY) return { label: '1 sem', isDate: false };
  return { label: formatFullDate(iso), isDate: true };
}
