// Сессия комнаты: лобби → раунд → выплаты → итоги → снова лобби.
// Это «сервер» комнаты. Сейчас работает в браузере, позже переедет на сервер:
// экран только вызывает действия (setMyCards, startNow, mark, claim…) и слушает события.
//
// События сессии (bus):
//   lobby       { room, endsAt, hall, myCards, bankEstimate }
//   hall        { hall, event }              — кто-то вошёл/вышел
//   my-cards    { myCards }
//   need-coins  { price, balance }           — не хватает на билет, лобби перезапущено
//   round       { round, roundBus, pool, myCards, paid }  — подписаться на roundBus ДО старта
//   payout      { stage, stageIndex, prize, each, winners, mine }
//   results     { results, reason, payouts, pool, myWon, paid, balance }

import { createBus } from './events.js';
import { createRound } from './round.js';
import { createHall, botPlayers, attachBots } from './bots.js';
import { computePool, splitPrize, affordableCards } from './economy.js';
import { hallLimits, speedOf, estimateBank } from './rooms.js';

const realTimer = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
};

export function createRoomSession({
  room, config, rng, wallet, names, colors,
  me = { id: 'me', name: 'Вы', avatar: null },
  autoClaim = false,
  timer = realTimer,
  speedUp = 1,
}) {
  const bus = createBus();
  const rc = {
    ...config,
    ballIntervalMs: speedOf(room, config).ballIntervalMs / speedUp,
    lobbyMs: room.lobbySec * 1000,
    lines: room.lines,
  };
  const hall = createHall({ rng, config, names, colors, limits: hallLimits(room) });

  let state = 'idle';
  let myCards = Math.min(config.defaultCards, room.maxCards);
  let lobbyEndsAt = 0;
  let lobbyTimer = null;
  let churnTimer = null;
  let round = null;
  let myAuto = autoClaim;

  function clearLobbyTimers() {
    if (lobbyTimer !== null) timer.clearTimeout(lobbyTimer);
    if (churnTimer !== null) timer.clearTimeout(churnTimer);
    lobbyTimer = churnTimer = null;
  }

  function churn() {
    const ev = hall.churn();
    if (ev) bus.emit('hall', { hall, event: ev });
    churnTimer = timer.setTimeout(churn, config.hall.lobbyChurnMs);
  }

  function openLobby(delayMs = rc.lobbyMs) {
    clearLobbyTimers();
    state = 'lobby';
    lobbyEndsAt = timer.now() + delayMs;
    lobbyTimer = timer.setTimeout(begin, delayMs);
    churnTimer = timer.setTimeout(churn, config.hall.lobbyChurnMs);
    bus.emit('lobby', { room, endsAt: lobbyEndsAt, hall, myCards, bankEstimate: estimateBank(room, config, myCards) });
  }

  // Пауза таймера лобби (например, пока открыто окно «Как играть»).
  function pauseLobby() {
    if (state !== 'lobby') return 0;
    const left = Math.max(0, lobbyEndsAt - timer.now());
    clearLobbyTimers();
    state = 'lobby-paused';
    return left;
  }

  function resumeLobby(minMs = 5000) {
    if (state !== 'lobby-paused') return;
    openLobby(Math.max(minMs, Math.min(rc.lobbyMs, lobbyEndsAt - timer.now())));
  }

  function setMyCards(n) {
    myCards = Math.max(1, Math.min(room.maxCards, Math.round(n)));
    bus.emit('my-cards', { myCards });
  }

  function begin() {
    clearLobbyTimers();
    const price = room.ticketPrice;
    const n = Math.min(myCards, affordableCards(wallet.balance, price, room.maxCards));
    if (n === 0) {
      bus.emit('need-coins', { price, balance: wallet.balance });
      openLobby();
      return false;
    }
    const paid = n * price;
    wallet.charge(paid);
    wallet.countRound();

    const roundBus = createBus();
    round = createRound({
      config: rc,
      rng,
      bus: roundBus,
      timer,
      players: [
        { id: me.id, name: me.name, avatar: me.avatar, human: true, cardCount: n, autoClaim: myAuto },
        ...botPlayers(hall, rng, rc, room.maxCards),
      ],
    });
    attachBots({ round, bus: roundBus, rng, config: rc });

    const cards = round.players.reduce((s, p) => s + p.cards.length, 0);
    const pool = computePool({ cards, ticketPrice: price, commission: config.economy.commission, stages: config.stages });
    const payouts = [];
    let myWon = 0;

    roundBus.on('stage-won', ({ stage, stageIndex, winners }) => {
      const prize = pool.prizes[stage.id];
      const { each } = splitPrize(prize, winners.length);
      const mine = winners.some((w) => w.playerId === me.id);
      if (mine) { wallet.credit(each); myWon += each; }
      const p = { stage, stageIndex, prize, each, winners, mine };
      payouts.push(p);
      bus.emit('payout', p);
    });

    roundBus.on('round-end', ({ results, reason }) => {
      state = 'results';
      bus.emit('results', { results, reason, payouts, pool, myWon, paid, balance: wallet.balance });
    });

    state = 'playing';
    bus.emit('round', { round, roundBus, pool, myCards: n, paid });
    round.start();
    return true;
  }

  function startNow() {
    if (state === 'lobby' || state === 'lobby-paused') return begin();
    return false;
  }

  function backToLobby() {
    round?.stop();
    round = null;
    hall.reshuffle();
    openLobby();
  }

  function stop() {
    clearLobbyTimers();
    round?.stop();
    round = null;
    state = 'closed';
  }

  return {
    bus, room, hall,
    config: rc,
    open: () => openLobby(),
    pauseLobby, resumeLobby, setMyCards, startNow, backToLobby, stop,
    // действия игрока в раунде
    mark: (ci, i) => round?.mark(me.id, ci, i) ?? false,
    claim: () => round?.claim(me.id, false) ?? { ok: false, reason: 'no-round' },
    setAutoClaim(on) { myAuto = !!on; round?.setAutoClaim(me.id, myAuto); },
    get state() { return state; },
    get round() { return round; },
    get myCards() { return myCards; },
    get lobbyEndsAt() { return lobbyEndsAt; },
  };
}
