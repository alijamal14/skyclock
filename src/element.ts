import { mountSkyClock } from './skyclock';
import type {
  ClockFormat,
  ResolvedTheme,
  SkyClockAlign,
  SkyClockController,
  SkyClockDirection,
  SkyClockGlassTint,
  SkyClockLocaleCode,
  SkyClockOptions,
  SkyClockTab,
  SkyClockVariant,
  ThemeMode,
} from './types';

function parseBoolAttr(el: HTMLElement, name: string, fallback: boolean): boolean {
  if (!el.hasAttribute(name)) return fallback;
  const val = el.getAttribute(name);
  if (val === '' || val === 'true' || val === name) return true;
  if (val === 'false' || val === '0') return false;
  return fallback;
}

// Node can import the API during server rendering. Only a browser constructs the element.
const ElementBase = typeof HTMLElement === 'undefined' ? (class {} as typeof HTMLElement) : HTMLElement;

/**
 * `<sky-clock>` Custom Element wrapping `mountSkyClock`.
 *
 * Attributes:
 * - `variant="default | glass"`
 * - `tint="auto | clear | frost | obsidian | emerald | ocean | amethyst | amber | rose"`
 * - `surface-class="..."`
 * - `mode="system | light | dark | dynamic"`
 * - `storage-prefix="skyclock"` (or `"none"` to disable storage)
 * - `storage-key="..."`
 * - `align="auto | left | right"`
 * - `clock-format="12 | 24"`
 * - `manage-document="true | false"`
 * - `allow-geolocation="true | false"`
 * - `world-clock="true | false"`
 * - `calendar`, `planner`, `planner-key="..."`, `weather="open-meteo"`
 * - `world-map="true | false"`
 * - `locale="en | ur | ar | es | fr | de | pt | zh | ja | hi | tr | bn"`
 * - `dir="ltr | rtl | auto"`
 * - `default-cities="london-europe-london,new-york-america-new-york,tokyo-asia-tokyo"`
 */
export class SkyClockElement extends ElementBase {
  static observedAttributes = [
    'variant',
    'tint',
    'surface-class',
    'mode',
    'storage-prefix',
    'storage-key',
    'align',
    'clock-format',
    'manage-document',
    'allow-geolocation',
    'world-clock',
    'world-map',
    'calendar',
    'planner',
    'planner-key',
    'calendar-feeds',
    'secondary-calendar',
    'weather',
    'locale',
    'dir',
    'default-cities',
  ];

  private controller: SkyClockController | null = null;
  private customOptions: Partial<SkyClockOptions> = {};

  connectedCallback(): void {
    this.mount();
  }

  disconnectedCallback(): void {
    this.controller?.destroy();
    this.controller = null;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue || !this.isConnected) return;
    if (name === 'mode' && this.controller && newValue) {
      this.controller.setMode(newValue as ThemeMode, { animate: true });
      return;
    }
    if ((name === 'locale' || name === 'dir') && this.controller) {
      const opts = this.buildOptions();
      this.controller.setLocale?.(opts.locale, opts.dir);
      return;
    }
    this.mount();
  }

  /** Programmatically set rich JS options (such as `follow` or `onThemeChange`). */
  set options(opts: Partial<SkyClockOptions>) {
    this.customOptions = opts || {};
    if (this.isConnected) this.mount();
  }

  get options(): Partial<SkyClockOptions> {
    return this.customOptions;
  }

  getMode(): ThemeMode | null {
    return this.controller?.getMode() ?? null;
  }

  getResolvedTheme(): ResolvedTheme | null {
    return this.controller?.getResolvedTheme() ?? null;
  }

  setMode(mode: ThemeMode, opts?: { animate?: boolean }): void {
    this.controller?.setMode(mode, opts);
  }

  getClockFormat(): ClockFormat | null {
    return this.controller?.getClockFormat() ?? null;
  }

  setClockFormat(format: ClockFormat): void {
    this.controller?.setClockFormat(format);
  }

  open(tab?: SkyClockTab): void {
    this.controller?.open(tab);
  }

  close(): void {
    this.controller?.close();
  }

  refresh(): void {
    this.controller?.refresh();
  }

  private buildOptions(): SkyClockOptions {
    const rawPrefix = this.getAttribute('storage-prefix');
    const storagePrefix = rawPrefix === 'none' || rawPrefix === 'false' ? null : (rawPrefix ?? undefined);
    const variant = (this.getAttribute('variant') as SkyClockVariant | null) ?? undefined;
    const tint = (this.getAttribute('tint') as SkyClockGlassTint | null) ?? undefined;
    const className = this.getAttribute('surface-class') ?? undefined;
    const align = (this.getAttribute('align') as SkyClockAlign | null) ?? undefined;
    const defaultMode = (this.getAttribute('mode') as ThemeMode | null) ?? undefined;
    const defaultClockFormat = (this.getAttribute('clock-format') as ClockFormat | null) ?? undefined;
    const storageKey = this.getAttribute('storage-key') ?? undefined;
    const locale = (this.getAttribute('locale') as SkyClockLocaleCode | null) ?? undefined;
    const dir = (this.getAttribute('dir') as SkyClockDirection | null) ?? undefined;
    const rawCities = this.getAttribute('default-cities');
    const defaultCities = rawCities
      ? rawCities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;

    return {
      storagePrefix,
      storageKey,
      variant,
      tint,
      className,
      align,
      defaultMode,
      defaultClockFormat,
      locale,
      dir,
      defaultCities,
      manageDocument: parseBoolAttr(this, 'manage-document', true),
      allowGeolocation: parseBoolAttr(this, 'allow-geolocation', true),
      worldClock: parseBoolAttr(this, 'world-clock', true),
      worldMap: parseBoolAttr(this, 'world-map', true),
      calendar: parseBoolAttr(this, 'calendar', false),
      planner: parseBoolAttr(this, 'planner', false),
      calendarFeeds: parseBoolAttr(this,'calendar-feeds',false),
      secondaryCalendar: (['persian','islamic-civil','hebrew','chinese'] as const).find(value=>value===this.getAttribute('secondary-calendar')),
      plannerKey: this.getAttribute('planner-key') || undefined,
      weather: this.getAttribute('weather') === 'open-meteo' ? 'open-meteo' : false,
      ...this.customOptions,
    };
  }

  private mount(): void {
    this.controller?.destroy();
    this.controller = mountSkyClock(this, this.buildOptions());
  }
}

export function defineSkyClock(tagName = 'sky-clock'): void {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get(tagName)) {
    customElements.define(tagName, SkyClockElement);
  }
}

defineSkyClock();
