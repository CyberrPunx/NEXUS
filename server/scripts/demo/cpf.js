// Gera CPFs FICTÍCIOS, mas com os dígitos verificadores corretos (passam na validação do cadastro).
function checkDigit(digits) {
  const factor = digits.length + 1;
  const sum = digits.reduce((acc, d, i) => acc + d * (factor - i), 0);
  const rest = (sum * 10) % 11;
  return rest === 10 ? 0 : rest;
}

/** Devolve 11 dígitos (sem pontuação). Nunca todos iguais. */
export function makeCpf(rng) {
  for (;;) {
    const base = Array.from({ length: 9 }, () => rng.int(0, 9));
    if (base.every((d) => d === base[0])) continue;
    const d1 = checkDigit(base);
    const d2 = checkDigit([...base, d1]);
    return [...base, d1, d2].join('');
  }
}

export function formatCpf(digits) {
  return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}
