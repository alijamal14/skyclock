import { getLocalePack, type SkyClockLocaleCode } from '../src/i18n';
import { siteCopy } from './languages';

export function browserLanguage(): SkyClockLocaleCode {
  for (const tag of navigator.languages || [navigator.language]) {
    const pack = getLocalePack(tag);
    if (pack) return pack.code;
  }
  return 'en';
}

const languages = Object.keys(siteCopy).map(code => getLocalePack(code)!);
const normalize = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');

function highlight(element: HTMLElement, label: string, query: string) {
  const offset = query ? normalize(label).indexOf(query) : -1;
  if (offset < 0) {
    element.textContent = label;
    return;
  }
  const match = document.createElement('mark');
  match.textContent = label.slice(offset, offset + query.length);
  element.replaceChildren(label.slice(0, offset), match, label.slice(offset + query.length));
}

/** Keep the native select as the source of truth and use its own UI on phones. */
export function enhanceLanguage(select: HTMLSelectElement) {
  const root = select.parentElement!;
  const site = select.id === 'site-language';
  const automatic = new Option('', 'auto');
  select.replaceChildren(automatic, ...languages.map(pack => {
    const option = new Option(pack.nativeName, pack.code);
    option.lang = pack.code;
    option.dir = pack.dir;
    return option;
  }));
  select.value = 'auto';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lang-trigger';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10" cy="10" r="8"/><ellipse cx="10" cy="10" rx="3.5" ry="8"/><path d="M2 10h16"/></svg>';
  const caption = document.createElement('bdi');
  button.append(caption);

  const menu = document.createElement('div');
  menu.className = 'lang-menu';
  menu.id = select.id + '-menu';
  menu.hidden = true;
  menu.setAttribute('role', 'dialog');
  button.setAttribute('aria-controls', menu.id);

  const search = document.createElement('input');
  search.type = 'search';
  search.autocomplete = 'off';
  search.spellcheck = false;
  search.setAttribute('role', 'combobox');
  search.setAttribute('aria-autocomplete', 'list');
  search.setAttribute('aria-expanded', 'true');
  const list = document.createElement('div');
  list.id = select.id + '-options';
  list.setAttribute('role', 'listbox');
  search.setAttribute('aria-controls', list.id);
  const empty = document.createElement('div');
  empty.setAttribute('role', 'status');
  menu.append(search, list, empty);
  root.append(button, menu);

  let index = 0;
  let listeners: AbortController | undefined;

  function close(restore = false) {
    listeners?.abort();
    listeners = undefined;
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restore) button.focus({ preventScroll: true });
  }

  const native = matchMedia('(pointer: coarse), (max-width: 600px)');
  function syncMode() {
    close();
    button.hidden = native.matches;
    select.tabIndex = native.matches ? 0 : -1;
    select.classList.toggle('lang-native-hidden', !native.matches);
    if (native.matches) select.removeAttribute('aria-hidden');
    else select.setAttribute('aria-hidden', 'true');
  }
  native.addEventListener('change', syncMode);
  syncMode();

  function activate(next: number) {
    list.children[index]?.classList.remove('active');
    const count = list.children.length;
    if (!count) {
      search.removeAttribute('aria-activedescendant');
      return;
    }
    index = (next + count) % count;
    const row = list.children[index]!;
    row.classList.add('active');
    search.setAttribute('aria-activedescendant', row.id);
    row.scrollIntoView({ block: 'nearest' });
  }

  function choose(code: string) {
    select.value = code;
    close(true);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function filter() {
    const query = normalize(search.value.trim());
    list.replaceChildren();
    let active = 0;
    for (const option of select.options) {
      const pack = getLocalePack(option.value);
      const fields = [option.value, option.text, pack?.name ?? ''];
      if (!fields.some(value => normalize(value).includes(query))) continue;
      const row = document.createElement('div');
      row.id = select.id + '-' + option.value;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(option.selected));
      const label = document.createElement('bdi');
      label.lang = option.lang || document.documentElement.lang;
      highlight(label, option.text, query);
      row.append(label);
      if (pack) {
        const detail = document.createElement('small');
        detail.dir = 'ltr';
        detail.lang = 'en';
        highlight(detail, pack.name === pack.nativeName ? pack.code.toUpperCase() : pack.name + ' · ' + pack.code.toUpperCase(), query);
        row.append(detail);
      }
      if (query ? query === option.value : option.selected) active = list.children.length;
      row.addEventListener('click', () => choose(option.value));
      list.append(row);
    }
    empty.hidden = !!list.children.length;
    activate(active);
  }

  function position() {
    const box = root.getBoundingClientRect();
    const below = window.innerHeight - box.bottom;
    const above = below < 340 && box.top > below;
    menu.style.insetBlockStart = above ? 'auto' : 'calc(100% + 6px)';
    menu.style.insetBlockEnd = above ? 'calc(100% + 6px)' : 'auto';
    menu.style.maxHeight = Math.max(100, (above ? box.top : below) - 16) + 'px';
    const x = document.dir === 'rtl' ? box.right - menu.offsetWidth : box.left;
    menu.style.left = Math.round(Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8)) - box.left) + 'px';
  }

  function open(initial = '') {
    listeners = new AbortController();
    const { signal } = listeners;
    button.setAttribute('aria-expanded', 'true');
    menu.hidden = false;
    position();
    search.value = initial;
    filter();
    search.focus({ preventScroll: true });
    document.addEventListener('pointerdown', e => {
      if (!root.contains(e.target as Node)) close();
    }, { signal });
    document.addEventListener('focusin', e => {
      if (!root.contains(e.target as Node)) close();
    }, { signal });
    window.addEventListener('resize', position, { signal });
    window.addEventListener('scroll', position, { signal, passive: true });
  }
  button.onclick = () => menu.hidden ? open() : close();
  button.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open();
    } else if (e.key.length === 1 && e.key !== ' ') {
      e.preventDefault();
      open(e.key);
    }
  };
  search.oninput = filter;
  search.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') activate(index + (e.key === 'ArrowDown' ? 1 : -1));
    else if (e.key === 'Enter') (list.children[index] as HTMLElement | undefined)?.click();
    else if (e.key === 'Escape') close(true);
    else if (e.key === 'Tab') { close(true); return; }
    else return;
    e.preventDefault();
  };

  return (language: SkyClockLocaleCode, selected: SkyClockLocaleCode) => {
    const words = siteCopy[language];
    const label = site ? words.language : words.widgetLanguage;
    const fallback = site ? browserLanguage() : language;
    const nativeName = getLocalePack(selected)!.nativeName;
    const labelAuto = site ? getLocalePack(language)!.messages.automatic : words.followSite;
    automatic.text = labelAuto + ' · ' + getLocalePack(fallback)!.nativeName;
    caption.textContent = site || select.value !== 'auto' ? nativeName : automatic.text;
    caption.lang = site || select.value !== 'auto' ? selected : language;
    button.setAttribute('aria-label', label + ' · ' + select.selectedOptions[0]!.text);
    for (const el of [select, menu, list]) el.setAttribute('aria-label', label);
    search.placeholder = words.searchLanguage;
    search.setAttribute('aria-label', words.searchLanguage);
    empty.textContent = words.noLanguages;
    if (!menu.hidden) filter();
  };
}
