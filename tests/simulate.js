// Баланс и окупаемость: игрок против ботов в комнате, с банком и призами.
// Запуск: node tests/simulate.js [раундов] [карточек] [реакция_мс] [комната] [пропуск_игрока]
//   комната — id из DEFAULT_ROOMS (по умолчанию classic)
//   пропуск_игрока — шанс проспать шар (0 — игрок без ошибок, 0.03 — как бот)
// Переменная MISS=0.05 меняет шанс пропуска у ботов.
// Переменная LINES=rows|cols|diags|all меняет, какие линии считаются (по умолчанию — как в комнате).
import { CONFIG } from '../js/config.js';
import { createRng } from '../js/core/rng.js';
import { createWallet } from '../js/core/wallet.js';
import { DEFAULT_ROOMS, normalizeRoom } from '../js/core/rooms.js';
import { createRoomSession } from '../js/core/room-session.js';
import { findWinningCard } from '../js/core/prizes.js';
import { BOT_NAMES, AVATAR_COLORS } from '../js/data/bot-names.js';

const N = Number(process.argv[2]) || 500;
const CARDS = Number(process.argv[3]) || 4;
const REACT = Number(process.argv[4]) || 1500;
const ROOM = DEFAULT_ROOMS.find((r) => r.id === (process.argv[5] || 'classic')) || DEFAULT_ROOMS[1];
const HUMAN_MISS = Number(process.argv[6] ?? 0);
if (process.env.MISS) CONFIG.bots.missChance = Number(process.env.MISS);
const LINE_SETS = { rows: {}, cols: { cols: true }, diags: { diags: true }, all: { cols: true, diags: true } };
if (process.env.LINES) ROOM.lines = { rows: true, ...LINE_SETS[process.env.LINES] };

function fakeTimer() {
  let t = 0, id = 0;
  const q = new Map();
  return {
    now: () => t,
    setTimeout(fn, ms) { q.set(++id, { at: t + ms, fn }); return id; },
    clearTimeout(i) { q.delete(i); },
    runUntil(cond) {
      while (!cond()) {
        let next = null, nid = null;
        for (const [i, e] of q) if (!next || e.at < next.at) { next = e; nid = i; }
        if (!next) return;
        q.delete(nid); t = next.at; next.fn();
      }
    },
  };
}

const wins = Object.fromEntries(CONFIG.stages.map((s) => [s.id, 0]));
let spent = 0, won = 0, bankSum = 0, sharedSum = 0, stagesSum = 0, roundsWithPrize = 0;

for (let k = 0; k < N; k++) {
  const timer = fakeTimer();
  const rng = createRng(5000 + k);
  let saved = { balance: 1e9, lastDaily: 'x', stats: {} };
  const wallet = createWallet({ load: () => saved, save: (s) => { saved = s; }, config: CONFIG });
  const s = createRoomSession({
    room: normalizeRoom(ROOM, CONFIG), config: CONFIG, rng, wallet, timer,
    names: BOT_NAMES, colors: AVATAR_COLORS,
  });
  s.setMyCards(CARDS);
  s.bus.on('round', ({ round, roundBus, pool, paid }) => {
    spent += paid; bankSum += pool.net;
    const me = round.player('me');
    const tryClaim = () => {
      if (findWinningCard(me.cards, round.stage) >= 0) round.at(REACT, () => round.claim('me'));
    };
    roundBus.on('ball', ({ number }) => {
      if (rng.next() < HUMAN_MISS) return;
      round.at(REACT, () => {
        me.cards.forEach((st, ci) => { const i = st.index.get(number); if (i !== undefined) round.mark('me', ci, i); });
        tryClaim();
      });
    });
    roundBus.on('stage-change', tryClaim);
  });
  s.bus.on('payout', (p) => {
    stagesSum++;
    if (p.winners.length > 1) sharedSum++;
    if (p.mine) { wins[p.stage.id]++; won += p.each; }
  });
  s.bus.on('results', (r) => { if (r.myWon > 0) roundsWithPrize++; });
  s.open();
  s.startNow();
  timer.runUntil(() => s.state === 'results');
  s.stop();
}

const pct = (x, of = N) => `${((x / of) * 100).toFixed(1)}%`;
console.log(`Комната «${ROOM.name}»: ${ROOM.players} мест, билет ${ROOM.ticketPrice}. Раундов ${N}, карточек ${CARDS}, реакция ${REACT} мс, пропуск игрока ${HUMAN_MISS}, ботов ${CONFIG.bots.missChance}`);
console.log(`Банк после комиссии в среднем: ${Math.round(bankSum / N)}; делёжка: ${pct(sharedSum, stagesSum)} призов`);
for (const s of CONFIG.stages) console.log(`  ${s.name}: игрок взял в ${pct(wins[s.id])} раундов`);
console.log(`Раундов с призом: ${pct(roundsWithPrize)}`);
console.log(`Окупаемость: потрачено ${spent}, выиграно ${won} → возврат ${pct(won, spent)} ставки`);
