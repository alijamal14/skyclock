import { CURATED_CITIES } from './cities';
import { offsetLabel, timeIn, possibleTimes } from './calendar-time';
import { iconSvg } from './icons';
import type { calendarCopy } from './calendar-copy';

export function bindPickers(
  input: HTMLInputElement,
  zone: HTMLSelectElement,
  locale: string,
  twelve: boolean,
  words: ReturnType<typeof calendarCopy>,
  day: () => string,
  now: string,
) {
  const host = input.closest<HTMLElement>('.sc-cal-controls')!;
  let disposed = false;
  let destroy = () => {};
  // Preserve the native control until the enhancement has loaded successfully.
  if (typeof ResizeObserver !== 'undefined')
    void import('tom-select/base')
      .then(({ default: TomSelect }) => {
        if (disposed || !zone.isConnected) return;
        const picker = new TomSelect(zone, {
          maxItems: 1,
          maxOptions: 60,
          allowEmptyOption: false,
          create: false,
          searchField: ['text', 'offset', 'alias'],
          closeAfterSelect: true,
          render: {
            option: (item: Record<string, string>, esc: (s: string) => string) =>
              `<div>${esc(item.text!)} <small>${esc(item.offset || '')}</small></div>`,
            no_results: () => `<div>${words.none}</div>`,
          },
          onDropdownOpen(this: InstanceType<typeof TomSelect>) {
            const date = Date.parse(day() + 'T' + (input.value || '12:00') + ':00Z');
            if (!Number.isFinite(date)) return;
            for (const [name, opt] of Object.entries(this.options)) {
              const times = possibleTimes(day(), input.value || '12:00', name);
              opt.offset = times.length ? times.map((at) => offsetLabel(at, name)).join(' / ') : '—';
              opt.alias =
                CURATED_CITIES.filter((c) => c.tz === name)
                  .map((c) => c.name)
                  .join(' ') +
                ' ' +
                name;
            }
            this.clearCache();
            this.lastQuery = null;
            this.refreshOptions(false);
          },
        });
        picker.control_input.setAttribute(
          'aria-label',
          zone.parentElement!.firstChild?.textContent || words.calendar,
        );
        picker.control_input.addEventListener(
          'keydown',
          (e) => {
            if (e.key === 'Escape' && picker.isOpen) e.stopPropagation();
          },
          { capture: true },
        );
        destroy = () => picker.destroy();
      })
      .catch(() => {
        /* native select remains usable */
      });
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'sc-time-open';
  trigger.innerHTML = iconSvg('clock');
  trigger.setAttribute('aria-label', words.time);
  trigger.setAttribute('aria-expanded', 'false');
  input.parentElement!.after(trigger);
  const pad = (n: number) => String(n).padStart(2, '0');
  const editor = document.createElement('div');
  editor.className = 'sc-time-edit';
  editor.hidden = true;
  host.append(editor);
  const close = () => {
    editor.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus({ preventScroll: true });
  };
  trigger.onclick = () => {
    if (!editor.hidden) {
      close();
      return;
    }
    editor.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    editor.replaceChildren();
    const row = document.createElement('div');
    row.dir = 'ltr';
    editor.append(row);
    const parts = new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: 'numeric',
      hour12: true,
      timeZone: 'UTC',
    });
    const column = (name: string, values: string[]) => {
      const list = document.createElement('div');
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', name);
      row.append(list);
      const set = (index: number, focus = false) => {
        Array.from(list.children).forEach((el, i) => {
          el.setAttribute('aria-selected', String(i === index));
          (el as HTMLElement).tabIndex = i === index ? 0 : -1;
        });
        list.dataset.index = String(index);
        const item = list.children[index] as HTMLElement;
        list.scrollTop = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
        if (focus) item.focus({ preventScroll: true });
      };
      values.forEach((label, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.setAttribute('role', 'option');
        b.onclick = () => set(i, true);
        b.onkeydown = (e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            set((i + values.length + (e.key === 'ArrowDown' ? 1 : -1)) % values.length, true);
          }
        };
        list.append(b);
      });
      return { set, get: () => Number(list.dataset.index) };
    };
    const unit = (u: 'hour' | 'minute') =>
      new Intl.NumberFormat(locale, { style: 'unit', unit: u, unitDisplay: 'long' }).format(1);
    const h = column(
      unit('hour'),
      Array.from({ length: twelve ? 12 : 24 }, (_, i) => pad(twelve ? i + 1 : i)),
    );
    const m = column(
      unit('minute'),
      Array.from({ length: 60 }, (_, i) => pad(i)),
    );
    const ap = twelve
      ? column(
          words.time,
          [0, 12].map(
            (i) =>
              parts.formatToParts(new Date(Date.UTC(2020, 1, 1, i))).find((p) => p.type === 'dayPeriod')!
                .value,
          ),
        )
      : null;
    const init = (time: string) => {
      const hour = Number(time.slice(0, 2));
      h.set(twelve ? (hour + 11) % 12 : hour);
      m.set(Number(time.slice(3)));
      ap?.set(hour >= 12 ? 1 : 0);
    };
    init(input.value || '00:00');
    const action = (label: string, click: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = click;
      editor.append(b);
    };
    action(words.cancel, close);
    action(now, () => init(timeIn(new Date(), zone.value)));
    action(words.save, () => {
      input.value = pad(ap ? ((h.get() + 1) % 12) + 12 * ap.get() : h.get()) + ':' + pad(m.get());
      input.dispatchEvent(new Event('input', { bubbles: true }));
      close();
    });
    editor.querySelector<HTMLElement>('[aria-selected=true]')?.focus();
  };
  editor.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  return () => {
    disposed = true;
    destroy();
  };
}
