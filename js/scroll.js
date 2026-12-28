// Smooth scrolling: wheel steps run together into one glide, and links in the page travel at a calm speed.
// Touch, keyboard and scrollbar keep the browser's own behaviour.
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const end = () => document.documentElement.scrollHeight - innerHeight;
const put = y => scrollTo({ top: y, behavior: 'instant' });

export function smoothScroll(calm) {
  let id = 0, at = 0, goal = 0;
  const stop = () => { cancelAnimationFrame(id); id = 0; };

  addEventListener('wheel', e => {
    const sideways = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (calm.matches || e.ctrlKey || sideways || visualViewport?.scale > 1 || document.body.classList.contains('menu-open')) return;
    e.preventDefault();
    if (!id || goal === null) { stop(); at = goal = scrollY; }
    goal = clamp(goal + e.deltaY * [1, 32, innerHeight][e.deltaMode], 0, end());
    if (id) return;
    let before = performance.now();
    id = requestAnimationFrame(function glide(time) {
      if (Math.abs(scrollY - at) > 2) return stop();        // something else moved the page
      const passed = Math.max(0, time - before); before = time;   // a frame can be stamped before the wheel event
      at += (goal - at) * (1 - Math.exp(-passed / 110));
      if (Math.abs(goal - at) < .5) { put(goal); return stop(); }
      put(at);
      id = requestAnimationFrame(glide);
    });
  }, { passive: false });

  addEventListener('click', e => {
    const link = e.target.closest?.('a[href^="#"]:not(.skip)'), section = link && document.querySelector(link.hash);
    if (!section || calm.matches || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); stop();
    const from = scrollY, gap = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const to = clamp(section.getBoundingClientRect().top + from - gap, 0, end()), start = performance.now();
    const time = clamp(Math.abs(to - from) * .3, 700, 2200);
    goal = null;
    id = requestAnimationFrame(function travel(now) {
      const k = clamp((now - start) / time, 0, 1);
      put(from + (to - from) * (k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2));
      if (k < 1) { id = requestAnimationFrame(travel); return; }
      stop(); location.hash = link.hash;                    // keeps the address, Back and Tab order right
    });
  });

  for (const type of ['pointerdown', 'touchstart', 'keydown']) addEventListener(type, stop, { passive: true });
}
