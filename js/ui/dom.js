// Маленький помощник для создания элементов.
export function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

export const $ = (id) => document.getElementById(id);
