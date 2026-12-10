// Экран итогов раунда.
import { el } from './dom.js';

export function showResults({ root, listEl, results, config, myId, reason }) {
  listEl.innerHTML = '';
  config.stages.forEach((stage) => {
    const r = results.find((x) => x.stage.id === stage.id);
    const li = el('li');
    li.append(el('b', '', stage.name));
    let who = '—';
    if (r) {
      const names = r.winners.map((w) => (w.playerId === myId ? 'Вы' : w.name));
      who = names.join(', ') + (names.length > 1 ? ' (делят)' : '');
      if (r.winners.some((w) => w.playerId === myId)) li.classList.add('mine');
    }
    li.append(el('span', '', who));
    listEl.append(li);
  });
  if (reason === 'drum-empty') {
    const li = el('li');
    li.append(el('span', '', 'Шары кончились, блэкаут никто не заявил'));
    listEl.append(li);
  }
  root.classList.remove('hidden');
}
