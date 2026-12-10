// Экран итогов раунда.
import { el } from './dom.js';
import { avatarEl, ME_AVATAR, namesList } from './avatar.js';

export function showResults({ root, listEl, subEl, results, config, myId, reason }) {
  listEl.innerHTML = '';
  let myWins = 0;
  config.stages.forEach((stage) => {
    const r = results.find((x) => x.stage.id === stage.id);
    const li = el('li');
    li.append(el('b', '', stage.name));
    const who = el('span', 'who');
    if (r) {
      const mine = r.winners.some((w) => w.playerId === myId);
      if (mine) { li.classList.add('mine'); myWins++; }
      r.winners.slice(0, 3).forEach((w) => who.append(avatarEl(w.playerId === myId ? ME_AVATAR : w.avatar, 'sm')));
      const names = r.winners.map((w) => (w.playerId === myId ? 'Вы' : w.name));
      who.append(el('span', '', namesList(names, 2) + (names.length > 1 ? ' (делят)' : '')));
    } else {
      who.append(el('span', '', '—'));
    }
    li.append(who);
    listEl.append(li);
  });
  if (reason === 'drum-empty') {
    const li = el('li');
    li.append(el('span', '', 'Шары кончились, блэкаут никто не заявил'));
    listEl.append(li);
  }
  subEl.textContent = myWins ? `Ваших призов: ${myWins}` : 'В этот раз без приза — повезёт в следующем!';
  root.classList.remove('hidden');
}
