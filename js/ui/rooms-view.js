// Список комнат и форма «Создать комнату».
import { el } from './dom.js';
import { estimateBank, speedOf, normalizeRoom, linesInfo } from '../core/rooms.js';

export const fmt = (n) => Math.round(n).toLocaleString('ru-RU');

export function roomMeta(r, config) {
  return `${r.players} мест · карточка ${fmt(r.ticketPrice)} · ${speedOf(r, config).name.toLowerCase()} · до ${r.maxCards} карт. · линии: ${linesInfo(r).text}`;
}

// Примерные призы по банку (до старта).
export function estimatePrizes(net, config) {
  let used = 0;
  return config.stages.map((s, i) => {
    const v = i === config.stages.length - 1 ? net - used : Math.floor(net * s.share);
    used += v;
    return v;
  });
}

export function renderRooms({ listEl, rooms, config, balance, onEnter, onDelete }) {
  listEl.replaceChildren(...rooms.map((r) => {
    const wrap = el('div', 'room-wrap');
    const b = el('button', 'room');
    b.type = 'button';
    const name = el('span', 'r-name', r.name);
    if (r.own) name.append(el('span', 'own', 'своя'));
    const bank = el('span', 'r-bank');
    bank.append(el('b', '', `~${fmt(estimateBank(r, config))}`), el('small', '', 'банк'));
    b.append(name, bank, el('span', 'r-meta', roomMeta(r, config)));
    if (balance < r.ticketPrice) b.classList.add('poor');
    b.addEventListener('click', () => onEnter(r));
    wrap.append(b);
    if (r.own) {
      // Удаление в два нажатия (системные окна подтверждения во встроенном окне не работают).
      const d = el('button', 'room-del', 'Удалить комнату');
      d.type = 'button';
      let armed = null;
      d.addEventListener('click', () => {
        if (armed) { clearTimeout(armed); onDelete(r); return; }
        d.textContent = 'Нажмите ещё раз, чтобы удалить';
        armed = setTimeout(() => { armed = null; d.textContent = 'Удалить комнату'; }, 3000);
      });
      wrap.append(d);
    }
    return wrap;
  }));
}

export function createRoomForm({ root, form, els, config, onCreate, onClose }) {
  const lim = config.rooms;
  const state = { players: 20, ticketPrice: 25, speed: config.defaultSpeed, lobbySec: 20, maxCards: 4, lines: { rows: true, cols: false, diags: false } };

  // Галочки линий: ряды всегда, столбцы и диагонали — по выбору.
  function toggles(container, items) {
    const buttons = items.map(([key, label]) => {
      const b = el('button', '', label);
      b.type = 'button';
      b.setAttribute('role', 'checkbox');
      if (key === 'rows') b.disabled = true;
      else b.addEventListener('click', () => { state.lines = { ...state.lines, [key]: !state.lines[key] }; refresh(); });
      return [key, b];
    });
    container.replaceChildren(...buttons.map(([, b]) => b));
    return () => buttons.forEach(([k, b]) => b.setAttribute('aria-checked', String(!!state.lines[k])));
  }

  function chips(container, items, key) {
    const buttons = items.map(([value, label]) => {
      const b = el('button', '', label);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => { state[key] = value; refresh(); });
      return [value, b];
    });
    container.replaceChildren(...buttons.map(([, b]) => b));
    return () => buttons.forEach(([v, b]) => b.setAttribute('aria-checked', String(v === state[key])));
  }

  const refreshers = [
    chips(els.price, lim.prices.map((p) => [p, fmt(p)]), 'ticketPrice'),
    chips(els.speed, config.speeds.map((s) => [s.id, s.name]), 'speed'),
    chips(els.lobby, lim.lobbySec.map((s) => [s, `${s} с`]), 'lobbySec'),
    chips(els.maxCards, [1, 2, 3, 4].map((n) => [n, String(n)]), 'maxCards'),
    toggles(els.lines, [['rows', '— Ряды'], ['cols', '| Столбцы'], ['diags', '╳ Диагонали']]),
  ];

  els.players.min = lim.players[0];
  els.players.max = lim.players[1];
  els.players.addEventListener('input', () => { state.players = Number(els.players.value); refresh(); });

  function refresh() {
    refreshers.forEach((f) => f());
    els.players.value = state.players;
    els.playersOut.textContent = String(state.players);
    const room = normalizeRoom({ ...state, name: 'x' }, config, () => 'x');
    const net = estimateBank(room, config);
    const pr = estimatePrizes(net, config);
    els.estimate.textContent = `Линий на карточке: ${linesInfo(room).count} · банк примерно ${fmt(net)} · 1 линия ~${fmt(pr[0])} · блэкаут ~${fmt(pr[pr.length - 1])}`;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    onCreate(normalizeRoom({ ...state, name: els.name.value, own: true }, config));
  });
  els.close.addEventListener('click', () => onClose());
  root.addEventListener('click', (e) => { if (e.target === root) onClose(); });

  return {
    open() {
      els.name.value = '';
      state.lines = { rows: true, cols: false, diags: false };
      refresh();
      root.classList.remove('hidden');
      root.scrollTop = 0;
      window.scrollTo(0, 0);
    },
    close() { root.classList.add('hidden'); },
  };
}
