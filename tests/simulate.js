// Баланс: сколько ступеней в среднем берёт живой игрок против ботов.
// Запуск: node tests/simulate.js [раундов] [карточек] [реакция_мс]
// Игрок моделируется так: замазывает число через «реакцию», жмёт «БИНГО!» ещё через реакцию.
import { CONFIG } from '../js/config.js';
import { createRng } from '../js/core/rng.js';
import { createBus } from '../js/core/events.js';
import { createRound } from '../js/core/round.js';
import { createHall, botPlayers, attachBots } from '../js/core/bots.js';
import { findWinningCard } from '../js/core/prizes.js';
import { BOT_NAMES, AVATAR_COLORS } from '../js/data/bot-names.js';

const N = Number(process.argv[2]) || 1000;
const CARDS = Number(process.argv[3]) || 4;
const REACT = Number(process.argv[4]) || 1500;
if (process.env.MISS) CONFIG.bots.missChance = Number(process.env.MISS);

function fakeTimer() {
  let t = 0, id = 0;
  const q = new Map();
  return {
    now: () => t,
    setTimeout(fn, ms) { q.set(++id, { at: t + ms, fn }); return id; },
    clearTimeout(i) { q.delete(i); },
    runAll() {
      for (;;) {
        let next = null, nid = null;
        for (const [i, e] of q) if (!next || e.at < next.at) { next = e; nid = i; }
        if (!next) return;
        q.delete(nid); t = next.at; next.fn();
      }
    },
  };
}

const wins = Object.fromEntries(CONFIG.stages.map((s) => [s.id, 0]));
let hallSum = 0, sharedSum = 0, stagesSum = 0, balls = 0;

for (let k = 0; k < N; k++) {
  const timer = fakeTimer();
  const bus = createBus();
  const rng = createRng(1000 + k);
  const hall = createHall({ rng, config: CONFIG, names: BOT_NAMES, colors: AVATAR_COLORS });
  hallSum += hall.size;
  const round = createRound({
    config: CONFIG, rng, bus, timer,
    players: [{ id: 'me', name: 'Вы', human: true, cardCount: CARDS }, ...botPlayers(hall, rng, CONFIG)],
  });
  attachBots({ round, bus, rng, config: CONFIG });
  const me = round.player('me');
  const tryClaim = () => {
    if (findWinningCard(me.cards, round.stage) >= 0) round.at(REACT, () => round.claim('me'));
  };
  bus.on('ball', ({ number }) => {
    round.at(REACT, () => {
      me.cards.forEach((st, ci) => { const i = st.index.get(number); if (i !== undefined) round.mark('me', ci, i); });
      tryClaim();
    });
  });
  bus.on('stage-change', tryClaim);
  bus.on('stage-won', ({ stage, winners }) => {
    stagesSum++;
    if (winners.length > 1) sharedSum++;
    if (winners.some((w) => w.playerId === 'me')) wins[stage.id]++;
  });
  round.start();
  timer.runAll();
  balls += round.drum.history.length;
}

const pct = (x) => `${((x / N) * 100).toFixed(1)}%`;
console.log(`Раундов: ${N}, карточек у игрока: ${CARDS}, реакция ${REACT} мс`);
console.log(`Ботов в зале в среднем: ${(hallSum / N).toFixed(1)}, шаров за раунд: ${(balls / N).toFixed(1)}`);
console.log(`Призы с делёжкой: ${((sharedSum / stagesSum) * 100).toFixed(1)}%`);
for (const s of CONFIG.stages) console.log(`  ${s.name}: игрок взял в ${pct(wins[s.id])} раундов`);
