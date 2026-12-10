// Барабан: 75 шаров в случайном порядке.
export function createDrum(rng) {
  const balls = rng.shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
  const drawn = new Set();
  const history = [];
  let pos = 0;
  return {
    draw() {
      if (pos >= balls.length) return null;
      const n = balls[pos++];
      drawn.add(n);
      history.push(n);
      return n;
    },
    has: (n) => drawn.has(n),
    get history() { return history; },
    get left() { return balls.length - pos; },
  };
}
