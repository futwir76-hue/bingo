// Аватарка: цветной кружок с первой буквой имени.
import { el } from './dom.js';

export function avatarEl(avatar, size = '') {
  const a = el('span', `av ${size}`.trim(), avatar?.letter || '?');
  a.style.background = avatar?.color || '#6b4630';
  return a;
}

export const ME_AVATAR = { letter: 'Я', color: '#b9812c' };

// «Марина, Олег и ещё 3»
export function namesList(list, max = 3) {
  const names = list.slice(0, max).join(', ');
  return list.length > max ? `${names} и ещё ${list.length - max}` : names;
}
