// Текущий шар, последние шары и табло 75 чисел. Обновляется точечно.
import { LETTERS, letterFor } from '../core/cards.js';
import { el } from './dom.js';

// 1 шар, 2 шара, 5 шаров
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function createBoardView({ boardEl, curBallEl, lastEl, leftEl, config }) {
  const cells = new Map();
  let latest = null;

  boardEl.innerHTML = '';
  LETTERS.forEach((L, r) => {
    boardEl.append(el('div', `lt ${L}`, L));
    for (let k = 1; k <= 15; k++) {
      const n = r * 15 + k;
      const c = el('div', 'n', String(n));
      cells.set(n, c);
      boardEl.append(c);
    }
  });

  curBallEl.className = 'ball big empty';
  curBallEl.innerHTML = '<span>—</span>';
  lastEl.innerHTML = '';
  leftEl.innerHTML = '75<br>шаров';

  function smallBall(n) {
    const b = el('div', `ball ${letterFor(n)}`);
    b.append(el('span', '', String(n)));
    return b;
  }

  function onBall({ number, history }) {
    if (latest) cells.get(latest).classList.remove('latest');
    cells.get(number).classList.add('on', 'latest');
    latest = number;

    const L = letterFor(number);
    curBallEl.className = `ball big ${L}`;
    void curBallEl.offsetWidth; // перезапуск анимации
    curBallEl.classList.add('pop');
    curBallEl.innerHTML = `<span><small>${L}</small>${number}</span>`;

    lastEl.replaceChildren(
      ...history.slice(-1 - config.lastBallsShown, -1).reverse().map(smallBall),
    );
    leftEl.innerHTML = `${75 - history.length}<br>${plural(75 - history.length, 'шар', 'шара', 'шаров')}`;
  }

  return { onBall };
}
