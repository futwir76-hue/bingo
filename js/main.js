// Запуск: связывает логику (core) и экран (ui) через события.
import { CONFIG } from './config.js';
import { createRng } from './core/rng.js';
import { createBus } from './core/events.js';
import { createRound } from './core/round.js';
import { createHall, botPlayers, attachBots } from './core/bots.js';
import { BOT_NAMES, AVATAR_COLORS } from './data/bot-names.js';
import { $, el } from './ui/dom.js';
import { createBoardView } from './ui/board.js';
import { createCardsView } from './ui/cards-view.js';
import { createBanner } from './ui/banner.js';
import { createToast } from './ui/toast.js';
import { createLobby } from './ui/lobby.js';
import { createHallView } from './ui/hall.js';
import { avatarEl, ME_AVATAR, namesList } from './ui/avatar.js';
import { showResults } from './ui/results.js';

const ME = 'me';

// Параметры для проверки: ?seed=123 — повторяемый раунд, ?speed=4 — шары ещё быстрее,
// ?lobby=5 — таймер лобби в секундах.
const params = new URLSearchParams(location.search);
const speedUp = Math.max(1, Number(params.get('speed')) || 1);
const seed = params.has('seed') ? Number(params.get('seed')) : undefined;
const config = { ...CONFIG, lobbyMs: params.has('lobby') ? Number(params.get('lobby')) * 1000 : CONFIG.lobbyMs };

// Сохранение настроек в браузере (может быть недоступно — тогда просто без него).
const store = {
  get(key, def) {
    try { const v = localStorage.getItem(`bingo75.${key}`); return v === null ? def : JSON.parse(v); }
    catch { return def; }
  },
  set(key, v) { try { localStorage.setItem(`bingo75.${key}`, JSON.stringify(v)); } catch { /* нет хранилища */ } },
};

const banner = createBanner({ root: $('banner'), titleEl: $('bannerTitle'), textEl: $('bannerText') });
const toast = createToast($('toast'));

const lobby = createLobby({
  pickerEl: $('cardCount'),
  speedEl: $('speedPick'),
  ladderEl: $('lobbyLadder'),
  config,
  initial: store.get('cards', config.defaultCards),
  initialSpeed: store.get('speed', config.defaultSpeed),
  onChange: (n) => store.set('cards', n),
  onSpeed: (id) => store.set('speed', id),
});

// ---------- Зал и лобби ----------
const hallRng = createRng(seed === undefined ? undefined : seed + 7);
const hall = createHall({ rng: hallRng, config, names: BOT_NAMES, colors: AVATAR_COLORS });
const hallView = createHallView({
  avatarsEl: $('hallAvatars'), countEl: $('hallCount'), feedEl: $('hallFeed'),
  timerEl: $('lobbyTimer'), barEl: $('timerBar'),
});

let lobbyTick = null;
let churnTick = null;
let lobbyEndsAt = 0;

function enterLobby(first = false) {
  round?.stop();
  if (!first) hall.reshuffle();
  $('results').classList.add('hidden');
  $('game').classList.add('hidden');
  $('lobby').classList.remove('hidden');
  banner.hide();
  toast.hide();
  window.scrollTo(0, 0);
  hallView.clearFeed();
  hallView.render(hall);
  lobbyEndsAt = Date.now() + config.lobbyMs;
  tickLobby();
  clearInterval(churnTick);
  churnTick = setInterval(() => {
    const ev = hall.churn();
    if (ev) { hallView.render(hall, ev.joined?.id); hallView.feed(ev); }
  }, config.hall.lobbyChurnMs);
}

function tickLobby() {
  clearTimeout(lobbyTick);
  const left = lobbyEndsAt - Date.now();
  hallView.timer(left, config.lobbyMs);
  if (left <= 0) { leaveLobbyAndPlay(); return; }
  lobbyTick = setTimeout(tickLobby, 200);
}

function leaveLobbyAndPlay() {
  clearTimeout(lobbyTick);
  clearInterval(churnTick);
  startRound(lobby.value, lobby.speed);
}

$('playBtn').addEventListener('click', leaveLobbyAndPlay);

// «Как играть»: пока открыто, таймер лобби стоит. В первый раз открывается само.
let helpPausedLeft = null;
function openHelp() {
  if (!$('lobby').classList.contains('hidden')) {
    helpPausedLeft = Math.max(0, lobbyEndsAt - Date.now());
    clearTimeout(lobbyTick);
  }
  $('help').classList.remove('hidden');
  $('help').scrollTop = 0;
  window.scrollTo(0, 0);
}
function closeHelp() {
  $('help').classList.add('hidden');
  store.set('helpSeen', true);
  if (helpPausedLeft !== null) {
    lobbyEndsAt = Date.now() + Math.max(helpPausedLeft, 5000);
    helpPausedLeft = null;
    tickLobby();
  }
}
$('helpBtn').addEventListener('click', openHelp);
$('helpClose').addEventListener('click', closeHelp);
$('helpX').addEventListener('click', closeHelp);
// Нажатие мимо окна тоже закрывает.
$('help').addEventListener('click', (e) => { if (e.target === $('help')) closeHelp(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('help').classList.contains('hidden')) closeHelp(); });
$('againBtn').addEventListener('click', () => enterLobby());

// ---------- Раунд ----------
let round = null;
let lockTimer = null;

function startRound(cardCount, speed) {
  // Настройки этого раунда: скорость из лобби.
  const rc = { ...config, ballIntervalMs: speed.ballIntervalMs / speedUp };
  round?.stop();
  banner.hide();
  toast.hide();
  $('lobby').classList.add('hidden');
  $('results').classList.add('hidden');
  $('game').classList.remove('hidden');
  window.scrollTo(0, 0);

  const bus = createBus();
  const rng = createRng(seed);
  round = createRound({
    config: rc,
    rng,
    bus,
    players: [
      { id: ME, name: 'Вы', human: true, cardCount, avatar: ME_AVATAR, autoClaim: store.get('autoClaim', rc.autoClaimDefault) },
      ...botPlayers(hall, rng, rc),
    ],
  });
  attachBots({ round, bus, rng, config: rc });
  const me = round.player(ME);
  const who = (w) => (w.playerId === ME ? 'Вы' : w.name);

  const board = createBoardView({
    boardEl: $('board'), curBallEl: $('curBall'), lastEl: $('lastBalls'), leftEl: $('ballsLeft'), config: rc,
  });
  const cards = createCardsView({
    container: $('cards'),
    player: me,
    onTap: (ci, i) => round.mark(ME, ci, i),
  });
  $('hallChip').textContent = `в зале ${round.players.length}`;

  // Лесенка призов вверху
  const steps = rc.stages.map((s) => el('div', 'step', s.name));
  $('ladder').replaceChildren(...steps);
  const refreshLadder = () => steps.forEach((st, i) => {
    st.classList.toggle('current', i === round.stageIndex && round.status !== 'ended');
  });

  // Авто-заявка
  const auto = $('autoClaim');
  auto.checked = me.autoClaim;
  auto.onchange = () => { store.set('autoClaim', auto.checked); round.setAutoClaim(ME, auto.checked); };

  // Кнопка «БИНГО!»
  const btn = $('bingoBtn');
  btn.onclick = () => round.claim(ME);
  clearTimeout(lockTimer);
  function refreshButton() {
    clearTimeout(lockTimer);
    const left = me.lockedUntil - Date.now();
    btn.classList.toggle('hot', round.status === 'window' && !round.hasClaimed(ME) && left <= 0);
    if (left > 0) {
      btn.disabled = true;
      btn.textContent = `Ошибка — ждите ${Math.ceil(left / 1000)} с`;
      lockTimer = setTimeout(refreshButton, Math.min(250, left));
      return;
    }
    const active = (round.status === 'playing' || round.status === 'window') && !round.hasClaimed(ME);
    btn.disabled = !active;
    btn.textContent = active ? 'БИНГО!' : '…';
  }

  bus.on('ball', (e) => board.onBall(e));

  bus.on('cell-marked', ({ playerId, cardIndex, cellIndex }) => {
    if (playerId !== ME) return;
    cards.marked(cardIndex, cellIndex);
    cards.updateRemaining(round.stage, cardIndex);
  });

  bus.on('mark-rejected', ({ playerId, cardIndex, cellIndex, reason }) => {
    if (playerId === ME) cards.rejected(cardIndex, cellIndex, reason);
  });

  bus.on('claim-false', ({ playerId }) => {
    if (playerId !== ME) return;
    banner.show('Не бинго!', `«${round.stage.name}» ещё не собрана. Кнопка заблокирована на ${rc.falseClaimLockMs / 1000} с.`, 'bad', 1800);
    refreshButton();
  });

  bus.on('stage-claimed', ({ playerId, name, avatar, cardIndex, stage, first }) => {
    if (playerId === ME) {
      cards.setWin(cardIndex, true);
      toast.hide();
      banner.show('БИНГО!', first ? stage.name : `${stage.name} — успели, делите приз`, '', rc.claimWindowMs, [avatarEl(ME_AVATAR)]);
    } else if (first && !round.hasClaimed(ME)) {
      toast.show([avatarEl(avatar, 'sm'), `${name}: БИНГО! Тоже собрали? Жмите — 3 с`], rc.claimWindowMs, 'hot');
    }
    refreshButton();
  });

  bus.on('stage-won', ({ stage, stageIndex, winners }) => {
    const mine = winners.some((w) => w.playerId === ME);
    steps[stageIndex].classList.add('done');
    steps[stageIndex].classList.toggle('mine', mine);
    toast.hide();
    const names = namesList(winners.map(who));
    const shared = winners.length > 1 ? ' — делят поровну' : '';
    const avs = winners.slice(0, 5).map((w) => avatarEl(w.playerId === ME ? ME_AVATAR : w.avatar));
    banner.show(mine ? 'Приз ваш!' : 'Приз забрали', `${stage.name}: ${names}${shared}`, mine ? '' : 'info', rc.stagePauseMs, avs);
    refreshLadder();
    refreshButton();
  });

  bus.on('stage-change', ({ stage }) => {
    cards.clearWins();
    cards.updateRemaining(stage);
    refreshLadder();
    refreshButton();
    toast.show(`Разыгрывается: ${stage.name}`, 1600);
  });

  bus.on('drum-empty', ({ graceMs }) => {
    toast.show(`Шары кончились — домажьте карточки, ${Math.round(graceMs / 1000)} с`, 3000);
  });

  bus.on('round-end', ({ reason, results }) => {
    refreshLadder();
    refreshButton();
    setTimeout(() => showResults({
      root: $('results'), listEl: $('resultsList'), subEl: $('resultsSub'), results, config: rc, myId: ME, reason,
    }), 1200);
  });

  // Карточки под экран: если тесно — сначала сжимаем верх, потом клетки.
  const game = $('game');
  function fitScreen() {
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
  fitScreen();

  round.start();
  cards.updateRemaining(round.stage);
  refreshLadder();
  refreshButton();
}

enterLobby(true);
if (!store.get('helpSeen', false)) openHelp();

// Для проверки из консоли.
window.__bingo = { get round() { return round; }, hall, config };
