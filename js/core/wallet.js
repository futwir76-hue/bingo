// Кошелёк игрока: баланс, ежедневный бонус, статистика.
// Хранение передаётся снаружи (load/save) — в браузере это localStorage, потом сервер.
export function createWallet({ load, save, config }) {
  const eco = config.economy;
  const fresh = () => ({
    balance: eco.startCoins,
    lastDaily: null,
    stats: { rounds: 0, prizes: 0, won: 0, spent: 0, best: 0 },
  });
  let st = load() || fresh();
  if (typeof st.balance !== 'number' || !Number.isFinite(st.balance)) st = fresh();
  st.stats = { ...fresh().stats, ...(st.stats || {}) };
  const commit = () => save(st);

  return {
    get balance() { return st.balance; },
    get stats() { return { ...st.stats }; },
    get lastDaily() { return st.lastDaily; },

    canPay: (amount) => amount <= st.balance,

    charge(amount) {
      if (amount <= 0 || amount > st.balance) return false;
      st.balance -= amount;
      st.stats.spent += amount;
      commit();
      return true;
    },

    credit(amount) {
      if (amount <= 0) return;
      st.balance += amount;
      st.stats.won += amount;
      st.stats.prizes += 1;
      if (amount > st.stats.best) st.stats.best = amount;
      commit();
    },

    countRound() { st.stats.rounds += 1; commit(); },

    // Бонус раз в день. today — местная дата 'YYYY-MM-DD'. Возвращает начисленное или 0.
    claimDaily(today) {
      if (st.lastDaily === today) return 0;
      const first = st.lastDaily === null;
      st.lastDaily = today;
      if (first) { commit(); return 0; } // в первый день уже есть стартовые монеты
      st.balance += eco.dailyBonus;
      commit();
      return eco.dailyBonus;
    },
  };
}
