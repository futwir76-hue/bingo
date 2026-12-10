// Экран игры одного раунда: шары, табло, карточки, кнопка «БИНГО!», призы с суммами.
// Слушает события раунда (roundBus) и сессии (выплаты, итоги). Действия — через session.
import { $, el } from './dom.js';
import { createBoardView } from './board.js';
import { createCardsView } from './cards-view.js';
import { avatarEl, ME_AVATAR, namesList } from './avatar.js';
import { showResults } from './results.js';
import { fmt } from './rooms-view.js';

export function createGameScreen({ session, round, roundBus, pool, banner, toast, store, onCoins, meId = 'me' }) {
  const rc = session.config;
  const me = round.player(meId);
  const who = (w) => (w.playerId === meId ? 'Вы' : w.name);
  const offs = [];
  const on = (bus, type, fn) => offs.push(bus.on(type, fn));
  let lockTimer = null;
  let resultsTimer = null;

  const board = createBoardView({
    boardEl: $('board'), curBallEl: $('curBall'), lastEl: $('lastBalls'), leftEl: $('ballsLeft'), config: rc,
  });
  const cards = createCardsView({
    container: $('cards'),
    player: me,
    onTap: (ci, i) => session.mark(ci, i),
  });
  $('hallChip').textContent = `в зале ${round.players.length}`;
  $('bankChip').textContent = `банк ${fmt(pool.net)}`;

  // Лесенка призов вверху: название и сумма
  const steps = rc.stages.map((s) => {
    const d = el('div', 'step', s.name);
    d.append(el('small', '', fmt(pool.prizes[s.id])));
    return d;
  });
  $('ladder').replaceChildren(...steps);
  const refreshLadder = () => steps.forEach((st, i) => {
    st.classList.toggle('current', i === round.stageIndex && round.status !== 'ended');
  });

  // Авто-заявка
  const auto = $('autoClaim');
  auto.checked = me.autoClaim;
  auto.onchange = () => { store.set('autoClaim', auto.checked); session.setAutoClaim(auto.checked); };

  // Кнопка «БИНГО!»
  const btn = $('bingoBtn');
  btn.onclick = () => session.claim();
  function refreshButton() {
    clearTimeout(lockTimer);
    const left = me.lockedUntil - Date.now();
    btn.classList.toggle('hot', round.status === 'window' && !round.hasClaimed(meId) && left <= 0);
    if (left > 0) {
      btn.disabled = true;
      btn.textContent = `Ошибка — ждите ${Math.ceil(left / 1000)} с`;
      lockTimer = setTimeout(refreshButton, Math.min(250, left));
      return;
    }
    const active = (round.status === 'playing' || round.status === 'window') && !round.hasClaimed(meId);
    btn.disabled = !active;
    btn.textContent = active ? 'БИНГО!' : '…';
  }

  on(roundBus, 'round-start', () => { refreshLadder(); refreshButton(); });
  on(roundBus, 'ball', (e) => board.onBall(e));

  on(roundBus, 'cell-marked', ({ playerId, cardIndex, cellIndex }) => {
    if (playerId !== meId) return;
    cards.marked(cardIndex, cellIndex);
    cards.updateRemaining(round.stage, cardIndex);
  });

  on(roundBus, 'mark-rejected', ({ playerId, cardIndex, cellIndex, reason }) => {
    if (playerId === meId) cards.rejected(cardIndex, cellIndex, reason);
  });

  on(roundBus, 'claim-false', ({ playerId }) => {
    if (playerId !== meId) return;
    banner.show('Не бинго!', `«${round.stage.name}» ещё не собрана. Кнопка заблокирована на ${rc.falseClaimLockMs / 1000} с.`, 'bad', 1800);
    refreshButton();
  });

  on(roundBus, 'stage-claimed', ({ playerId, name, avatar, cardIndex, stage, first, carried }) => {
    if (playerId === meId) {
      cards.setWin(cardIndex, true);
      toast.hide();
      const text = carried ? `И ещё: ${stage.name}` : first ? stage.name : `${stage.name} — успели, делите приз`;
      banner.show('БИНГО!', text, '', rc.claimWindowMs, [avatarEl(ME_AVATAR)]);
    } else if (first && !round.hasClaimed(meId)) {
      toast.show([avatarEl(avatar, 'sm'), `${name}: БИНГО! Тоже собрали? Жмите — 3 с`], rc.claimWindowMs, 'hot');
    }
    refreshButton();
  });

  // Выплата приза приходит от сессии (там считается банк).
  on(session.bus, 'payout', ({ stage, stageIndex, prize, each, winners, mine }) => {
    steps[stageIndex].classList.add('done');
    steps[stageIndex].classList.toggle('mine', mine);
    toast.hide();
    const names = namesList(winners.map(who));
    const avs = winners.slice(0, 5).map((w) => avatarEl(w.playerId === meId ? ME_AVATAR : w.avatar));
    if (mine) {
      onCoins(true);
      const shared = winners.length > 1 ? ` (делите на ${winners.length})` : '';
      banner.show(`+${fmt(each)}`, `Приз ваш! ${stage.name}${shared}`, '', rc.stagePauseMs, avs);
    } else {
      const shared = winners.length > 1 ? ` — по ${fmt(each)}` : ` — ${fmt(prize)}`;
      banner.show('Приз забрали', `${stage.name}: ${names}${shared}`, 'info', rc.stagePauseMs, avs);
    }
    refreshLadder();
    refreshButton();
  });

  on(roundBus, 'stage-change', ({ stage }) => {
    cards.clearWins();
    cards.updateRemaining(stage);
    refreshLadder();
    refreshButton();
    toast.show(`Разыгрывается: ${stage.name} — ${fmt(pool.prizes[stage.id])}`, 1600);
  });

  on(roundBus, 'drum-empty', ({ graceMs }) => {
    toast.show(`Шары кончились — домажьте карточки, ${Math.round(graceMs / 1000)} с`, 3000);
  });

  on(session.bus, 'results', (r) => {
    refreshLadder();
    refreshButton();
    resultsTimer = setTimeout(() => showResults({
      root: $('results'), listEl: $('resultsList'), subEl: $('resultsSub'),
      config: rc, myId: meId, ...r,
    }), 1200);
  });

  // Карточки под экран: если тесно — сначала сжимаем верх, потом клетки.
  const game = $('game');
  function fitScreen() {
    if (game.classList.contains('hidden')) return;
    const avail = () => {
      const top = $('cards').getBoundingClientRect().top + window.scrollY;
      const bottom = document.querySelector('.bottom').offsetHeight;
      return window.innerHeight - top - bottom - 4;
    };
    game.classList.remove('compact', 'tight');
    let f = cards.fit(avail());
    if (f.heightBound && f.cell < 46 && me.cards.length > 1) {
      game.classList.add('compact');
      f = cards.fit(avail());
    }
    if (f.heightBound && f.cell < 27) {
      game.classList.add('tight'); // совсем мало места: прячем табло 75 чисел
      f = cards.fit(avail());
    }
  }
  window.onresize = fitScreen;
  if (window.visualViewport) window.visualViewport.onresize = fitScreen;

  return {
    show() {
      fitScreen();
      cards.updateRemaining(round.stage);
      refreshLadder();
      refreshButton();
    },
    destroy() {
      offs.forEach((off) => off());
      clearTimeout(lockTimer);
      clearTimeout(resultsTimer);
      window.onresize = null;
      if (window.visualViewport) window.visualViewport.onresize = null;
    },
  };
}
