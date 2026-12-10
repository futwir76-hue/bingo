// Звук и вибрация раунда: слушают события раунда и сессии. Логику игры не трогают.
// Боты сами не звучат — кроме их первого «БИНГО!» (успеть разделить) и выигрышей.
import { remainingFor } from '../core/prizes.js';

export function attachRoundSfx({ session, round, roundBus, pool, meId, sound, haptics }) {
  const offs = [];
  const on = (bus, type, fn) => offs.push(bus.on(type, fn));
  const me = round.player(meId);
  const fast = session.config.ballIntervalMs <= 2200;

  // «Остался 1» — когда на какой-то карточке до текущей ступени впервые осталась одна клетка.
  const minLeft = () => Math.min(...me.cards.map((st) => remainingFor(st, round.stage)));
  let lastMin = minLeft();

  on(roundBus, 'ball', ({ number }) => {
    sound.play('ball');
    // Номер — чуть позже «тука» шара; на быстрой скорости говорим быстрее.
    setTimeout(() => { if (round.status !== 'ended') sound.say(number, { rate: fast ? 1.25 : 1 }); }, 280);
  });

  on(roundBus, 'cell-marked', ({ playerId }) => {
    if (playerId !== meId) return;
    sound.play('mark');
    haptics.buzz('mark');
    const m = minLeft();
    if (m === 1 && lastMin > 1) sound.play('oneLeft');
    lastMin = m;
  });

  on(roundBus, 'mark-rejected', ({ playerId, reason }) => {
    if (playerId !== meId) return;
    if (reason === 'expired') { sound.play('burned'); haptics.buzz('error'); }
    else { sound.play('reject'); haptics.buzz('other'); }
  });

  on(roundBus, 'claim-false', ({ playerId }) => {
    if (playerId !== meId) return;
    sound.play('error');
    haptics.buzz('error');
  });

  on(roundBus, 'stage-claimed', ({ playerId, first }) => {
    if (playerId === meId) { sound.play('myBingo'); haptics.buzz('bingo'); }
    else if (first && !round.hasClaimed(meId)) { sound.play('otherBingo'); haptics.buzz('other'); }
  });

  on(roundBus, 'stage-change', () => { lastMin = minLeft(); });

  on(session.bus, 'payout', ({ stage, each, mine }) => {
    if (mine) {
      // Свои фанфары уже звучали на «БИНГО!» — звон монет чуть позже.
      setTimeout(() => {
        if (stage.blackout) sound.play('blackout');
        else sound.play('win', { share: pool.net ? each / pool.net : 0 });
      }, 150);
      haptics.buzz('bingo');
    } else {
      sound.play('otherWin');
    }
  });

  return {
    detach() {
      offs.forEach((off) => off());
      sound.stopVoice();
    },
  };
}
