// Запуск: связывает логику (core) и экраны (ui).
// Экраны: Комнаты → Лобби комнаты → Игра → Итоги → Лобби …
// Вся игровая логика комнаты — в core/room-session.js (потом переедет на сервер).
import { CONFIG } from './config.js';
import { VERSION } from './version.js';
import { createRng } from './core/rng.js';
import { createWallet } from './core/wallet.js';
import { DEFAULT_ROOMS, normalizeRoom } from './core/rooms.js';
import { createRoomSession } from './core/room-session.js';
import { botNamesFor, pickLang, AVATAR_COLORS } from './data/bot-names.js';
import { $ } from './ui/dom.js';
import { createBanner } from './ui/banner.js';
import { createToast } from './ui/toast.js';
import { createLobbyView } from './ui/lobby.js';
import { createHallView } from './ui/hall.js';
import { ME_AVATAR } from './ui/avatar.js';
import { renderRooms, createRoomForm, fmt } from './ui/rooms-view.js';
import { createGameScreen } from './ui/game-screen.js';
import { createSettings, createSettingsPanel } from './ui/settings.js';
import { createSound } from './ui/sound.js';
import { createHaptics, canVibrate } from './ui/haptics.js';
import { attachRoundSfx } from './ui/sfx.js';

const ME = 'me';

// Параметры для проверки: ?seed=123 — повторяемая игра, ?speed=4 — шары ещё быстрее,
// ?lobby=5 — таймер лобби в секундах, ?coins=1000 — выставить баланс, ?lang=fi — язык имён ботов.
const params = new URLSearchParams(location.search);
const speedUp = Math.max(1, Number(params.get('speed')) || 1);
const seed = params.has('seed') ? Number(params.get('seed')) : undefined;
const config = CONFIG;
// Язык имён в зале: пока из телефона (выбор языка придёт с локализацией).
const lang = pickLang([params.get('lang'), ...(navigator.languages || [navigator.language])]);
const botNames = botNamesFor(lang);

// Сохранение в браузере (может быть недоступно — тогда просто без него).
const store = {
  get(key, def) {
    try { const v = localStorage.getItem(`bingo75.${key}`); return v === null ? def : JSON.parse(v); }
    catch { return def; }
  },
  set(key, v) { try { localStorage.setItem(`bingo75.${key}`, JSON.stringify(v)); } catch { /* нет хранилища */ } },
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---------- Кошелёк ----------
const wallet = createWallet({ load: () => store.get('wallet', null), save: (s) => store.set('wallet', s), config });
if (params.has('coins')) {
  const s = store.get('wallet', null) || { balance: 0, lastDaily: today(), stats: {} };
  store.set('wallet', { ...s, balance: Number(params.get('coins')) });
  location.replace(location.pathname + location.search.replace(/[?&]coins=\d+/, '').replace(/^&/, '?'));
}

function updateCoins(pop = false) {
  for (const id of ['coinsRooms', 'coinsLobby']) {
    const c = $(id);
    c.textContent = fmt(wallet.balance);
    if (pop) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
  }
}

// ---------- Настройки, звук, вибрация ----------
const settings = createSettings(store);
const sound = createSound({ settings });
const haptics = createHaptics({ settings });
// Браузеры включают звук только после нажатия: «будим» звук на первом касании.
['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, () => sound.unlock(), { capture: true }));
const settingsPanel = createSettingsPanel({
  els: {
    root: $('settings'), x: $('settingsX'), sound: $('sSound'), volume: $('sVolume'), volumeOut: $('sVolumeOut'),
    theme: $('sTheme'), voice: $('sVoice'), vibrate: $('sVibrate'), vibrateNote: $('sVibrateNote'),
  },
  settings,
  canVibrate: canVibrate(),
  onPreview: (kind) => {
    sound.unlock();
    if (kind === 'voice') sound.say(7);
    else if (kind === 'vibrate') haptics.buzz('bingo');
    else setTimeout(() => sound.play('myBingo'), 30);
  },
});
document.querySelectorAll('[data-settings]').forEach((b) => b.addEventListener('click', () => settingsPanel.open()));

const banner = createBanner({ root: $('banner'), titleEl: $('bannerTitle'), textEl: $('bannerText') });
const toast = createToast($('toast'));

// ---------- Экраны ----------
const SCREENS = ['rooms', 'lobby', 'game'];
function showScreen(name) {
  SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== name));
  $('results').classList.add('hidden');
  $('exitAsk').classList.add('hidden');
  banner.hide();
  toast.hide();
  window.scrollTo(0, 0);
}

// ---------- Комнаты ----------
let ownRooms = (store.get('rooms', []) || []).map((r) => normalizeRoom({ ...r, own: true }, config));
const allRooms = () => [...ownRooms, ...DEFAULT_ROOMS.map((r) => normalizeRoom(r, config))];

function showRooms() {
  dropSfx();
  session?.stop();
  session = null;
  game?.destroy();
  game = null;
  stopLobbyTick();
  showScreen('rooms');
  updateCoins();
  renderRooms({
    listEl: $('roomList'), rooms: allRooms(), config, balance: wallet.balance,
    onEnter: enterRoom,
    onDelete: (r) => {
      ownRooms = ownRooms.filter((x) => x.id !== r.id);
      store.set('rooms', ownRooms);
      showRooms();
    },
  });
  const st = wallet.stats;
  $('statsLine').textContent = st.rounds
    ? `Сыграно раундов: ${st.rounds} · призов: ${st.prizes} · лучший приз: ${fmt(st.best)}`
    : 'Новичку — 500 монет, каждый день +100.';
}

const roomForm = createRoomForm({
  root: $('create'), form: $('createForm'), config,
  els: {
    name: $('fName'), players: $('fPlayers'), playersOut: $('fPlayersOut'),
    price: $('fPrice'), speed: $('fSpeed'), lobby: $('fLobby'), maxCards: $('fMaxCards'), lines: $('fLines'),
    estimate: $('fEstimate'), close: $('createX'),
  },
  onCreate: (room) => {
    ownRooms = [room, ...ownRooms].slice(0, config.rooms.maxOwnRooms);
    store.set('rooms', ownRooms);
    roomForm.close();
    enterRoom(room);
  },
  onClose: () => roomForm.close(),
});
$('createBtn').addEventListener('click', () => roomForm.open());

// ---------- Лобби комнаты ----------
let session = null;
let game = null;
let lobbyTick = null;
let roundPaid = 0;
let sfx = null;
let lastTickSec = -1;
const dropSfx = () => { sfx?.detach(); sfx = null; };

const hallView = createHallView({
  avatarsEl: $('hallAvatars'), countEl: $('hallCount'), feedEl: $('hallFeed'),
  timerEl: $('lobbyTimer'), barEl: $('timerBar'),
});
const lobbyView = createLobbyView({
  els: {
    title: $('roomTitle'), info: $('roomInfo'), picker: $('cardCount'), hint: $('cardHint'),
    bank: $('bankEstimate'), ladder: $('lobbyLadder'),
  },
  config,
  onPick: (n) => {
    store.set('cards', n);
    session?.setMyCards(n);
  },
});

function stopLobbyTick() { clearTimeout(lobbyTick); lobbyTick = null; }
function tickLobby() {
  stopLobbyTick();
  if (!session || (session.state !== 'lobby' && session.state !== 'lobby-paused')) return;
  if (session.state === 'lobby') {
    const left = session.lobbyEndsAt - Date.now();
    hallView.timer(left, session.config.lobbyMs);
    // Тиканье последних 5 секунд (только когда лобби на экране).
    const sec = Math.ceil(left / 1000);
    if (sec !== lastTickSec && sec >= 1 && sec <= 5 && !$('lobby').classList.contains('hidden')) sound.play('tick', { last: sec === 1 });
    lastTickSec = sec;
  }
  lobbyTick = setTimeout(tickLobby, 200);
}

function enterRoom(room) {
  dropSfx();
  session?.stop();
  game?.destroy();
  game = null;
  const lobbyOverride = params.has('lobby') ? { lobbySec: Number(params.get('lobby')) } : {};
  session = createRoomSession({
    room: { ...room, ...lobbyOverride },
    config,
    rng: createRng(seed),
    wallet,
    names: botNames,
    colors: AVATAR_COLORS,
    me: { id: ME, name: 'Вы', avatar: ME_AVATAR },
    autoClaim: store.get('autoClaim', config.autoClaimDefault),
    speedUp,
  });
  const s = session;
  const lobbyState = () => ({ room: s.room, myCards: s.myCards, balance: wallet.balance });

  s.bus.on('lobby', () => {
    dropSfx();
    lastTickSec = -1;
    game?.destroy();
    game = null;
    showScreen('lobby');
    updateCoins();
    hallView.clearFeed();
    hallView.render(s.hall);
    lobbyView.render(lobbyState());
    tickLobby();
  });
  s.bus.on('hall', ({ hall, event }) => { hallView.render(hall, event.joined?.id); hallView.feed(event); });
  s.bus.on('my-cards', () => lobbyView.update(lobbyState()));
  s.bus.on('need-coins', ({ price }) => {
    banner.show('Не хватает монет', `Карточка здесь стоит ${fmt(price)}. Выберите комнату дешевле или загляните завтра за бонусом.`, 'bad', 3500);
  });
  s.bus.on('round', ({ round, roundBus, pool, paid }) => {
    roundPaid = paid;
    stopLobbyTick();
    updateCoins();
    showScreen('game');
    game = createGameScreen({ session: s, round, roundBus, pool, banner, toast, store, onCoins: updateCoins, meId: ME });
    dropSfx();
    sfx = attachRoundSfx({ session: s, round, roundBus, pool, meId: ME, sound, haptics });
    sound.play('gong');
    game.show();
  });

  s.setMyCards(store.get('cards', config.defaultCards));
  s.open();
}

$('playBtn').addEventListener('click', () => session?.startNow());
$('backBtn').addEventListener('click', showRooms);
$('againBtn').addEventListener('click', () => session?.backToLobby());

// ---------- Выйти из раунда в лобби (с предупреждением) ----------
// Раунд на паузу не ставим: в онлайне он идёт и без игрока.
function openExit() {
  if (session?.state !== 'playing') { session?.backToLobby(); return; } // итоги — выходим сразу
  $('exitText').innerHTML =
    `Раунд продолжится без вас. Билеты <b>−${fmt(roundPaid)}</b> не вернутся, ` +
    'ещё не разыгранные призы этого раунда вы не получите. Уже выигранное остаётся у вас.';
  $('exitAsk').classList.remove('hidden');
}
const closeExit = () => $('exitAsk').classList.add('hidden');
$('exitBtn').addEventListener('click', openExit);
$('exitStay').addEventListener('click', closeExit);
$('exitX').addEventListener('click', closeExit);
$('exitAsk').addEventListener('click', (e) => { if (e.target === $('exitAsk')) closeExit(); });
$('exitGo').addEventListener('click', () => { closeExit(); session?.backToLobby(); });

// ---------- «Как играть» ----------
// Пока открыто, таймер лобби стоит. В первый раз открывается само.
function openHelp() {
  session?.pauseLobby();
  $('help').classList.remove('hidden');
  $('help').scrollTop = 0;
  window.scrollTo(0, 0);
}
function closeHelp() {
  $('help').classList.add('hidden');
  store.set('helpSeen', true);
  session?.resumeLobby();
}
document.querySelectorAll('[data-help]').forEach((b) => b.addEventListener('click', openHelp));
$('helpClose').addEventListener('click', closeHelp);
$('helpX').addEventListener('click', closeHelp);
$('help').addEventListener('click', (e) => { if (e.target === $('help')) closeHelp(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (settingsPanel.isOpen) settingsPanel.close();
  else if (!$('exitAsk').classList.contains('hidden')) closeExit();
  else if (!$('help').classList.contains('hidden')) closeHelp();
  else if (!$('create').classList.contains('hidden')) roomForm.close();
});

// ---------- Старт ----------
$('versionLine').textContent = `версия ${VERSION}`;
showRooms();
const bonus = wallet.claimDaily(today());
if (bonus) {
  updateCoins(true);
  banner.show(`+${fmt(bonus)}`, 'Ежедневный бонус', '', 2500);
}
if (!store.get('helpSeen', false)) openHelp();

// Установка как приложение (PWA): офлайн-кэш. Во встроенных окнах (артефакт) не работает — и не нужно.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* недоступно */ }
}

// Для проверки из консоли.
window.__bingo = { get session() { return session; }, get round() { return session?.round; }, wallet, config, settings, sound };
