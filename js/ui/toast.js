// Подсказка сверху: не закрывает карточки, можно замазывать дальше.
export function createToast(root) {
  let timer = null;
  function show(nodes, ms = 2000, kind = '') {
    clearTimeout(timer);
    root.className = `toast ${kind}`.trim();
    root.replaceChildren(...[].concat(nodes).map((n) => (typeof n === 'string' ? document.createTextNode(n) : n)));
    timer = setTimeout(hide, ms);
  }
  function hide() {
    clearTimeout(timer);
    root.className = 'toast hidden';
  }
  return { show, hide };
}
