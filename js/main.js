// Запуск: связывает логику (core) и экран (ui) через события.
import { CONFIG } from './config.js';
import { createRng } from './core/rng.js';
import { createBus } from './core/events.js';
import { createRound } from './core/round.js';
import { $, el } from './ui/dom.js';
import { createBoardView } from './ui/board.js';
import { createCardsView } from './ui/cards-view.js';
import { createBanner } from './ui/banner.js';
import { createLobby } from './ui/lobby.js';
import { showResults } from './ui/results.js';

const ME = 'me';

// Параметры для проверки: ?seed=123 — повторяемый раунд, ?speed=4 — шары ещё быстрее.
const params = new URLSearchParams(location.search);
const speedUp = Math.max(1, Number(params.get('speed')) || 1);
const config = CONFIG;

// Сохранение настроек в браузере (может быть недоступно — тогда просто без него).
const store = {
  get(key, def) {
    try { const v = localStorage.getItem(`bingo75.${key}`); return v === null ? def : JSON.parse(v); }
    catch { return def; }
  },
  set(key, v) { try { localStorage.setItem(`bingo75.${key}`, JSON.stringify(v)); } catch { /* нет хранилища */ } },
};

const banner = createBanner({ root: $('banner'), titleEl: $('bannerTitle'), textEl: $('bannerText') });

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

let round = null;
let lockTimer = null;

$('playBtn').addEventListener('click', () => startRound(lobby.value, lobby.speed));
$('againBtn').addEventListener('click', () => {
  $('results').classList.add('hidden');
  $('game').classList.add('hidden');
  $('lobby').classList.remove('hidden');
});

function startRound(cardCount, speed) {
  // Настройки этого раунда: скорость из лобби.
  const config = { ...CONFIG, ballIntervalMs: speed.ballIntervalMs / speedUp };
  round?.stop();
  banner.hide();
  $('lobby').classList.add('hidden');
  $('results').classList.add('hidden');
  $('game').classList.remove('hidden');
  window.scrollTo(0, 0);

  const bus = createBus();
  const seed = params.has('seed') ? Number(params.get('seed')) : undefined;
  round = createRound({
    config,
    rng: createRng(seed),
    bus,
    players: [{ id: ME, name: 'Вы', human: true, cardCount, autoClaim: store.get('autoClaim', config.autoClaimDefault) }],
  });
  const me = round.player(ME);

  const board = createBoardView({
    boardEl: $('board'), curBallEl: $('curBall'), lastEl: $('lastBalls'), leftEl: $('ballsLeft'), config,
  });
  const cards = createCardsView({
    container: $('cards'),
    player: me,
    onTap: (ci, i) => round.mark(ME, ci, i),
  });

  // Лесенка призов вверху
  const ladderEl = $('ladder');
  const steps = config.stages.map((s) => el('div', 'step', s.name));
  ladderEl.replaceChildren(...steps);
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
    if (left > 0) {
      btn.disabled = true;
      btn.textContent = `Ошибка — ждите ${Math.ceil(left / 1000)} с`;
      lockTimer = setTimeout(refreshButton, Math.min(250, left));
      return;
    }
    const active = round.status === 'playing' || round.status === 'window';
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
    banner.show('Не бинго!', `«${round.stage.name}» ещё не собрана. Кнопка заблокирована на ${config.falseClaimLockMs / 1000} с.`, 'bad', 1800);
    refreshButton();
  });

  bus.on('stage-claimed', ({ playerId, cardIndex, stage }) => {
    if (playerId === ME) {
      cards.setWin(cardIndex, true);
      banner.show('БИНГО!', stage.name, '', config.claimWindowMs);
    }
    refreshButton();
  });

  bus.on('stage-won', ({ stage, stageIndex, winners }) => {
    const mine = winners.some((w) => w.playerId === ME);
    steps[stageIndex].classList.add('done');
    steps[stageIndex].classList.toggle('mine', mine);
    const names = winners.map((w) => (w.playerId === ME ? 'Вы' : w.name)).join(', ');
    banner.show(mine ? 'Приз ваш!' : 'Приз забрали', `${stage.name}: ${names}${winners.length > 1 ? ' — делят поровну' : ''}`, '', config.stagePauseMs);
    refreshLadder();
    refreshButton();
  });

  bus.on('stage-change', ({ stage }) => {
    cards.clearWins();
    cards.updateRemaining(stage);
    refreshLadder();
    refreshButton();
    banner.show('Следующий приз', stage.name, 'info', 1400);
  });

  bus.on('drum-empty', ({ graceMs }) => {
    banner.show('Шары кончились', `Домажьте карточки — ${Math.round(graceMs / 1000)} с`, 'info', 2500);
  });

  bus.on('round-end', ({ reason, results }) => {
    refreshLadder();
    refreshButton();
    setTimeout(() => showResults({
      root: $('results'), listEl: $('resultsList'), results, config, myId: ME, reason,
    }), 600);
  });

  round.start();
  cards.updateRemaining(round.stage);
  refreshLadder();
  refreshButton();
}

// Для проверки из консоли.
window.__bingo = { get round() { return round; }, config };
