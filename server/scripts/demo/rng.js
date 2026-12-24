// Gerador de números "aleatórios" REPRODUTÍVEL: com a mesma semente, sai sempre o mesmo cenário.
// (Mulberry32: pequeno e suficiente para dados de demonstração.)
export function createRng(seed) {
  let state = seed >>> 0;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  const rng = {
    next,
    /** Inteiro de min até max (inclusive). */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** true com a probabilidade p (0 a 1). */
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    /** Embaralha uma CÓPIA da lista. */
    shuffle(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    /** Valor com cauda longa: muitos pequenos, poucos grandes (média ≈ mean). */
    exp: (mean) => -Math.log(1 - next()) * mean,
    /** Sorteia até k itens DIFERENTES; quanto maior o peso, maior a chance. */
    weightedSample(items, weights, k) {
      const pool = items.map((item, i) => ({ item, w: Math.max(weights[i], 0.0001) }));
      const out = [];
      while (out.length < k && pool.length > 0) {
        const total = pool.reduce((sum, p) => sum + p.w, 0);
        let r = next() * total;
        let index = 0;
        for (; index < pool.length - 1; index++) {
          r -= pool[index].w;
          if (r <= 0) break;
        }
        out.push(pool[index].item);
        pool.splice(index, 1);
      }
      return out;
    },
  };
  return rng;
}
