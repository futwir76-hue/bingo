// Экран итогов раунда: призы с суммами, победители, выигрыш и баланс.
import { el } from './dom.js';
import { avatarEl, ME_AVATAR, namesList } from './avatar.js';
import { fmt } from './rooms-view.js';

export function showResults({ root, listEl, subEl, payouts, config, myId, reason, myWon, paid, balance }) {
  listEl.innerHTML = '';
  config.stages.forEach((stage) => {
    const p = payouts.find((x) => x.stage.id === stage.id);
    const li = el('li');
    li.append(el('b', '', stage.name));
    const who = el('span', 'who');
    let amt = '—';
    if (p) {
      if (p.mine) li.classList.add('mine');
      p.winners.slice(0, 3).forEach((w) => who.append(avatarEl(w.playerId === myId ? ME_AVATAR : w.avatar, 'sm')));
      const names = p.winners.map((w) => (w.playerId === myId ? 'Вы' : w.name));
      who.append(el('span', '', namesList(names, 2) + (names.length > 1 ? ' (делят)' : '')));
      amt = p.winners.length > 1 ? `${fmt(p.each)} ×${p.winners.length}` : fmt(p.prize);
    } else {
      who.append(el('span', '', reason === 'drum-empty' ? 'никто — приз сгорел' : '—'));
    }
    li.append(who, el('span', 'amt', amt));
    listEl.append(li);
  });

  subEl.replaceChildren();
  if (myWon > 0) {
    subEl.append('Ваш выигрыш: ', el('b', '', `+${fmt(myWon)}`), ` · билеты −${fmt(paid)} · баланс ${fmt(balance)}`);
  } else {
    subEl.append(`Без приза в этот раз. Билеты −${fmt(paid)} · баланс `, el('b', '', fmt(balance)));
  }
  root.classList.remove('hidden');
}
