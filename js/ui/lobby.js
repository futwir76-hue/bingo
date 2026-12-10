// Лобби: выбор числа карточек и список призов.
import { el } from './dom.js';

const WORDS = ['', 'карточка', 'карточки', 'карточки', 'карточки'];

export function createLobby({ pickerEl, speedEl, ladderEl, config, initial, initialSpeed, onChange, onSpeed }) {
  let speed = config.speeds.some((s) => s.id === initialSpeed) ? initialSpeed : config.defaultSpeed;
  const speedButtons = config.speeds.map((s) => {
    const b = el('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.textContent = s.name;
    b.append(el('small', '', `каждые ${String(s.ballIntervalMs / 1000).replace('.', ',')} с`));
    b.addEventListener('click', () => { speed = s.id; refreshSpeed(); onSpeed?.(s.id); });
    return [s.id, b];
  });
  speedEl.replaceChildren(...speedButtons.map(([, b]) => b));
  function refreshSpeed() {
    speedButtons.forEach(([id, b]) => b.setAttribute('aria-checked', String(id === speed)));
  }
  refreshSpeed();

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
  return {
    get value() { return value; },
    get speed() { return config.speeds.find((s) => s.id === speed); },
  };
}
