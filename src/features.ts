import type { SkyClockOptions, SkyClockTab, SkyLocation } from './types';

// Short labels leave room for up to four touch targets on narrow screens.
// The classic two-tab switcher keeps the host's existing locale pack.
const labels: Record<string, [string, string, string, string, string]> = {
  en: ['Sky', 'World', 'Calendar', 'Weather', 'Could not load. Try again'],
  ar: ['السماء', 'العالم', 'التقويم', 'الطقس', 'تعذّر التحميل. أعد المحاولة'],
  ur: ['آسمان', 'دنیا', 'کیلنڈر', 'موسم', 'لوڈ نہیں ہوا۔ دوبارہ کوشش کریں'],
  es: ['Cielo', 'Mundo', 'Calendario', 'Tiempo', 'Error al cargar. Reintentar'],
  pt: ['Céu', 'Mundo', 'Calendário', 'Tempo', 'Falha ao carregar. Tentar de novo'],
  fr: ['Ciel', 'Monde', 'Calendrier', 'Météo', 'Échec du chargement. Réessayer'],
  de: ['Himmel', 'Welt', 'Kalender', 'Wetter', 'Laden fehlgeschlagen. Erneut versuchen'],
  hi: ['आकाश', 'दुनिया', 'कैलेंडर', 'मौसम', 'लोड नहीं हुआ। फिर कोशिश करें'],
  bn: ['আকাশ', 'বিশ্ব', 'ক্যালেন্ডার', 'আবহাওয়া', 'লোড করা যায়নি। আবার চেষ্টা করুন'],
  tr: ['Gökyüzü', 'Dünya', 'Takvim', 'Hava', 'Yüklenemedi. Tekrar dene'],
  ja: ['空', '世界', 'カレンダー', '天気', '読み込み失敗。再試行'],
  zh: ['天空', '世界', '日历', '天气', '加载失败。重试'],
};

interface Context {
  host: HTMLElement;
  location: () => SkyLocation;
  locale: () => string;
  use12h: () => boolean;
  notify: (text: string) => void;
  preview: (date: Date) => void;
  changed: () => void;
  signal: AbortSignal;
}

export function features(options: SkyClockOptions, ctx: Context) {
  const tabs: SkyClockTab[] = ['sky'];
  if (options.worldClock !== false) tabs.push('world');
  if (options.calendar || options.planner) tabs.push('calendar');
  if (options.weather) tabs.push('weather');
  const copy = () => labels[ctx.locale().split('-')[0]!] ?? labels.en!;
  const names = () => {
    const [sky, world, calendar, weather] = copy();
    return { sky, world, calendar, weather };
  };

  let calendar: ReturnType<typeof import('./calendar').createCalendar> | undefined;
  let weather: ReturnType<typeof import('./weather').createWeather> | undefined;
  let loadingCalendar: Promise<void> | undefined;
  let loadingWeather: Promise<void> | undefined;
  let visible: HTMLElement | null = null;

  function loadCalendar() {
    return loadingCalendar ??= import('./calendar').then(({ createCalendar }) => {
      if (ctx.signal.aborted) return;
      calendar = createCalendar({
        ...ctx,
        storageKey: options.storagePrefix === null ? null
          : options.plannerKey || `${options.storagePrefix ?? 'skyclock'}:planner`,
        planner: !!options.planner, secondary: options.secondaryCalendar, feeds: options.calendarFeeds,
        weather: date => weather?.summary(date) ?? '',
      });
    }).catch(err => { loadingCalendar = undefined; throw err; });
  }
  function loadWeather() {
    return loadingWeather ??= import('./weather').then(({ createWeather }) => {
      if (ctx.signal.aborted || !options.weather) return;
      weather = createWeather({
        source: options.weather,
        location: ctx.location,
        locale: ctx.locale,
        signal: ctx.signal,
        changed() {
          if (ctx.signal.aborted) return;
          ctx.changed();
          calendar?.refresh?.();
        },
      });
      ctx.changed();
      calendar?.refresh?.();
    }).catch(err => { loadingWeather = undefined; throw err; });
  }

  // Restore reminders even with the popover closed. Other panels can wait until opened.
  if (options.planner) void loadCalendar().catch(() => ctx.notify(copy()[4]));
  if (options.weather && typeof options.weather === 'object' && 'current' in options.weather) {
    void loadWeather().catch(() => ctx.notify(copy()[4]));
  }

  function close() {
    visible = null;
    calendar?.close?.();
    weather?.close?.();
  }

  async function show(tab: SkyClockTab, panel: HTMLElement, date: Date | null) {
    close();
    if (tab !== 'calendar' && tab !== 'weather') return;
    visible = panel;
    panel.setAttribute('aria-busy', 'true');
    try {
      await (tab === 'calendar' ? loadCalendar() : loadWeather());
      if (ctx.signal.aborted || visible !== panel || panel.hidden) return;
      if (tab === 'calendar') calendar!.render(panel, date);
      else weather!.render(panel);
    } catch {
      if (ctx.signal.aborted || visible !== panel) return;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'sc-link-btn';
      retry.textContent = copy()[4];
      retry.onclick = () => void show(tab, panel, date);
      panel.replaceChildren(retry);
    } finally {
      panel.removeAttribute('aria-busy');
    }
  }

  return {
    tabs, names, close, show,
    refresh: () => weather?.refresh(),
    decorate: (stage: HTMLElement, date: Date) => weather?.decorate(stage, date),
  };
}
