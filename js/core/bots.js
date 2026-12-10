// Боты: зал игроков и их поведение в раунде. Без обращения к экрану.
import { findWinningCard } from './prizes.js';

// --- Зал: кто сидит, кто приходит и уходит ---
export function createHall({ rng, config, names, colors }) {
  const { minBots, maxBots } = config.hall;
  let nextId = 1;
  let bots = [];

  function makeBot() {
    const used = new Set(bots.map((b) => b.name));
    const free = names.filter((n) => !used.has(n));
    const name = free.length ? free[rng.int(0, free.length - 1)] : `Игрок ${nextId}`;
    return {
      id: `bot${nextId++}`,
      name,
      avatar: { letter: name.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?', color: colors[rng.int(0, colors.length - 1)] },
    };
  }

  function fill(count) {
    while (bots.length < count) bots.push(makeBot());
  }

  fill(rng.int(minBots, maxBots));

  return {
    get bots() { return bots; },
    get size() { return bots.length; },
    // В лобби: кто-то зашёл или вышел (в пределах min–max).
    churn() {
      const r = rng.next();
      if (r < 0.45 && bots.length < maxBots) { const b = makeBot(); bots.push(b); return { joined: b }; }
      if (r < 0.8 && bots.length > minBots) { const b = bots.splice(rng.int(0, bots.length - 1), 1)[0]; return { left: b }; }
      return null;
    },
    // Между раундами часть зала меняется.
    reshuffle() {
      const leave = Math.round(bots.length * config.hall.replaceShare);
      for (let k = 0; k < leave && bots.length > 0; k++) bots.splice(rng.int(0, bots.length - 1), 1);
      fill(rng.int(minBots, maxBots));
      if (bots.length > maxBots) bots.length = maxBots;
    },
  };
}

// Игроки-боты для раунда: у каждого 1–4 карточки.
export function botPlayers(hall, rng, config) {
  return hall.bots.map((b) => ({
    id: b.id, name: b.name, avatar: b.avatar, bot: true, autoClaim: false,
    cardCount: rng.int(config.bots.minCards, config.bots.maxCards),
  }));
}

// --- Поведение в раунде ---
// Бот замазывает выпавшее число с задержкой, иногда просыпает шар,
// «БИНГО!» заявляет сам с задержкой. Всё через общий таймер раунда.
export function attachBots({ round, bus, rng, config }) {
  const cfg = config.bots;
  const bots = round.players.filter((p) => p.bot);
  const claiming = new Set();
  const delay = ([a, b]) => rng.int(a, b);

  function checkClaim(b) {
    if (claiming.has(b.id) || round.hasClaimed(b.id)) return;
    if (round.status !== 'playing' && round.status !== 'window') return;
    if (findWinningCard(b.cards, round.stage) < 0) return;
    claiming.add(b.id);
    const stageIndex = round.stageIndex;
    round.at(delay(cfg.claimDelayMs), () => {
      claiming.delete(b.id);
      if (round.stageIndex !== stageIndex) { checkClaim(b); return; }
      round.claim(b.id); // если уже пауза — проверим снова на смене ступени
    });
  }

  const offBall = bus.on('ball', ({ number }) => {
    for (const b of bots) {
      const hits = [];
      b.cards.forEach((st, ci) => {
        const i = st.index.get(number);
        if (i !== undefined) hits.push([ci, i]);
      });
      if (!hits.length) continue;
      if (rng.next() < cfg.missChance) continue; // проспал
      round.at(delay(cfg.markDelayMs), () => {
        for (const [ci, i] of hits) round.mark(b.id, ci, i);
        checkClaim(b);
      });
    }
  });

  const offStage = bus.on('stage-change', () => bots.forEach(checkClaim));

  return { detach() { offBall(); offStage(); } };
}
