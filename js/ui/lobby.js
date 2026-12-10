// Лобби: выбор числа карточек и список призов.
import { el } from './dom.js';

const WORDS = ['', 'карточка', 'карточки', 'карточки', 'карточки'];

export function createLobby({ pickerEl, ladderEl, config, initial, onChange }) {
  let value = initial;
  const buttons = [];
  pickerEl.innerHTML = '';
  for (let n = config.minCards; n <= config.maxCards; n++) {
    const b = el('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.textContent = String(n);
    b.append(el('small', '', WORDS[n] || 'карточек'));
    b.addEventListener('click', () => { value = n; refresh(); onChange?.(n); });
    pickerEl.append(b);
    buttons.push([n, b]);
  }
  ladderEl.innerHTML = '';
  config.stages.forEach((s) => ladderEl.append(el('li', '', s.blackout ? `${s.name} — суперприз` : s.name)));

  function refresh() {
    buttons.forEach(([n, b]) => b.setAttribute('aria-checked', String(n === value)));
  }
  refresh();
  return { get value() { return value; } };
}
