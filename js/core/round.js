// Ход раунда: игра по ступеням призов → итог. Рассылает события, экрана не знает.
//
// События:
//   round-start   { players, stage, stageIndex }
//   ball          { number, history }
//   cell-marked   { playerId, cardIndex, cellIndex, number }
//   mark-rejected { playerId, cardIndex, cellIndex, reason: 'not-drawn' | 'expired' }
//   claim-false   { playerId, lockedUntil }
//   stage-claimed { stage, stageIndex, playerId, cardIndex, first, windowEndsAt, carried }
//   stage-won     { stage, stageIndex, winners }
//   stage-change  { stage, stageIndex }
//   auto-claim    { playerId, on }
//   round-end     { reason, results }
//
// Состояния: playing → window (окно «БИНГО!») → pause → playing … → ended.

import { generateCards } from './cards.js';
import { createDrum } from './drum.js';
import { createCardState, markCell, findWinningCard, activeLines } from './prizes.js';

const realTimer = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
};

export function createRound({ config, rng, bus, players, timer = realTimer }) {
  const drum = createDrum(rng);
  const stages = config.stages;
  const active = activeLines(config.lines); // какие линии считаются в этой комнате

  const ps = players.map((p) => ({
    id: p.id,
    name: p.name,
    human: !!p.human,
    bot: !!p.bot,
    avatar: p.avatar || null,
    autoClaim: p.autoClaim ?? config.autoClaimDefault,
    lockedUntil: 0,
    cards: generateCards(rng, p.cardCount).map((c) => createCardState(c, active)),
  }));
  const byId = new Map(ps.map((p) => [p.id, p]));

  let status = 'idle';
  let stageIndex = 0;
  let winners = [];          // заявки текущей ступени в окне
  let carry = [];            // кто заявил прошлую ступень: их «БИНГО!» идёт и на следующие
  const results = [];        // { stage, winners }

  // --- Один общий таймер: очередь задач по времени ---
  // Задача с меткой tag заменяет прежнюю с той же меткой (ход игры — 'flow').
  const tasks = [];          // { at, fn, tag }, по возрастанию at
  let armed = null;
  let armedAt = Infinity;

  function at(delayMs, fn, tag) {
    if (status === 'ended') return;
    if (tag) cancel(tag);
    const t = { at: timer.now() + Math.max(0, delayMs), fn, tag };
    let i = tasks.length;
    while (i > 0 && tasks[i - 1].at > t.at) i--;
    tasks.splice(i, 0, t);
    arm();
  }

  function cancel(tag) {
    for (let i = tasks.length - 1; i >= 0; i--) if (tasks[i].tag === tag) tasks.splice(i, 1);
  }

  function arm() {
    const first = tasks[0];
    if (!first) { disarm(); return; }
    if (armed !== null && armedAt <= first.at) return;
    disarm();
    armedAt = first.at;
    armed = timer.setTimeout(run, Math.max(0, first.at - timer.now()));
  }

  function disarm() {
    if (armed !== null) timer.clearTimeout(armed);
    armed = null;
    armedAt = Infinity;
  }

  function run() {
    armed = null;
    armedAt = Infinity;
    const now = timer.now();
    while (tasks.length && tasks[0].at <= now && status !== 'ended') tasks.shift().fn();
    if (status !== 'ended') arm();
  }

  const schedule = (fn, ms) => at(ms, fn, 'flow');

  function stopTimer() {
    tasks.length = 0;
    disarm();
  }

  const stage = () => stages[stageIndex];

  function start() {
    status = 'playing';
    bus.emit('round-start', { players: ps, stage: stage(), stageIndex });
    schedule(drawNext, config.firstBallDelayMs);
    checkAutoClaims();
  }

  function drawNext() {
    if (status !== 'playing') return;
    const n = drum.draw();
    // Сначала планируем следующий шаг, потом рассылаем событие: если по событию
    // сразу кто-то заявит «БИНГО!», его окно заменит наш шаг, а не наоборот.
    if (n === null) {
      // Шары кончились: даём время домазать и заявить, потом конец.
      schedule(() => end('drum-empty'), config.drumEmptyGraceMs);
      bus.emit('drum-empty', { graceMs: config.drumEmptyGraceMs });
      return;
    }
    schedule(drawNext, config.ballIntervalMs);
    bus.emit('ball', { number: n, history: drum.history });
  }

  function mark(playerId, cardIndex, cellIndex) {
    const p = byId.get(playerId);
    if (!p || status === 'idle' || status === 'ended') return false;
    const st = p.cards[cardIndex];
    if (!st) return false;
    const number = st.card.cells[cellIndex];
    if (!number) return false; // FREE
    if (!drum.has(number)) {
      bus.emit('mark-rejected', { playerId, cardIndex, cellIndex, reason: 'not-drawn' });
      return false;
    }
    if (config.markWindowBalls && drum.ballsSince(number) >= config.markWindowBalls) {
      bus.emit('mark-rejected', { playerId, cardIndex, cellIndex, reason: 'expired' });
      return false;
    }
    if (!markCell(st, cellIndex)) return false;
    bus.emit('cell-marked', { playerId, cardIndex, cellIndex, number });
    if (p.autoClaim) tryAutoClaim(p);
    return true;
  }

  function tryAutoClaim(p) {
    if (status !== 'playing' && status !== 'window') return;
    if (winners.some((w) => w.playerId === p.id)) return;
    if (findWinningCard(p.cards, stage()) >= 0) claim(p.id);
  }

  function checkAutoClaims() {
    for (const p of ps) if (p.autoClaim) tryAutoClaim(p);
  }

  function claim(playerId, carried = false) {
    const p = byId.get(playerId);
    if (!p) return { ok: false, reason: 'no-player' };
    if (status !== 'playing' && status !== 'window') return { ok: false, reason: 'not-active' };
    const now = timer.now();
    if (now < p.lockedUntil) return { ok: false, reason: 'locked', lockedUntil: p.lockedUntil };
    if (winners.some((w) => w.playerId === playerId)) return { ok: false, reason: 'already' };

    const cardIndex = findWinningCard(p.cards, stage());
    if (cardIndex < 0) {
      p.lockedUntil = now + config.falseClaimLockMs;
      bus.emit('claim-false', { playerId, lockedUntil: p.lockedUntil });
      return { ok: false, reason: 'false', lockedUntil: p.lockedUntil };
    }

    const first = status === 'playing';
    winners.push({ playerId, name: p.name, avatar: p.avatar, bot: p.bot, cardIndex });
    if (first) {
      status = 'window';
      schedule(closeWindow, config.claimWindowMs);
    }
    bus.emit('stage-claimed', {
      stage: stage(), stageIndex, playerId, name: p.name, avatar: p.avatar, cardIndex, first,
      windowEndsAt: now + config.claimWindowMs, carried,
    });
    return { ok: true, cardIndex, first };
  }

  function closeWindow() {
    const won = { stage: stage(), stageIndex, winners: winners.slice() };
    results.push(won);
    bus.emit('stage-won', won);
    carry = winners.map((w) => w.playerId);
    winners = [];
    if (stage().blackout || stageIndex >= stages.length - 1) { end('blackout'); return; }
    status = 'pause';
    schedule(() => {
      stageIndex++;
      status = 'playing';
      bus.emit('stage-change', { stage: stage(), stageIndex });
      schedule(drawNext, config.ballIntervalMs);
      claimCarried();
      checkAutoClaims();
    }, config.stagePauseMs);
  }

  // Одно «БИНГО!» — все доступные ступени подряд: кто взял прошлую ступень
  // и уже собрал эту, заявляет её сразу, без нового нажатия.
  function claimCarried() {
    const ids = carry;
    carry = [];
    for (const id of ids) {
      const p = byId.get(id);
      if (p && findWinningCard(p.cards, stage()) >= 0) claim(id, true);
    }
  }

  function setAutoClaim(playerId, on) {
    const p = byId.get(playerId);
    if (!p) return;
    p.autoClaim = !!on;
    bus.emit('auto-claim', { playerId, on: p.autoClaim });
    if (p.autoClaim) tryAutoClaim(p);
  }

  function end(reason) {
    stopTimer();
    status = 'ended';
    bus.emit('round-end', { reason, results });
  }

  function stop() {
    stopTimer();
    status = 'ended';
  }

  return {
    start, mark, claim, setAutoClaim, stop,
    at,                                   // задача через общий таймер (для ботов)
    hasClaimed: (id) => winners.some((w) => w.playerId === id),
    get status() { return status; },
    get stage() { return stage(); },
    get stageIndex() { return stageIndex; },
    get players() { return ps; },
    get drum() { return drum; },
    get results() { return results; },
    player: (id) => byId.get(id),
  };
}
