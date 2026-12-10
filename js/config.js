// Все настройки игры в одном месте.
export const CONFIG = {
  // Шары
  ballIntervalMs: 3500,      // пауза между шарами (берётся из выбранной скорости)
  firstBallDelayMs: 1200,    // пауза перед первым шаром
  speeds: [
    { id: 'slow', name: 'Медленно', ballIntervalMs: 5000 },
    { id: 'normal', name: 'Обычно', ballIntervalMs: 3500 },
    { id: 'fast', name: 'Быстро', ballIntervalMs: 2000 },
  ],
  defaultSpeed: 'normal',

  // Проспал число: замазать можно, пока после него вышло меньше N шаров.
  markWindowBalls: 5,
  lastBallsShown: 4,         // в ленте текущий + 4 предыдущих = те, что ещё можно замазать
  drumEmptyGraceMs: 20000,   // после последнего шара — время домазать и заявить

  // Лобби и зал
  lobbyMs: 20000,            // таймер до старта раунда
  hall: {
    minBots: 15,
    maxBots: 50,
    replaceShare: 0.3,       // какая доля ботов меняется между раундами
    lobbyChurnMs: 2500,      // как часто в лобби кто-то заходит/выходит
  },

  // Боты
  bots: {
    minCards: 1,
    maxCards: 4,
    markDelayMs: [1000, 3000],   // через сколько бот замазывает число
    claimDelayMs: [1000, 3000],  // через сколько бот жмёт «БИНГО!»
    missChance: 0.02,            // шанс проспать шар (на всех своих карточках); подобрано симуляцией окупаемости
  },

  // Карточки
  minCards: 1,
  maxCards: 4,
  defaultCards: 2,

  // «БИНГО!»
  claimWindowMs: 3000,       // окно, в которое можно разделить приз
  falseClaimLockMs: 5000,    // блокировка кнопки за ложное «БИНГО!»
  stagePauseMs: 2500,        // пауза после выигрыша ступени
  autoClaimDefault: false,   // авто-заявка по умолчанию

  // Лесенка призов (по каждой карточке отдельно)
  stages: [
    // share — доля банка (после комиссии), которую получает ступень
    { id: 'line1', name: '1 линия', lines: 1, share: 0.03 },
    { id: 'line2', name: '2 линии', lines: 2, share: 0.05 },
    { id: 'line3', name: '3 линии', lines: 3, share: 0.07 },
    { id: 'line4', name: '4 линии', lines: 4, share: 0.10 },
    { id: 'blackout', name: 'Блэкаут', blackout: true, share: 0.75 },
  ],

  // Монетки (только игровые, без реальных денег)
  economy: {
    startCoins: 500,         // новичку
    dailyBonus: 100,         // каждый день при входе
    commission: 0.10,        // доля банка, которая сгорает
  },

  // Комнаты: пределы настроек при создании своей комнаты
  rooms: {
    players: [5, 50],                    // участников вместе с игроком
    prices: [5, 10, 25, 50, 100, 250],   // цена карточки
    lobbySec: [10, 20, 30, 60],          // таймер лобби
    maxCardsMax: 4,
    maxOwnRooms: 10,
  },
};
