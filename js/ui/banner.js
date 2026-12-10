// Всплывающий баннер.
export function createBanner({ root, titleEl, textEl }) {
  let hideTimer = null;
  function show(title, text = '', kind = '', ms = 2000) {
    clearTimeout(hideTimer);
    root.className = `banner ${kind}`;
    titleEl.textContent = title;
    textEl.textContent = text;
    // перезапуск анимации
    const box = root.firstElementChild;
    box.style.animation = 'none';
    void box.offsetWidth;
    box.style.animation = '';
    hideTimer = setTimeout(hide, ms);
  }
  function hide() {
    clearTimeout(hideTimer);
    root.className = 'banner hidden';
  }
  return { show, hide };
}
