// Всплывающий баннер по центру (для своих событий и выигрыша ступени).
export function createBanner({ root, titleEl, textEl }) {
  let hideTimer = null;
  const box = root.firstElementChild;
  const avatarsEl = document.createElement('div');
  avatarsEl.className = 'banner-avatars';
  box.append(avatarsEl);

  function show(title, text = '', kind = '', ms = 2000, avatars = []) {
    clearTimeout(hideTimer);
    root.className = `banner ${kind}`;
    titleEl.textContent = title;
    textEl.textContent = text;
    avatarsEl.replaceChildren(...avatars);
    box.style.animation = 'none';
    void box.offsetWidth; // перезапуск анимации
    box.style.animation = '';
    hideTimer = setTimeout(hide, ms);
  }
  function hide() {
    clearTimeout(hideTimer);
    root.className = 'banner hidden';
  }
  return { show, hide };
}
