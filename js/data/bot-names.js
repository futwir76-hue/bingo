// Имена ботов в зале — по языку интерфейса.
// Пока выбора языка нет, язык берётся из настроек телефона (см. pickLang).
// Когда будет локализация — язык из настроек игры.

// Ники без языка — подмешиваются в любой зал.
const NICKS = [
  'Lucky_Lena', 'Kotik77', 'Nordic_Star', 'Fortuna', 'Rolling_O', 'BingoQueen',
  'N-38', 'B7_fan', 'Clover', 'Dauber', 'FreeSpace', 'Ball_Boy',
];

export const BOT_NAMES_BY_LANG = {
  ru: [
    'Марина', 'Олег', 'Светлана', 'Игорь', 'Наташа', 'Дмитрий', 'Ольга', 'Сергей',
    'Татьяна', 'Андрей', 'Ирина', 'Алексей', 'Елена', 'Виктор', 'Людмила', 'Павел',
    'Галина', 'Николай', 'Юлия', 'Михаил', 'Анна', 'Владимир', 'Вера', 'Роман',
    'Оксана', 'Артём', 'Лариса', 'Денис', 'Надежда', 'Евгений', 'Тамара', 'Максим',
    'Валентина', 'Кирилл', 'Нина', 'Григорий', 'Зоя', 'Степан', 'Лидия', 'Борис',
    'Бинго_Бабушка', 'Шарик', 'Везунчик', 'Ромашка', 'Пятница', 'Капитан',
    'Солнышко', 'МаркерМастер', 'Ловец_линий', 'Тихоня', 'Берёзка', 'Клевер', 'Ёжик', 'Дачник',
  ],
  uk: [
    'Олена', 'Тарас', 'Оксана', 'Богдан', 'Ірина', 'Микола', 'Наталія', 'Андрій',
    'Галина', 'Василь', 'Людмила', 'Олександр', 'Тетяна', 'Петро', 'Марія', 'Іван',
    'Ганна', 'Юрій', 'Світлана', 'Дмитро', 'Катерина', 'Степан', 'Надія', 'Віктор',
    'Леся', 'Остап', 'Зоряна', 'Мирослав', 'Христина', 'Ярослав', 'Соломія', 'Роман',
    'Вікторія', 'Сергій', 'Лариса', 'Максим', 'Уляна', 'Назар', 'Софія', 'Орест',
    'Бабуся_Бінго', 'Щасливчик', 'Соняшник', 'Калина', 'Козак', 'Вишенька', 'Їжачок', 'Лелека',
  ],
  fi: [
    'Sanna', 'Mikko', 'Aino', 'Juha', 'Leena', 'Timo', 'Kaisa', 'Pekka',
    'Anna-Liisa', 'Jari', 'Helmi', 'Ville', 'Riikka', 'Eero', 'Tuula', 'Matti',
    'Pirjo', 'Kari', 'Satu', 'Antti', 'Minna', 'Jukka', 'Marja', 'Heikki',
    'Elina', 'Petri', 'Kirsi', 'Janne', 'Sari', 'Markku', 'Outi', 'Tapio',
    'Hanna', 'Olli', 'Eveliina', 'Lauri', 'Tiina', 'Esa', 'Venla', 'Aleksi',
    'Bingomummo', 'Onnenpekka', 'Mökkeilijä', 'Revontuli', 'Pullamössö', 'Sisu', 'Kuksa', 'Hilla',
  ],
  en: [
    'Emma', 'James', 'Olivia', 'Michael', 'Sophie', 'David', 'Grace', 'Daniel',
    'Chloe', 'Thomas', 'Lucy', 'Robert', 'Emily', 'William', 'Hannah', 'Jack',
    'Mary', 'George', 'Alice', 'Harry', 'Ruby', 'Oliver', 'Megan', 'Charlie',
    'Ella', 'Sam', 'Lily', 'Ben', 'Amelia', 'Joe', 'Zoe', 'Peter',
    'Linda', 'Mark', 'Kate', 'Paul', 'Jessica', 'Tom', 'Nancy', 'Frank',
    'BingoGran', 'LuckyDuck', 'Daisy_Dabber', 'Captain', 'Sunshine', 'Hedgehog', 'Quiet_One', 'LineHunter',
  ],
};

export const LANGS = Object.keys(BOT_NAMES_BY_LANG);

// Язык по списку языков браузера (['ru-RU', 'fi', …]): первый знакомый, иначе английский.
export function pickLang(langs = []) {
  for (const l of langs) {
    const code = String(l || '').toLowerCase().split('-')[0];
    if (LANGS.includes(code)) return code;
  }
  return 'en';
}

// Имена для зала: имена языка + ники без языка.
export function botNamesFor(lang) {
  return [...(BOT_NAMES_BY_LANG[lang] || BOT_NAMES_BY_LANG.en), ...NICKS];
}

// По умолчанию (тесты, симуляция) — русский зал.
export const BOT_NAMES = botNamesFor('ru');

// Цвета аватарок (кружок с буквой).
export const AVATAR_COLORS = [
  '#3f6fb0', '#c0392b', '#3e8e55', '#e0a43a', '#8e5aa8', '#2c8c8c',
  '#b5523b', '#6b7d2e', '#a8456e', '#4b5fa0', '#c07a2c', '#5a7a8c',
];
