import { CURATED_CITIES } from './cities';
import { offsetLabel, possibleTimes } from './calendar-time';
import { iconSvg } from './icons';
import type { calendarCopy } from './calendar-copy';

type Cleanup = () => void;

export function enhanceSelect(
  select: HTMLSelectElement,
  opts: { searchable?: boolean; label?: string } = {},
): Cleanup {
  let disposed = false;
  let destroy: Cleanup = () => {};
  if (typeof ResizeObserver === 'undefined') return destroy;
  void import('tom-select')
    .then(({ default: TomSelect }) => {
      if (disposed || !select.isConnected) return;
      const picker = new TomSelect(select, {
        maxItems: 1,
        allowEmptyOption: true,
        create: false,
        closeAfterSelect: true,
        controlInput: opts.searchable ? undefined : null,
        plugins: opts.searchable ? ['dropdown_input'] : [],
      });
      const inputEl = picker.control_input;
      if (inputEl && opts.label) inputEl.setAttribute('aria-label', opts.label);
      picker.wrapper.addEventListener(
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
  return () => {
    disposed = true;
    destroy();
  };
}

export function bindPickers(
  input: HTMLInputElement,
  zone: HTMLSelectElement,
  _locale: string,
  twelve: boolean,
  words: ReturnType<typeof calendarCopy>,
  day: () => string,
  _now: string,
): Cleanup {
  const host = input.closest<HTMLElement>('.sc-cal-controls')!;
  let disposed = false;
  let destroyZone: Cleanup = () => {};
  let destroyTime: Cleanup = () => {};

  if (typeof ResizeObserver !== 'undefined') {
    void import('tom-select')
      .then(({ default: TomSelect }) => {
        if (disposed || !zone.isConnected) return;
        const picker = new TomSelect(zone, {
          maxItems: 1,
          maxOptions: 60,
          allowEmptyOption: false,
          create: false,
          searchField: ['text', 'offset', 'alias'],
          closeAfterSelect: true,
          plugins: ['dropdown_input'],
          render: {
            option: (item: Record<string, string>, esc: (s: string) => string) =>
              `<div><span>${esc(item.text!)}</span><small>${esc(item.offset || '')}</small></div>`,
            no_results: () => `<div class="no-results">${words.none}</div>`,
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
        picker.wrapper.addEventListener(
          'keydown',
          (e) => {
            if (e.key === 'Escape' && picker.isOpen) e.stopPropagation();
          },
          { capture: true },
        );
        destroyZone = () => picker.destroy();
      })
      .catch(() => {
        /* native select remains usable */
      });
  }

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'sc-time-open';
  trigger.innerHTML = iconSvg('clock');
  trigger.setAttribute('aria-label', words.time);
  trigger.setAttribute('aria-expanded', 'false');
  input.parentElement!.after(trigger);

  if (typeof ResizeObserver !== 'undefined') {
    void import('flatpickr')
      .then(({ default: flatpickr }) => {
        if (disposed || !input.isConnected) return;
        const fp = flatpickr(input, {
          enableTime: true,
          noCalendar: true,
          allowInput: true,
          dateFormat: 'H:i',
          time_24hr: !twelve,
          defaultDate: input.value || '12:00',
          appendTo: host,
          clickOpens: false,
          disableMobile: true,
          onOpen: () => {
            trigger.setAttribute('aria-expanded', 'true');
            if (input.value) fp.setDate(input.value, false, 'H:i');
          },
          onClose: () => {
            trigger.setAttribute('aria-expanded', 'false');
          },
          onChange: (_dates, str) => {
            if (str && input.value !== str) {
              input.value = str;
              input.dispatchEvent(new Event('input', { bubbles: true }));
            }
          },
        });
        fp.calendarContainer.addEventListener(
          'keydown',
          (e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              fp.close();
              trigger.focus({ preventScroll: true });
            }
          },
          { capture: true },
        );
        trigger.onclick = () => fp.toggle();
        destroyTime = () => fp.destroy();
      })
      .catch(() => {
        trigger.onclick = () => input.showPicker?.();
      });
  } else {
    trigger.onclick = () => input.showPicker?.();
  }

  return () => {
    disposed = true;
    destroyZone();
    destroyTime();
  };
}
