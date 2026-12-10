// Настройки игрока: звук, громкость, звуковая тема, озвучка номеров, вибрация.
// Хранятся в localStorage (bingo75.settings). По умолчанию всё включено.
// Окошко настроек одно на все экраны, открывается кнопкой ⚙.
import { el } from './dom.js';

export const THEMES = [
  { id: 'classic', name: 'Классика' },
  { id: 'soft', name: 'Мягкая' },
  { id: 'arcade', name: 'Аркада' },
];

export const DEFAULT_SETTINGS = { sound: true, volume: 0.8, theme: 'classic', voice: true, vibrate: true };

// Привести сохранённое к допустимому (старое, битое или неполное — не страшно).
export function normalizeSettings(s) {
  const d = DEFAULT_SETTINGS;
  const v = Number(s?.volume);
  return {
    sound: typeof s?.sound === 'boolean' ? s.sound : d.sound,
    volume: Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d.volume,
    theme: THEMES.some((t) => t.id === s?.theme) ? s.theme : d.theme,
    voice: typeof s?.voice === 'boolean' ? s.voice : d.voice,
    vibrate: typeof s?.vibrate === 'boolean' ? s.vibrate : d.vibrate,
  };
}

export function createSettings(store) {
  let s = normalizeSettings(store.get('settings', null));
  const listeners = new Set();
  return {
    get: () => s,
    set(patch) {
      s = normalizeSettings({ ...s, ...patch });
      store.set('settings', s);
      listeners.forEach((fn) => fn(s, patch));
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

// Окошко настроек. els: root, x, sound, volume, volumeRow, theme, voice, vibrate, vibrateNote.
// onPreview(kind) — проиграть пример (тема, громкость), onOpen/onClose — для пауз.
export function createSettingsPanel({ els, settings, canVibrate, onPreview }) {
  const themeButtons = THEMES.map((t) => {
    const b = el('button', '', t.name);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.addEventListener('click', () => { settings.set({ theme: t.id }); onPreview?.('theme'); });
    return [t.id, b];
  });
  els.theme.replaceChildren(...themeButtons.map(([, b]) => b));

  els.sound.addEventListener('change', () => { settings.set({ sound: els.sound.checked }); if (els.sound.checked) onPreview?.('sound'); });
  els.volume.addEventListener('input', () => settings.set({ volume: Number(els.volume.value) / 100 }));
  els.volume.addEventListener('change', () => onPreview?.('volume'));
  els.voice.addEventListener('change', () => { settings.set({ voice: els.voice.checked }); if (els.voice.checked) onPreview?.('voice'); });
  els.vibrate.addEventListener('change', () => { settings.set({ vibrate: els.vibrate.checked }); if (els.vibrate.checked) onPreview?.('vibrate'); });

  if (!canVibrate) {
    els.vibrate.disabled = true;
    els.vibrateNote.textContent = 'На этом устройстве вибрации нет (на iPhone браузер её не даёт).';
  }

  function refresh() {
    const s = settings.get();
    els.sound.checked = s.sound;
    els.volume.value = String(Math.round(s.volume * 100));
    els.volumeOut.textContent = `${Math.round(s.volume * 100)}%`;
    els.root.classList.toggle('muted', !s.sound);
    themeButtons.forEach(([id, b]) => b.setAttribute('aria-checked', String(id === s.theme)));
    els.voice.checked = s.voice;
    els.vibrate.checked = s.vibrate && canVibrate;
  }
  settings.onChange(refresh);

  const close = () => els.root.classList.add('hidden');
  els.x.addEventListener('click', close);
  els.root.addEventListener('click', (e) => { if (e.target === els.root) close(); });

  return {
    open() { refresh(); els.root.classList.remove('hidden'); },
    close,
    get isOpen() { return !els.root.classList.contains('hidden'); },
  };
}
