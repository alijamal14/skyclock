import { escHtml } from './icons';

/**
 * Rolling odometer digits: each character sits inside a clipped inline slot;
 * changed characters slide out while new characters slide in smoothly.
 */
export function rollText(el: HTMLElement | null, value: string, reduceMotion: boolean): void {
  if (!el) return;
  const prev = el.dataset.v;
  if (prev === value) return;
  el.dataset.v = value;

  if (!el.dataset.odo) {
    el.dataset.odo = '1';
    el.classList.add('sc-odo');
    el.addEventListener('animationend', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.classList.contains('sc-o')) target.remove();
    });
  }

  if (prev == null || prev.length !== value.length || reduceMotion) {
    el.innerHTML = [...value]
      .map((ch) => `<span${ch === ':' ? ' class="sc-c"' : ''}><i>${escHtml(ch)}</i></span>`)
      .join('');
    return;
  }

  [...value].forEach((ch, i) => {
    const slot = el.children[i] as HTMLElement | undefined;
    if (slot && prev[i] !== ch) {
      slot.innerHTML = `<i class="sc-o" aria-hidden="true">${escHtml(prev[i])}</i><i class="sc-n">${escHtml(ch)}</i>`;
    }
  });
}
