// Звуки игры — кодом (Web Audio), без файлов. Озвучка номеров — синтез речи браузера (по-английски).
// Звуковая тема = набор параметров синтеза; события («шар», «отметка», «БИНГО!»…) одни для всех тем.
// Звук включается после первого нажатия на экран (так требуют браузеры).
import { letterFor } from '../core/cards.js';

// Параметры тем. wave — основной тембр, lead — фанфары, pitch — общий сдвиг высоты,
// gain — громкость темы, cut — фильтр (мягче/ярче), noiseCut — «шуршание» барабана, chip — 8-бит.
export const THEME_PARAMS = {
  classic: { wave: 'triangle', lead: 'sawtooth', pitch: 1, gain: 0.9, cut: 2600, noiseCut: 1800, chip: false },
  soft: { wave: 'sine', lead: 'triangle', pitch: 0.8, gain: 0.7, cut: 1300, noiseCut: 900, chip: false },
  arcade: { wave: 'square', lead: 'square', pitch: 1.25, gain: 0.45, cut: 7000, noiseCut: 4000, chip: true },
};

// Сколько «монет» звенит за выигрыш: больше приз (доля банка) — дольше звон.
export function coinClinks(share) {
  const s = Math.min(1, Math.max(0, Number(share) || 0));
  return Math.round(4 + Math.sqrt(s) * 16);
}

const NOTE = { C4: 262, E4: 330, G4: 392, C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047, E6: 1319 };

export function createSound({ settings }) {
  let ctx = null;
  let master = null;
  let noiseBuf = null;

  // Ленивое создание: только после жеста пользователя.
  function ensure() {
    if (ctx) return ctx.state === 'running' ? ctx : null;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.connect(ctx.destination);
      master = ctx.createGain();
      master.connect(comp);
      applyVolume();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; return null; }
    return ctx.state === 'running' ? ctx : null;
  }

  function unlock() {
    ensure();
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function theme() { return THEME_PARAMS[settings.get().theme] || THEME_PARAMS.classic; }

  function applyVolume() {
    if (!master) return;
    const s = settings.get();
    master.gain.value = s.sound ? s.volume * theme().gain : 0;
  }
  settings.onChange(applyVolume);

  // --- Кирпичики ---
  function tone(freq, at, dur, { type, gain = 0.3, attack = 0.005, slideTo, cut } = {}) {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type || theme().wave;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cut || theme().cut;
    o.connect(f); f.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(at, dur, { gain = 0.2, type = 'bandpass', freq, to, q = 1 } = {}) {
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq || theme().noiseCut, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  const P = () => theme().pitch;

  // --- Рецепты событий ---
  const recipes = {
    // Барабан шуршит, шар «тук».
    ball() {
      const th = theme();
      if (th.chip) {
        [0, 0.05, 0.1].forEach((t, k) => tone(330 * P() * (1 + k * 0.5), t, 0.05, { gain: 0.15 }));
        return;
      }
      noise(0, 0.28, { gain: 0.12, freq: th.noiseCut, q: 0.8 });
      tone(150 * P(), 0.24, 0.14, { slideTo: 70 * P(), gain: 0.45, type: 'sine' });
    },
    // «Шлёп» маркера; высота слегка меняется.
    mark() {
      const r = 0.9 + Math.random() * 0.25;
      if (theme().chip) { tone(660 * r, 0, 0.06, { slideTo: 990 * r, gain: 0.18 }); return; }
      tone(520 * P() * r, 0, 0.09, { slideTo: 180 * P() * r, gain: 0.35, type: 'sine' });
      noise(0, 0.05, { gain: 0.05, freq: 2500 * r, q: 2 });
    },
    // До ступени осталась одна клетка.
    oneLeft() {
      tone(NOTE.A5 * P(), 0, 0.08, { gain: 0.2 });
      tone(NOTE.E6 * P() * 0.9, 0.1, 0.12, { gain: 0.2 });
    },
    // Своё «БИНГО!» — фанфары.
    myBingo() {
      const lead = theme().lead;
      [NOTE.C5, NOTE.E5, NOTE.G5].forEach((f, k) => tone(f * P(), k * 0.1, 0.12, { type: lead, gain: 0.22 }));
      tone(NOTE.C6 * P(), 0.3, 0.45, { type: lead, gain: 0.25 });
      tone(NOTE.G5 * P(), 0.3, 0.45, { type: lead, gain: 0.12 });
    },
    // Чужое «БИНГО!» — «динь» (успеть разделить за 3 с).
    otherBingo() {
      tone(NOTE.E6 * P(), 0, 0.7, { type: theme().chip ? 'square' : 'sine', gain: 0.22 });
      tone(NOTE.E6 * 1.5 * P(), 0, 0.35, { type: 'sine', gain: 0.07 });
    },
    // Выигрыш — звон монет; share — доля банка.
    win({ share = 0.05 } = {}) {
      const n = coinClinks(share);
      for (let k = 0; k < n; k++) {
        const t = k * 0.065 + Math.random() * 0.02;
        const f = (2000 + Math.random() * 1400) * (theme().chip ? 0.6 : 1);
        tone(f, t, 0.08, { type: theme().chip ? 'square' : 'sine', gain: 0.12 });
        tone(f * 1.48, t + 0.01, 0.05, { type: 'sine', gain: 0.05 });
      }
    },
    // Блэкаут — большие фанфары + монеты.
    blackout() {
      const lead = theme().lead;
      const seq = [NOTE.G4, NOTE.C5, NOTE.E5, NOTE.G5, NOTE.E5, NOTE.G5];
      seq.forEach((f, k) => tone(f * P(), k * 0.11, 0.13, { type: lead, gain: 0.2 }));
      [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f) => tone(f * P(), 0.7, 1.1, { type: lead, gain: 0.13 }));
      for (let k = 0; k < 18; k++) tone(2200 + Math.random() * 1200, 0.8 + k * 0.06, 0.08, { type: 'sine', gain: 0.08 });
    },
    // Чужой выигрыш — тихий перезвон.
    otherWin() {
      tone(NOTE.G5 * P(), 0, 0.2, { type: 'sine', gain: 0.08 });
      tone(NOTE.C6 * P(), 0.12, 0.3, { type: 'sine', gain: 0.08 });
    },
    // Ошибка — «бзз».
    error() {
      tone(110, 0, 0.28, { type: 'sawtooth', gain: 0.18, cut: 900 });
      tone(117, 0, 0.28, { type: 'sawtooth', gain: 0.14, cut: 900 });
    },
    // Нельзя замазать (ещё не выпало) — короткий глухой «тук».
    reject() { tone(180, 0, 0.08, { type: 'sine', gain: 0.2, slideTo: 120 }); },
    // Число сгорело — «пшш».
    burned() { noise(0, 0.35, { gain: 0.14, type: 'highpass', freq: 5000, to: 1200, q: 0.5 }); },
    // Лобби: тиканье последних секунд; last — последняя.
    tick({ last = false } = {}) {
      tone((last ? 1400 : 1000) * P(), 0, 0.04, { type: theme().chip ? 'square' : 'triangle', gain: 0.16 });
    },
    // Старт раунда — гонг.
    gong() {
      if (theme().chip) { [523, 659, 784, 1047].forEach((f, k) => tone(f, k * 0.07, 0.12, { gain: 0.15 })); return; }
      const b = 110 * P();
      [[1, 0.35], [2.76, 0.12], [5.4, 0.06], [1.5, 0.1]].forEach(([m, g]) => tone(b * m, 0, 1.6, { type: 'sine', gain: g, attack: 0.01 }));
    },
  };

  function play(name, opts) {
    if (!settings.get().sound) return;
    if (!ensure()) return;
    try { recipes[name]?.(opts); } catch { /* звук не критичен */ }
  }

  // --- Озвучка номера по-английски: «B seven». Прошлая фраза обрывается. ---
  let voice = null;
  function pickVoice() {
    const vs = globalThis.speechSynthesis?.getVoices?.() || [];
    voice = vs.find((v) => /^en(-|_)?US/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null;
  }
  if (globalThis.speechSynthesis) {
    pickVoice();
    globalThis.speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
  }

  function say(number, { rate = 1 } = {}) {
    const s = settings.get();
    const synth = globalThis.speechSynthesis;
    if (!s.voice || !synth || typeof SpeechSynthesisUtterance === 'undefined') return;
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(`${letterFor(number)}, ${number}`);
      u.lang = 'en-US';
      if (voice) u.voice = voice;
      u.rate = rate;
      u.volume = s.sound ? Math.max(0.3, s.volume) : s.volume;
      synth.speak(u);
    } catch { /* озвучка не критична */ }
  }

  function stopVoice() { try { globalThis.speechSynthesis?.cancel(); } catch { /* нет */ } }

  return { play, say, stopVoice, unlock };
}
