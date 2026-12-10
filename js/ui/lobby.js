// Лобби комнаты: название, условия, выбор карточек (с ценой), примерные призы.
import { el } from './dom.js';
import { estimateBank } from '../core/rooms.js';
import { fmt, roomMeta, estimatePrizes } from './rooms-view.js';

export function createLobbyView({ els, config, onPick }) {
  let buttons = [];

  function render({ room, myCards, balance }) {
    els.title.textContent = room.name;
    els.info.textContent = roomMeta(room, config);
    buttons = [];
    els.picker.replaceChildren();
    for (let n = 1; n <= config.maxCards; n++) {
      const b = el('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.textContent = String(n);
      b.append(el('small', '', fmt(n * room.ticketPrice)));
      b.disabled = n > room.maxCards;
      b.addEventListener('click', () => onPick(n));
      els.picker.append(b);
      buttons.push([n, b]);
    }
    update({ room, myCards, balance });
  }

  function update({ room, myCards, balance }) {
    buttons.forEach(([n, b]) => b.setAttribute('aria-checked', String(n === myCards)));
    const can = Math.floor(balance / room.ticketPrice);
    els.hint.classList.toggle('bad', can < myCards);
    if (can === 0) {
      els.hint.textContent = 'Не хватает монет даже на одну карточку. Выберите комнату дешевле или загляните завтра за бонусом.';
    } else if (can < myCards) {
      els.hint.textContent = `Монет хватит на ${can} карт. — столько и возьмём.`;
    } else {
      els.hint.textContent = `Билеты: ${fmt(myCards * room.ticketPrice)} монет спишутся при старте.`;
    }
    const net = estimateBank(room, config, myCards);
    els.bank.textContent = `банк ~${fmt(net)}`;
    const pr = estimatePrizes(net, config);
    els.ladder.replaceChildren(...config.stages.map((s, i) => {
      const li = el('li', '', s.blackout ? `${s.name} — суперприз` : s.name);
      li.append(el('span', '', `~${fmt(pr[i])}`));
      return li;
    }));
  }

  return { render, update };
}
