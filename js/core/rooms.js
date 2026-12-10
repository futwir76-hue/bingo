// Комнаты: готовые и свои. Комната — простые данные (JSON), чтобы потом хранить на сервере.
//   { id, name, players, ticketPrice, speed, lobbySec, maxCards, lines, own }
//   players — участников вместе с игроком; остальные места занимают боты.
//   lines — какие линии считаются: { rows: true, cols, diags }. Ряды всегда; по умолчанию только ряды.

export const DEFAULT_ROOMS = [
  { id: 'beginner', name: 'Для новичков', players: 15, ticketPrice: 5, speed: 'slow', lobbySec: 20, maxCards: 4, lines: { rows: true, cols: false, diags: false } },
  { id: 'classic', name: 'Классика', players: 35, ticketPrice: 25, speed: 'normal', lobbySec: 20, maxCards: 4, lines: { rows: true, cols: false, diags: false } },
  { id: 'fast', name: 'Быстрый зал', players: 25, ticketPrice: 25, speed: 'fast', lobbySec: 10, maxCards: 4, lines: { rows: true, cols: true, diags: true } },
  { id: 'high', name: 'Большой банк', players: 50, ticketPrice: 100, speed: 'normal', lobbySec: 30, maxCards: 4, lines: { rows: true, cols: false, diags: false } },
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const nearest = (list, v) => list.reduce((best, x) => (Math.abs(x - v) < Math.abs(best - v) ? x : best), list[0]);

// Проверка и приведение настроек к допустимым (то же самое потом сделает сервер).
export function normalizeRoom(input, config, idMaker = () => `own-${Date.now().toString(36)}`) {
  const lim = config.rooms;
  const speedIds = config.speeds.map((s) => s.id);
  const name = String(input.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Моя комната';
  return {
    id: input.id || idMaker(),
    name,
    players: clamp(Math.round(Number(input.players) || 20), lim.players[0], lim.players[1]),
    ticketPrice: nearest(lim.prices, Number(input.ticketPrice) || 25),
    speed: speedIds.includes(input.speed) ? input.speed : config.defaultSpeed,
    lobbySec: nearest(lim.lobbySec, Number(input.lobbySec) || 20),
    maxCards: clamp(Math.round(Number(input.maxCards) || 4), 1, lim.maxCardsMax),
    lines: { rows: true, cols: !!input.lines?.cols, diags: !!input.lines?.diags }, // старые комнаты без поля — только ряды
    own: !!input.own,
  };
}

// Сколько ботов держать в зале комнаты: от ~70% до всех свободных мест.
export function hallLimits(room) {
  const max = Math.max(1, room.players - 1);
  return { minBots: Math.max(1, Math.ceil(max * 0.7)), maxBots: max };
}

// Примерный банк до старта (боты берут в среднем половину от максимума карточек).
export function estimateBank(room, config, myCards = 2) {
  const avgBot = (1 + room.maxCards) / 2;
  const cards = Math.round((room.players - 1) * avgBot) + myCards;
  return Math.round(cards * room.ticketPrice * (1 - config.economy.commission));
}

export function speedOf(room, config) {
  return config.speeds.find((s) => s.id === room.speed) || config.speeds[1];
}

// Сколько линий считается и короткий значок: «—» ряды, «|» колонки, «╳» диагонали.
export function linesInfo(room) {
  const l = room.lines || { rows: true };
  const count = 5 + (l.cols ? 5 : 0) + (l.diags ? 2 : 0);
  const icon = ['—', l.cols ? '|' : '', l.diags ? '╳' : ''].filter(Boolean).join(' ');
  const parts = ['ряды', l.cols && 'столбцы', l.diags && 'диагонали'].filter(Boolean);
  const text = parts.length === 1 ? 'только ряды' : parts.length === 3 ? 'все' : parts.join(' + ');
  return { count, icon, text };
}
