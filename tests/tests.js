// Проверки логики. Запуск: node tests/run-node.js или tests/index.html в браузере.
import { CONFIG } from '../js/config.js';
import { createRng } from '../js/core/rng.js';
import { generateCard, generateCards, cardKey, COLUMNS, FREE_INDEX, letterFor } from '../js/core/cards.js';
import { createDrum } from '../js/core/drum.js';
import { createCardState, markCell, remainingFor, stageMet, activeLines } from '../js/core/prizes.js';
import { createBus } from '../js/core/events.js';
import { createRound } from '../js/core/round.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assert'); }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || ''} ожидалось ${b}, получено ${a}`); }

const S = (n) => CONFIG.stages[n];

function fakeTimer() {
  let t = 0, id = 0;
  const q = new Map();
  return {
    now: () => t,
    setTimeout(fn, ms) { q.set(++id, { at: t + ms, fn }); return id; },
    clearTimeout(i) { q.delete(i); },
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let next = null, nid = null;
        for (const [i, e] of q) if (e.at <= end && (!next || e.at < next.at)) { next = e; nid = i; }
        if (!next) break;
        q.delete(nid); t = next.at; next.fn();
      }
      t = end;
    },
  };
}

// --- rng ---
test('rng: одно зерно — одинаковые числа', () => {
  const a = createRng(42), b = createRng(42);
  for (let i = 0; i < 10; i++) eq(a.next(), b.next());
});

// --- карточки ---
test('карточка: диапазоны колонок, без повторов, FREE в центре', () => {
  const rng = createRng(1);
  for (let k = 0; k < 200; k++) {
    const { cells } = generateCard(rng);
    eq(cells[FREE_INDEX], 0, 'FREE');
    for (let c = 0; c < 5; c++) {
      const col = [0, 1, 2, 3, 4].map((r) => cells[r * 5 + c]).filter((n) => n);
      eq(col.length, c === 2 ? 4 : 5, 'кол-во в колонке');
      eq(new Set(col).size, col.length, 'повтор');
      col.forEach((n) => assert(n >= COLUMNS[c][0] && n <= COLUMNS[c][1], 'диапазон'));
    }
  }
});

test('карточки игрока все разные', () => {
  const cards = generateCards(createRng(7), 4);
  eq(new Set(cards.map(cardKey)).size, 4);
});

test('буквы шаров', () => {
  eq(letterFor(1), 'B'); eq(letterFor(15), 'B'); eq(letterFor(16), 'I');
  eq(letterFor(45), 'N'); eq(letterFor(60), 'G'); eq(letterFor(75), 'O');
});

// --- барабан ---
test('барабан: 75 разных шаров, потом пусто', () => {
  const d = createDrum(createRng(3));
  const seen = new Set();
  for (let i = 0; i < 75; i++) seen.add(d.draw());
  eq(seen.size, 75); eq(d.draw(), null); eq(d.left, 0);
});

// --- призы ---
const freshState = () => createCardState(generateCard(createRng(5)));

test('FREE закрыта сразу, линий нет', () => {
  const st = freshState();
  eq(st.marked, 1); eq(st.lines, 0);
});

test('ряд через FREE — 4 отметки дают линию', () => {
  const st = freshState();
  [10, 11, 13, 14].forEach((i) => markCell(st, i));
  eq(st.lines, 1);
  assert(stageMet(st, S(0)));
  assert(!stageMet(st, S(1)));
});

test('диагональ и колонка', () => {
  const st = freshState();
  [0, 6, 18, 24].forEach((i) => markCell(st, i));
  eq(st.lines, 1, 'диагональ');
  [2, 7, 17, 22].forEach((i) => markCell(st, i));
  eq(st.lines, 2, 'колонка N');
});

test('линии комнаты: только ряды — колонка и диагональ не считаются', () => {
  const st = createCardState(generateCard(createRng(5)), activeLines({ rows: true, cols: false, diags: false }));
  [0, 6, 18, 24].forEach((i) => markCell(st, i));          // диагональ
  [2, 7, 17, 22].forEach((i) => markCell(st, i));          // колонка N
  eq(st.lines, 0, 'не считаются');
  assert(!stageMet(st, S(0)));
  [10, 11, 13, 14].forEach((i) => markCell(st, i));        // средний ряд
  eq(st.lines, 1, 'ряд считается');
  eq(remainingFor(st, S(1)), 3, 'до 2-го ряда: ряд 0 — уже 0, 2; нужно 1, 3, 4');
});

test('линии комнаты: ряды + диагонали = 7, всё = 12', () => {
  const d = createCardState(generateCard(createRng(5)), activeLines({ rows: true, diags: true }));
  for (let i = 0; i < 25; i++) markCell(d, i);
  eq(d.lines, 7);
  const c = createCardState(generateCard(createRng(5)), activeLines({ rows: true, cols: true }));
  for (let i = 0; i < 25; i++) markCell(c, i);
  eq(c.lines, 10);
  const a = createCardState(generateCard(createRng(5)), activeLines({ rows: true, cols: true, diags: true }));
  for (let i = 0; i < 25; i++) markCell(a, i);
  eq(a.lines, 12);
});

test('повторная отметка ничего не меняет', () => {
  const st = freshState();
  assert(markCell(st, 0));
  assert(!markCell(st, 0));
  eq(st.marked, 2);
});

test('«осталось до ступени» на пустой карточке', () => {
  const st = freshState();
  eq(remainingFor(st, S(0)), 4, '1 линия');
  eq(remainingFor(st, S(1)), 8, '2 линии');
  eq(remainingFor(st, S(4)), 24, 'блэкаут');
});

test('«осталось» учитывает пересечения', () => {
  const st = freshState();
  [0, 1, 2, 3, 4].forEach((i) => markCell(st, i)); // ряд 0
  eq(st.lines, 1);
  // вторая линия: колонка N — клетка 2 уже и FREE → нужно 3
  eq(remainingFor(st, S(1)), 3);
});

test('блэкаут', () => {
  const st = freshState();
  for (let i = 0; i < 25; i++) markCell(st, i);
  eq(st.marked, 25); eq(st.lines, 12);
  assert(stageMet(st, S(4)));
});

// --- раунд ---
// Для тестов лесенки окно «проспал» выключено: замазываем после всех шаров.
const NO_WINDOW = { ...CONFIG, markWindowBalls: 0 };

function setup(opts = {}, config = NO_WINDOW) {
  const timer = fakeTimer();
  const bus = createBus();
  const log = [];
  ['ball', 'stage-claimed', 'stage-won', 'stage-change', 'claim-false', 'round-end', 'mark-rejected']
    .forEach((e) => bus.on(e, (p) => log.push([e, p])));
  const round = createRound({
    config, rng: createRng(11), bus, timer,
    players: [{ id: 'me', name: 'Вы', human: true, cardCount: 2, ...opts }],
  });
  round.start();
  return { timer, bus, round, log };
}

// Ровно 75 шаров (первый + 74).
const drawAll = (timer) => timer.advance(CONFIG.firstBallDelayMs + CONFIG.ballIntervalMs * 74);
const markRow = (round, cardIndex, row) =>
  [0, 1, 2, 3, 4].forEach((c) => round.mark('me', cardIndex, row * 5 + c));

test('раунд: невыпавшее число замазать нельзя', () => {
  const { round, log } = setup();
  assert(!round.mark('me', 0, 0));
  assert(log.some(([e]) => e === 'mark-rejected'));
});

test('раунд: ложное «БИНГО!» блокирует на 5 с', () => {
  const { round, timer } = setup();
  const r = round.claim('me');
  eq(r.reason, 'false');
  eq(round.claim('me').reason, 'locked');
  timer.advance(CONFIG.falseClaimLockMs);
  eq(round.claim('me').reason, 'false');
});

test('раунд: лесенка 1→2 линии, окно и пауза', () => {
  const { round, timer, log } = setup();
  drawAll(timer);
  markRow(round, 0, 0);
  const r = round.claim('me');
  assert(r.ok && r.first, 'заявка принята');
  eq(round.status, 'window');
  timer.advance(CONFIG.claimWindowMs);
  assert(log.some(([e, p]) => e === 'stage-won' && p.stage.id === 'line1'));
  eq(round.status, 'pause');
  timer.advance(CONFIG.stagePauseMs);
  eq(round.stage.id, 'line2');
  eq(round.claim('me').reason, 'false', 'одной линии мало для 2 линий');
});

test('раунд: одно «БИНГО!» — все доступные ступени подряд', () => {
  const { round, timer, log } = setup();
  drawAll(timer);
  [0, 1, 2].forEach((r) => markRow(round, 0, r)); // 3 линии на одной карточке
  assert(round.claim('me').ok, 'одно нажатие');
  timer.advance((CONFIG.claimWindowMs + CONFIG.stagePauseMs) * 3);
  const won = log.filter(([e]) => e === 'stage-won').map(([, p]) => p.stage.id);
  eq(won.join(','), 'line1,line2,line3', 'взял три ступени');
  eq(round.stage.id, 'line4');
  eq(round.status, 'playing', 'на 4 линии линий мало — ждём');
  const carried = log.filter(([e, p]) => e === 'stage-claimed' && p.carried).length;
  eq(carried, 2, 'ступени 2 и 3 — без нового нажатия');
});

test('раунд: цепочка «БИНГО!» не мешает делить приз в окне', () => {
  const timer = fakeTimer();
  const bus = createBus();
  const won = [];
  bus.on('stage-won', (p) => won.push(p));
  const round = createRound({
    config: NO_WINDOW, rng: createRng(5), bus, timer,
    players: [{ id: 'a', name: 'A', cardCount: 1 }, { id: 'b', name: 'B', cardCount: 1 }],
  });
  round.start();
  timer.advance(CONFIG.firstBallDelayMs + CONFIG.ballIntervalMs * 74);
  [0, 1].forEach((r) => [0, 1, 2, 3, 4].forEach((c) => round.mark('a', 0, r * 5 + c)));
  [0, 1].forEach((r) => [0, 1, 2, 3, 4].forEach((c) => round.mark('b', 0, r * 5 + c)));
  round.claim('a');
  timer.advance(CONFIG.claimWindowMs + CONFIG.stagePauseMs); // A сразу заявил 2 линии
  eq(round.status, 'window');
  assert(round.claim('b').ok, 'B успевает в окно');
  timer.advance(CONFIG.claimWindowMs);
  eq(won[0].winners.map((w) => w.playerId).join(','), 'a');
  eq(won[1].winners.map((w) => w.playerId).join(','), 'a,b');
});

test('раунд: делёж по игрокам — две свои карточки со ступенью = одна доля', () => {
  const timer = fakeTimer();
  const bus = createBus();
  const won = [];
  bus.on('stage-won', (p) => won.push(p));
  const round = createRound({
    config: NO_WINDOW, rng: createRng(7), bus, timer,
    players: [{ id: 'a', name: 'A', cardCount: 2 }, { id: 'b', name: 'B', cardCount: 1 }],
  });
  round.start();
  timer.advance(CONFIG.firstBallDelayMs + CONFIG.ballIntervalMs * 74);
  [0, 1].forEach((ci) => [0, 1, 2, 3, 4].forEach((c) => round.mark('a', ci, c))); // ряд на обеих карточках A
  [0, 1, 2, 3, 4].forEach((c) => round.mark('b', 0, c));
  assert(round.claim('a').ok, 'A заявил');
  eq(round.claim('a').reason, 'already', 'вторая карточка — не вторая доля');
  assert(round.claim('b').ok, 'B успел в окно');
  timer.advance(CONFIG.claimWindowMs);
  eq(won[0].winners.map((w) => w.playerId).join(','), 'a,b', 'две доли: A и B');
  eq(splitPrize(57, won[0].winners.length).each, 28, '57 на двоих — по 28');
});

test('раунд: линии на разных карточках не суммируются', () => {
  const { round, timer } = setup();
  drawAll(timer);
  markRow(round, 0, 0);
  round.claim('me');
  timer.advance(CONFIG.claimWindowMs + CONFIG.stagePauseMs);
  timer.advance(CONFIG.falseClaimLockMs);
  markRow(round, 1, 0); // одна линия на второй карточке
  eq(round.claim('me').reason, 'false');
});

test('раунд: авто-заявка и блэкаут заканчивают раунд', () => {
  const { round, timer, log } = setup({ autoClaim: true, cardCount: 1 });
  drawAll(timer);
  for (let i = 0; i < 25; i++) round.mark('me', 0, i);
  // все ступени подряд по авто-заявке
  timer.advance((CONFIG.claimWindowMs + CONFIG.stagePauseMs) * 6);
  eq(round.status, 'ended');
  const won = log.filter(([e]) => e === 'stage-won').map(([, p]) => p.stage.id);
  eq(won.join(','), 'line1,line2,line3,line4,blackout');
});

test('раунд: после 75-го шара есть время, потом конец', () => {
  const { round, timer, log } = setup();
  drawAll(timer);
  eq(log.filter(([e]) => e === 'ball').length, 75);
  timer.advance(CONFIG.ballIntervalMs);
  eq(round.status, 'playing', 'ещё можно домазать');
  timer.advance(CONFIG.drumEmptyGraceMs);
  eq(round.status, 'ended');
});

test('барабан: сколько шаров прошло после числа', () => {
  const d = createDrum(createRng(3));
  const a = d.draw(); eq(d.ballsSince(a), 0);
  d.draw(); d.draw(); eq(d.ballsSince(a), 2);
  eq(d.ballsSince(76), -1);
});

test('проспал: после 5 новых шаров число не замазать', () => {
  const { round, timer, log } = setup({}, CONFIG);
  const me = round.player('me');
  timer.advance(CONFIG.firstBallDelayMs + CONFIG.ballIntervalMs * 74);
  const h = round.drum.history;
  const cellOf = (n) => { for (let ci = 0; ci < me.cards.length; ci++) { const i = me.cards[ci].index.get(n); if (i !== undefined) return [ci, i]; } return null; };
  // ищем на карточках число, после которого вышло ровно 4 и ровно 5 шаров
  const ok = h.slice(-5).map(cellOf).find(Boolean);
  const late = h.slice(0, -5).map(cellOf).find(Boolean);
  assert(ok && late, 'нужны числа на карточках');
  assert(round.mark('me', ...ok), 'свежее число замазывается');
  assert(!round.mark('me', ...late), 'старое не замазывается');
  assert(log.some(([e, p]) => e === 'mark-rejected' && p.reason === 'expired'));
});

test('проспал: граница ровно 5 шаров', () => {
  const { round, timer } = setup({ cardCount: 4 }, CONFIG);
  const me = round.player('me');
  timer.advance(CONFIG.firstBallDelayMs + CONFIG.ballIntervalMs * 74);
  const h = round.drum.history;
  const find = (n) => { for (let ci = 0; ci < 4; ci++) { const i = me.cards[ci].index.get(n); if (i !== undefined) return [ci, i]; } return null; };
  for (let k = 1; k <= 10; k++) {
    const n = h[h.length - k], pos = find(n);
    if (!pos) continue;
    eq(round.mark('me', ...pos), k <= CONFIG.markWindowBalls, `шар ${k}-й с конца`);
  }
});

test('скорости: три режима', () => {
  eq(CONFIG.speeds.length, 3);
  assert(CONFIG.speeds.some((s) => s.id === CONFIG.defaultSpeed));
});

// --- боты ---
import { createHall, botPlayers, attachBots } from '../js/core/bots.js';
import { BOT_NAMES, AVATAR_COLORS, pickLang, botNamesFor, LANGS } from '../js/data/bot-names.js';

test('имена ботов по языку', () => {
  eq(pickLang(['fi-FI', 'en']), 'fi');
  eq(pickLang(['de-DE', 'uk']), 'uk');
  eq(pickLang(['de']), 'en', 'незнакомый — английский');
  eq(pickLang([null, 'ru-RU']), 'ru', 'пустой ?lang пропускается');
  for (const l of LANGS) assert(botNamesFor(l).length >= 55, `мало имён: ${l}`);
  assert(botNamesFor('fi').includes('Mikko') && !botNamesFor('fi').includes('Марина'));
});

function botRound(seed, human = {}) {
  const timer = fakeTimer();
  const bus = createBus();
  const rng = createRng(seed);
  const hall = createHall({ rng, config: CONFIG, names: BOT_NAMES, colors: AVATAR_COLORS });
  const log = [];
  ['stage-won', 'stage-claimed', 'round-end', 'claim-false'].forEach((e) => bus.on(e, (p) => log.push([e, p])));
  const round = createRound({
    config: CONFIG, rng, bus, timer,
    players: [{ id: 'me', name: 'Вы', human: true, cardCount: 1, ...human }, ...botPlayers(hall, rng, CONFIG)],
  });
  attachBots({ round, bus, rng, config: CONFIG });
  round.start();
  return { timer, round, log, hall };
}

test('зал: 15–50 ботов с разными именами', () => {
  for (let s = 1; s <= 30; s++) {
    const hall = createHall({ rng: createRng(s), config: CONFIG, names: BOT_NAMES, colors: AVATAR_COLORS });
    assert(hall.size >= 15 && hall.size <= 50, `размер ${hall.size}`);
    eq(new Set(hall.bots.map((b) => b.name)).size, hall.size, 'имена');
    hall.reshuffle();
    assert(hall.size >= 15 && hall.size <= 50, 'после смены');
  }
});

test('зал: заходят и выходят в пределах 15–50', () => {
  const hall = createHall({ rng: createRng(2), config: CONFIG, names: BOT_NAMES, colors: AVATAR_COLORS });
  for (let k = 0; k < 500; k++) { hall.churn(); assert(hall.size >= 15 && hall.size <= 50); }
});

test('боты играют раунд до блэкаута сами', () => {
  const { timer, round, log } = botRound(21);
  timer.advance(10 * 60 * 1000);
  eq(round.status, 'ended');
  const won = log.filter(([e]) => e === 'stage-won').map(([, p]) => p.stage.id);
  eq(won.join(','), 'line1,line2,line3,line4,blackout');
  assert(!log.some(([e]) => e === 'claim-false'), 'боты не ошибаются');
});

test('боты выигрывают честно: у победителя ступень собрана', () => {
  const { timer, round, log } = botRound(33);
  timer.advance(10 * 60 * 1000);
  for (const [e, p] of log) {
    if (e !== 'stage-won') continue;
    for (const w of p.winners) {
      const st = round.player(w.playerId).cards[w.cardIndex];
      assert(p.stage.blackout ? st.marked === 25 : st.lines >= p.stage.lines, 'ступень собрана');
    }
  }
});

test('окно: кто заявил в течение 3 с — делит приз', () => {
  const timer = fakeTimer();
  const bus = createBus();
  const log = [];
  bus.on('stage-won', (p) => log.push(p));
  const round = createRound({
    config: NO_WINDOW, rng: createRng(4), bus, timer,
    players: [{ id: 'a', name: 'A', cardCount: 1 }, { id: 'b', name: 'B', cardCount: 1 }, { id: 'c', name: 'C', cardCount: 1 }],
  });
  round.start();
  timer.advance(NO_WINDOW.firstBallDelayMs + NO_WINDOW.ballIntervalMs * 74);
  for (const id of ['a', 'b', 'c']) [0, 1, 2, 3, 4].forEach((c) => round.mark(id, 0, c));
  assert(round.claim('a').first);
  timer.advance(1000);
  assert(round.claim('b').ok && !round.claim('b').ok, 'B делит, второй раз нельзя');
  timer.advance(NO_WINDOW.claimWindowMs);
  eq(round.claim('c').reason, 'not-active', 'C опоздал');
  eq(log[0].winners.map((w) => w.playerId).join(','), 'a,b');
});

test('общий таймер: ни одного «висящего» таймера после конца', () => {
  const { timer, round } = botRound(9);
  timer.advance(10 * 60 * 1000);
  eq(round.status, 'ended');
});

// --- монетки и комнаты ---
import { computePool, splitPrize, affordableCards } from '../js/core/economy.js';
import { createWallet } from '../js/core/wallet.js';
import { normalizeRoom, hallLimits, DEFAULT_ROOMS } from '../js/core/rooms.js';
import { createRoomSession } from '../js/core/room-session.js';

test('банк: комиссия 10%, доли ступеней, сумма сходится', () => {
  const p = computePool({ cards: 84, ticketPrice: 25, commission: 0.1, stages: CONFIG.stages });
  eq(p.bank, 2100); eq(p.fee, 210); eq(p.net, 1890);
  eq(p.prizes.line1, 56); eq(p.prizes.line3, 132);
  eq(Object.values(p.prizes).reduce((a, b) => a + b, 0), p.net, 'всё раздаётся');
  assert(p.prizes.blackout > 1400);
});

test('делёж приза и сколько карточек по карману', () => {
  eq(splitPrize(100, 3).each, 33); eq(splitPrize(100, 3).burned, 1);
  eq(affordableCards(90, 25, 4), 3); eq(affordableCards(10, 25, 4), 0); eq(affordableCards(1000, 25, 2), 2);
});

function memWallet(init) {
  let saved = init ? JSON.parse(JSON.stringify(init)) : null;
  return createWallet({ load: () => saved, save: (s) => { saved = JSON.parse(JSON.stringify(s)); }, config: CONFIG });
}

test('кошелёк: старт 500, списание, начисление, бонус раз в день', () => {
  const w = memWallet();
  eq(w.balance, 500);
  eq(w.claimDaily('2026-12-10'), 0, 'в первый день бонуса нет — есть стартовые');
  assert(w.charge(100)); eq(w.balance, 400);
  assert(!w.charge(1000), 'больше баланса нельзя');
  w.credit(57); eq(w.balance, 457);
  eq(w.claimDaily('2026-12-10'), 0);
  eq(w.claimDaily('2026-12-11'), 100); eq(w.balance, 557);
  eq(w.claimDaily('2026-12-11'), 0);
  eq(w.stats.won, 57); eq(w.stats.spent, 100);
});

test('комната: настройки приводятся к допустимым', () => {
  const r = normalizeRoom({ name: '  Моя   ', players: 999, ticketPrice: 30, speed: 'turbo', lobbySec: 15, maxCards: 9 }, CONFIG, () => 'x');
  eq(r.name, 'Моя'); eq(r.players, 50); eq(r.ticketPrice, 25); eq(r.speed, 'normal'); eq(r.maxCards, 4);
  assert([10, 20].includes(r.lobbySec));
  const h = hallLimits({ players: 10 });
  eq(h.maxBots, 9); assert(h.minBots >= 6 && h.minBots <= 9);
  DEFAULT_ROOMS.forEach((d) => eq(JSON.stringify(normalizeRoom(d, CONFIG)), JSON.stringify({ ...d, own: false })));
  eq(JSON.stringify(r.lines), JSON.stringify({ rows: true, cols: false, diags: false }), 'без поля — только ряды');
  const l = normalizeRoom({ lines: { rows: false, cols: 1, diags: true } }, CONFIG, () => 'x').lines;
  assert(l.rows && l.cols && l.diags, 'ряды не снимаются, галочки сохраняются');
});

function sessionSetup(room, walletInit) {
  const timer = fakeTimer();
  const wallet = memWallet(walletInit);
  const s = createRoomSession({
    room: normalizeRoom(room, CONFIG), config: CONFIG, rng: createRng(77), wallet,
    names: BOT_NAMES, colors: AVATAR_COLORS, timer, autoClaim: true,
  });
  const log = [];
  ['lobby', 'need-coins', 'round', 'payout', 'results'].forEach((e) => s.bus.on(e, (p) => log.push([e, p])));
  // «игрок» замазывает всё сразу (автоклейм включён)
  s.bus.on('round', ({ round, roundBus }) => roundBus.on('ball', ({ number }) => {
    round.player('me').cards.forEach((st, ci) => { const i = st.index.get(number); if (i !== undefined) round.mark('me', ci, i); });
  }));
  return { s, timer, wallet, log };
}

test('сессия: лобби → билет списан → раунд → выплаты сходятся с балансом', () => {
  const { s, timer, wallet, log } = sessionSetup({ id: 'c', name: 'Т', players: 20, ticketPrice: 25, speed: 'fast', lobbySec: 10, maxCards: 4 });
  s.setMyCards(4);
  s.open();
  eq(s.state, 'lobby');
  timer.advance(10 * 1000);
  eq(s.state, 'playing');
  eq(wallet.balance, 400, 'списано 4 × 25');
  timer.advance(20 * 60 * 1000);
  eq(s.state, 'results');
  const res = log.find(([e]) => e === 'results')[1];
  eq(res.payouts.length, 5);
  eq(wallet.balance, 400 + res.myWon, 'баланс = остаток + выигрыш');
  const paidOut = res.payouts.reduce((a, p) => a + p.each * p.winners.length, 0);
  assert(paidOut <= res.pool.net && paidOut >= res.pool.net - 10, 'раздан почти весь банк');
});

test('сессия: не хватает монет — раунд не начинается', () => {
  const { s, timer, wallet, log } = sessionSetup({ id: 'h', name: 'Х', players: 10, ticketPrice: 250, lobbySec: 10 }, { balance: 100, lastDaily: '2026-12-10', stats: {} });
  s.open();
  timer.advance(10 * 1000);
  assert(log.some(([e]) => e === 'need-coins'));
  eq(s.state, 'lobby'); eq(wallet.balance, 100);
});

test('сессия: карточек берётся сколько по карману', () => {
  const { s, timer, wallet, log } = sessionSetup({ id: 'c', name: 'Т', players: 10, ticketPrice: 50, lobbySec: 10 }, { balance: 120, lastDaily: '2026-12-10', stats: {} });
  s.setMyCards(4); s.open(); timer.advance(10 * 1000);
  eq(log.find(([e]) => e === 'round')[1].myCards, 2); eq(wallet.balance, 20);
});

test('сессия: снова в лобби, зал меняется, раунд можно начать сразу', () => {
  const { s, timer } = sessionSetup({ id: 'c', name: 'Т', players: 30, ticketPrice: 5, lobbySec: 60, speed: 'fast' });
  s.open(); assert(s.startNow()); eq(s.state, 'playing');
  timer.advance(20 * 60 * 1000); eq(s.state, 'results');
  s.backToLobby(); eq(s.state, 'lobby');
  const left = s.pauseLobby(); assert(left > 0); eq(s.state, 'lobby-paused');
  s.resumeLobby(); eq(s.state, 'lobby');
  s.stop(); eq(s.state, 'closed');
});

test('раунд: «БИНГО!» прямо в момент шара не ломает ход раунда', () => {
  const timer = fakeTimer();
  const bus = createBus();
  const round = createRound({ config: NO_WINDOW, rng: createRng(8), bus, timer,
    players: [{ id: 'me', name: 'Вы', cardCount: 4, autoClaim: true }] });
  bus.on('ball', ({ number }) => round.player('me').cards.forEach((st, ci) => {
    const i = st.index.get(number); if (i !== undefined) round.mark('me', ci, i);
  }));
  round.start();
  timer.advance(30 * 60 * 1000);
  eq(round.status, 'ended');
  eq(round.results.length, 5);
});

// --- настройки и звук (без экрана и без Web Audio) ---
import { normalizeSettings, DEFAULT_SETTINGS } from '../js/ui/settings.js';
import { coinClinks, THEME_PARAMS } from '../js/ui/sound.js';

test('настройки: по умолчанию всё включено, битое — к допустимому', () => {
  const d = normalizeSettings(null);
  assert(d.sound && d.voice && d.vibrate, 'всё включено');
  eq(d.theme, 'classic'); eq(d.volume, DEFAULT_SETTINGS.volume);
  const b = normalizeSettings({ sound: 'да', volume: 7, theme: 'rock', voice: false });
  eq(b.sound, true); eq(b.volume, 1); eq(b.theme, 'classic'); eq(b.voice, false); eq(b.vibrate, true);
  eq(normalizeSettings({ volume: -1 }).volume, 0);
});

test('звук: три темы; чем больше приз, тем дольше звон монет', () => {
  eq(Object.keys(THEME_PARAMS).join(','), 'classic,soft,arcade');
  assert(coinClinks(0.03) < coinClinks(0.1) && coinClinks(0.1) < coinClinks(0.75));
  eq(coinClinks(0), 4); eq(coinClinks(5), 20);
});

export async function runTests(out = console.log) {
  let pass = 0, fail = 0;
  for (const t of tests) {
    try { await t.fn(); pass++; out(`✔ ${t.name}`); }
    catch (e) { fail++; out(`✘ ${t.name}: ${e.message}`); }
  }
  out(`\nИтого: ${pass} ок, ${fail} ошибок`);
  return fail;
}
