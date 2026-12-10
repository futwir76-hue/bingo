// Все настройки игры в одном месте.
export const CONFIG = {
  // Шары
  ballIntervalMs: 3500,      // пауза между шарами
  firstBallDelayMs: 1200,    // пауза перед первым шаром
  lastBallsShown: 5,         // сколько последних шаров показывать
  drumEmptyGraceMs: 20000,   // после последнего шара — время домазать и заявить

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
    { id: 'line1', name: '1 линия', lines: 1 },
    { id: 'line2', name: '2 линии', lines: 2 },
    { id: 'line3', name: '3 линии', lines: 3 },
    { id: 'line4', name: '4 линии', lines: 4 },
    { id: 'blackout', name: 'Блэкаут', blackout: true },
  ],
};
