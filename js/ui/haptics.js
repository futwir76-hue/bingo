// Вибрация (работает на Android; на iPhone браузер её не даёт — тогда просто ничего).
export const PATTERNS = {
  mark: 15,                         // отметка — короткий тык
  error: [40, 60, 40],              // ошибка — двойная
  bingo: [80, 40, 80, 40, 220],     // своё «БИНГО!» / выигрыш — длинная с узором
  other: 20,                        // чужое «БИНГО!» — лёгкая
};

export const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export function createHaptics({ settings }) {
  return {
    buzz(name) {
      if (!settings.get().vibrate || !canVibrate()) return;
      try { navigator.vibrate(PATTERNS[name] ?? 10); } catch { /* нет */ }
    },
  };
}
