// Карточки игрока: отрисовка, нажатия, клякса маркера, счётчик «осталось».
import { LETTERS, FREE_INDEX } from '../core/cards.js';
import { remainingFor, isMarked } from '../core/prizes.js';
import { el } from './dom.js';

// Неровные кляксы (viewBox 0 0 100 100).
const BLOBS = [
  'M52 6c16 1 33 9 39 24 6 14 2 27 3 40-2 14-14 23-28 25-13 3-25 1-37-5C17 84 6 73 6 58 5 44 10 30 18 21 26 12 38 5 52 6Z',
  'M47 5c15-2 31 5 40 17 9 11 9 26 7 39-3 15-11 28-26 32-14 5-30 2-42-7C14 78 6 64 7 49 8 35 14 22 24 14c7-6 15-8 23-9Z',
  'M55 8c13 2 27 6 34 18 8 12 6 27 2 40-4 12-13 24-27 27-13 3-28 2-39-6C14 80 7 67 8 53c0-15 5-29 16-38 9-7 20-9 31-7Z',
  'M50 4c14 0 28 8 36 19 9 12 10 28 5 41-4 13-16 23-30 27-13 4-28 1-38-8C12 75 6 61 8 47c2-14 9-27 20-35 6-5 14-8 22-8Z',
];
const SVG_NS = 'http://www.w3.org/2000/svg';

function makeBlob() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'blob');
  svg.style.setProperty('--rot', `${Math.floor(Math.random() * 360)}deg`);
  svg.style.setProperty('--sc', (0.92 + Math.random() * 0.14).toFixed(2));
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', BLOBS[Math.floor(Math.random() * BLOBS.length)]);
  svg.append(path);
  return svg;
}

export function createCardsView({ container, player, onTap }) {
  const views = []; // { root, cells[], leftEl }
  container.className = `cards n${player.cards.length}`;
  container.innerHTML = '';

  player.cards.forEach((st, ci) => {
    const root = el('div', 'card');
    const head = el('div', 'card-head');
    head.append(el('span', '', `Карточка ${ci + 1}`));
    const leftEl = el('span', 'left');
    head.append(leftEl);

    const grid = el('div', 'grid');
    LETTERS.forEach((L) => grid.append(el('div', 'h', L)));
    const cells = st.card.cells.map((n, i) => {
      const b = el('button', 'cell');
      b.type = 'button';
      if (i === FREE_INDEX) {
        b.classList.add('free');
        b.append(el('span', 'num', 'FREE'));
        b.append(makeBlob());
      } else {
        b.append(el('span', 'num', String(n)));
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); onTap(ci, i); });
      }
      grid.append(b);
      return b;
    });

    root.append(head, grid);
    container.append(root);
    views.push({ root, cells, leftEl });
  });

  function marked(cardIndex, cellIndex) {
    const cell = views[cardIndex].cells[cellIndex];
    if (!cell.querySelector('.blob')) cell.append(makeBlob());
  }

  function rejected(cardIndex, cellIndex, reason) {
    const cell = views[cardIndex].cells[cellIndex];
    const cls = reason === 'expired' ? 'late' : 'reject';
    cell.classList.remove('reject', 'late');
    void cell.offsetWidth;
    cell.classList.add(cls);
  }

  function updateRemaining(stage, cardIndex) {
    const list = cardIndex === undefined ? player.cards.map((_, i) => i) : [cardIndex];
    for (const i of list) {
      const left = remainingFor(player.cards[i], stage);
      const v = views[i].leftEl;
      v.textContent = left === 0 ? 'Бинго!' : `ещё ${left}`;
      v.classList.toggle('zero', left === 0);
    }
  }

  function setWin(cardIndex, on) {
    views[cardIndex].root.classList.toggle('win', on);
  }

  function clearWins() {
    views.forEach((v) => v.root.classList.remove('win'));
  }

  // Синхронизация (на случай перерисовки).
  function syncAll() {
    player.cards.forEach((st, ci) => st.card.cells.forEach((_, i) => {
      if (i !== FREE_INDEX && isMarked(st, i)) marked(ci, i);
    }));
  }

  return { marked, rejected, updateRemaining, setWin, clearWins, syncAll };
}
