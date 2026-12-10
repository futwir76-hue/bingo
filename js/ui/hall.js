// Зал в лобби: аватарки, число игроков, кто зашёл/вышел, таймер до старта.
import { el } from './dom.js';
import { avatarEl } from './avatar.js';

const MAX_AVATARS = 14;

export function createHallView({ avatarsEl, countEl, feedEl, timerEl, barEl }) {
  function render(hall, joinedId) {
    const shown = hall.bots.slice(-MAX_AVATARS);
    const nodes = shown.map((b) => {
      const a = avatarEl(b.avatar);
      a.title = b.name;
      if (b.id === joinedId) a.classList.add('join');
      return a;
    });
    if (hall.size > shown.length) nodes.unshift(el('span', 'av more', `+${hall.size - shown.length}`));
    avatarsEl.replaceChildren(...nodes);
    countEl.textContent = `Игроков в зале: ${hall.size + 1}`;
  }

  function feed(event) {
    if (!event) return;
    feedEl.textContent = event.joined ? `${event.joined.name} входит в зал` : `${event.left.name} выходит`;
  }

  function timer(leftMs, totalMs) {
    const s = Math.max(0, Math.ceil(leftMs / 1000));
    timerEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    barEl.style.transform = `scaleX(${Math.max(0, leftMs / totalMs)})`;
  }

  return { render, feed, timer, clearFeed: () => { feedEl.textContent = ''; } };
}
