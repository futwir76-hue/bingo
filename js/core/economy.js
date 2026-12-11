// Банк раунда и призы. Чистая логика.

// Банк = все карточки зала × цена. Комиссия сгорает, остаток делится по долям ступеней.
// Последняя ступень (блэкаут) получает всё, что осталось после округлений.
export function computePool({ cards, ticketPrice, commission, stages }) {
  const bank = cards * ticketPrice;
  const fee = Math.round(bank * commission);
  const net = bank - fee;
  const prizes = {};
  let used = 0;
  stages.forEach((s, i) => {
    const v = i === stages.length - 1 ? net - used : Math.floor(net * s.share);
    prizes[s.id] = v;
    used += v;
  });
  return { cards, ticketPrice, bank, fee, net, prizes };
}

// Делёж приза поровну между игроками (не карточками: у игрока одна заявка на ступень). Остаток от деления (меньше числа победителей) сгорает.
export function splitPrize(amount, count) {
  if (count <= 0) return { each: 0, burned: amount };
  const each = Math.floor(amount / count);
  return { each, burned: amount - each * count };
}

// Сколько карточек может купить игрок при таком балансе.
export function affordableCards(balance, ticketPrice, maxCards) {
  return Math.max(0, Math.min(maxCards, Math.floor(balance / ticketPrice)));
}
