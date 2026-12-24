// Só para os scripts de teste (try-*): gera CPFs VÁLIDOS e DIFERENTES entre si.
// Como o sistema agora recusa CPF repetido, cada pessoa de teste precisa de um CPF próprio.
// Os números são fictícios (gerados por conta), não pertencem a pessoas de propósito.
export function cpfDeTeste(n) {
  const base = String(100000000 + Number(n)).slice(-9).split('').map(Number);
  const dv = (digits) => {
    const len = digits.length;
    const sum = digits.reduce((acc, d, i) => acc + d * (len + 1 - i), 0);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  const d2 = dv([...base, d1]);
  return [...base, d1, d2].join('');
}

let seq = 0;
/** Próximo CPF de teste ainda não usado neste processo (só dígitos). */
export const proximoCpf = () => cpfDeTeste(++seq * 7919);
