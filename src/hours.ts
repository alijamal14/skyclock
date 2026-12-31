export function bindHours(strip: HTMLElement, scroll: number, locale: string, focus: boolean) {
  const rail = strip.nextElementSibling as HTMLInputElement;
  const header = strip.previousElementSibling!;
  const [prev, next] = header.querySelectorAll<HTMLButtonElement>('[data-wx=prev],[data-wx=next]');
  const count = header.querySelector('span')!;
  const total = strip.children.length,
    direction = getComputedStyle(strip).direction === 'rtl' ? -1 : 1;
  const fmt = new Intl.NumberFormat(locale);
  let size = 1,
    step = 1,
    frame = 0,
    target: number | undefined;
  const index = () => Math.min(total - size, Math.round(Math.abs(strip.scrollLeft) / step));
  function sync() {
    const start = index();
    prev!.setAttribute('aria-disabled', String(!start));
    next!.setAttribute('aria-disabled', String(start + size >= total));
    rail.value = String(start);
    count.textContent = `${fmt.format(start + 1)}–${fmt.format(start + size)} / ${fmt.format(total)}`;
    rail.setAttribute('aria-valuetext', count.textContent);
  }
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    target = undefined;
    frame = 0;
    strip.style.scrollSnapType = '';
  }
  function go(i: number, instant = false) {
    stop();
    const to = Math.min(total - size, Math.max(0, i)),
      end = direction * to * step;
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      strip.scrollLeft = end;
      sync();
      return;
    }
    const from = strip.scrollLeft,
      start = performance.now();
    strip.style.scrollSnapType = 'none';
    target = to;
    function tick(now: number) {
      const remaining = Math.min(1, Math.max(0, 1 - (now - start) / 235));
      strip.scrollLeft = end + (from - end) * remaining ** 3;
      if (remaining) frame = requestAnimationFrame(tick);
      else {
        stop();
        sync();
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function resize() {
    const width = strip.clientWidth;
    if (!width) return;
    const old = index();
    size = Math.max(1, Math.min(total, 6, Math.floor((width + 4) / 65)));
    step = (width + 4) / size;
    strip.style.setProperty('--sc-hour-width', step - 4 + 'px');
    rail.hidden = prev!.hidden = next!.hidden = count.hidden = size === total;
    rail.max = String(total - size);
    rail.style.setProperty('--sc-handle', (width * size) / total + 'px');
    go(old, true);
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(strip);
  resize();
  strip.scrollLeft = scroll;
  sync();
  if (focus) rail.focus({ preventScroll: true });
  rail.oninput = () => go(+rail.value, true);
  prev!.addEventListener('click', () => go((target ?? index()) - size));
  next!.addEventListener('click', () => go((target ?? index()) + size));
  strip.onscroll = sync;
  strip.onpointerdown = stop;
  strip.onwheel = (e) => {
    stop();
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && strip.scrollWidth > strip.clientWidth) {
      const delta = e.deltaY * (e.deltaMode === 1 ? 32 : 1);
      const before = strip.scrollLeft;
      strip.scrollLeft += direction * delta;
      if (strip.scrollLeft !== before) e.preventDefault();
    }
  };
  strip.onkeydown = (e) => {
    const delta: Record<string, number> = {
      ArrowLeft: -direction,
      ArrowRight: direction,
      Home: -total,
      End: total,
      PageUp: -size,
      PageDown: size,
    };
    if (delta[e.key]) {
      e.preventDefault();
      go((target ?? index()) + delta[e.key]!);
    }
  };
  return () => {
    stop();
    observer?.disconnect();
  };
}
