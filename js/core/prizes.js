// Счётчики линий и проверка ступеней. Без обращения к экрану.
import { FREE_INDEX } from './cards.js';

// 12 линий: 5 рядов, 5 колонок, 2 диагонали.
export const LINES = (() => {
  const lines = [];
  for (let r = 0; r < 5; r++) lines.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
  for (let c = 0; c < 5; c++) lines.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
  lines.push([0, 6, 12, 18, 24]);
  lines.push([4, 8, 12, 16, 20]);
  return lines;
})();

export const LINE_MASKS = LINES.map((l) => l.reduce((m, i) => m | (1 << i), 0));

// Какие линии считаются в комнате: ряды всегда, колонки и диагонали — по галочкам.
//   lines = { rows: true, cols, diags }; без настройки — все 12 (старое поведение).
export const ALL_LINES = { rows: true, cols: true, diags: true };
export function activeLines(lines = ALL_LINES) {
  return LINES.map((_, id) => (id < 5 ? true : id < 10 ? !!lines.cols : !!lines.diags));
}
const ALL_ACTIVE = activeLines();
const FULL_MASK = (1 << 25) - 1;

// Для каждой клетки — какие линии через неё проходят.
const CELL_LINES = Array.from({ length: 25 }, () => []);
LINES.forEach((line, id) => line.forEach((i) => CELL_LINES[i].push(id)));

function popcount(x) {
  let c = 0;
  while (x) { x &= x - 1; c++; }
  return c;
}

// Состояние карточки: отметки и счётчики. FREE закрыта сразу.
export function createCardState(card, active = ALL_ACTIVE) {
  const index = new Map();
  card.cells.forEach((n, i) => { if (n) index.set(n, i); });
  const st = {
    card,
    index,                          // число → клетка
    markedMask: 0,
    marked: 0,                      // закрыто клеток (вместе с FREE)
    lineCounts: new Array(LINES.length).fill(0),
    lines: 0,                       // полностью собранных линий (только тех, что считаются в комнате)
    active,                         // active[l] — считается ли линия l
  };
  markCell(st, FREE_INDEX);
  return st;
}

// Отметить клетку. Меняет только затронутые счётчики.
export function markCell(st, i) {
  const bit = 1 << i;
  if (st.markedMask & bit) return false;
  st.markedMask |= bit;
  st.marked++;
  for (const l of CELL_LINES[i]) {
    if (++st.lineCounts[l] === 5 && st.active[l]) st.lines++;
  }
  return true;
}

export function isMarked(st, i) {
  return (st.markedMask & (1 << i)) !== 0;
}

export function stageMet(st, stage) {
  return stage.blackout ? st.marked === 25 : st.lines >= stage.lines;
}

// Сколько клеток ещё замазать до ступени (точно, с учётом пересечений линий).
export function remainingFor(st, stage) {
  if (stageMet(st, stage)) return 0;
  if (stage.blackout) return 25 - st.marked;
  const unmarked = ~st.markedMask & FULL_MASK;
  const need = stage.lines - st.lines;
  const open = [];
  for (let l = 0; l < LINES.length; l++) if (st.active[l] && st.lineCounts[l] < 5) open.push(LINE_MASKS[l]);
  let best = Infinity;
  (function pick(start, left, mask) {
    if (left === 0) {
      const c = popcount(mask & unmarked);
      if (c < best) best = c;
      return;
    }
    for (let k = start; k <= open.length - left; k++) pick(k + 1, left - 1, mask | open[k]);
  })(0, need, 0);
  return best;
}

// Индекс первой карточки игрока, на которой ступень собрана, или -1.
export function findWinningCard(states, stage) {
  return states.findIndex((st) => stageMet(st, stage));
}
