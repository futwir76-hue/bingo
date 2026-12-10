// Барабан: 75 шаров в случайном порядке.
export function createDrum(rng) {
  const balls = rng.shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
  const drawn = new Map();   // число → порядковый номер выпадения
  const history = [];
  let pos = 0;
  return {
    draw() {
      if (pos >= balls.length) return null;
      const n = balls[pos++];
      drawn.set(n, history.length);
      history.push(n);
      return n;
    },
    has: (n) => drawn.has(n),
    // Сколько шаров вышло после этого числа (0 — это текущий шар).
    ballsSince: (n) => (drawn.has(n) ? history.length - 1 - drawn.get(n) : -1),
    get history() { return history; },
    get left() { return balls.length - pos; },
  };
}
