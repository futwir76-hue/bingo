// Карточки 5×5. Клетка: индекс = ряд * 5 + колонка. Значение 0 — FREE.
export const LETTERS = ['B', 'I', 'N', 'G', 'O'];
export const COLUMNS = [[1, 15], [16, 30], [31, 45], [46, 60], [61, 75]];
export const FREE_INDEX = 12;

export function letterFor(n) {
  return LETTERS[Math.floor((n - 1) / 15)];
}

export function ballLabel(n) {
  return `${letterFor(n)}-${n}`;
}

export function generateCard(rng) {
  const cells = new Array(25);
  for (let c = 0; c < 5; c++) {
    const [lo, hi] = COLUMNS[c];
    const pool = [];
    for (let n = lo; n <= hi; n++) pool.push(n);
    rng.shuffle(pool);
    for (let r = 0; r < 5; r++) cells[r * 5 + c] = pool[r];
  }
  cells[FREE_INDEX] = 0;
  return { cells };
}

export function cardKey(card) {
  return card.cells.join(',');
}

// Несколько разных карточек одного игрока.
export function generateCards(rng, count) {
  const out = [];
  const keys = new Set();
  while (out.length < count) {
    const card = generateCard(rng);
    const key = cardKey(card);
    if (keys.has(key)) continue;
    keys.add(key);
    out.push(card);
  }
  return out;
}
