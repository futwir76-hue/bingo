// Фигуры как маски 5×5 (этап 5). Пока заготовка.
export function maskFromRows(rows) {
  let m = 0;
  rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'X') m |= 1 << (r * 5 + c); }));
  return m;
}

export const PATTERNS = {
  corners: maskFromRows(['X...X', '.....', '.....', '.....', 'X...X']),
};
