// App-wide mouse drag-to-scroll for every horizontally scrollable element.
// One document-level listener finds the nearest ancestor of the pressed element that really scrolls
// sideways (overflow-x auto/scroll AND content wider than the box), so new scrollers get it for free,
// on any screen size. Touch keeps native swiping. Links/buttons inside only ignore the click if the
// pointer actually dragged.

const isHScrollable = (el) => {
  if (!(el instanceof HTMLElement) || el === document.body || el === document.documentElement) return false;
  if (el.scrollWidth <= el.clientWidth + 1) return false;
  const ox = getComputedStyle(el).overflowX;
  return ox === 'auto' || ox === 'scroll';
};

const findScroller = (target) => {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body) {
    if (el.closest('[data-no-drag]') === el) return null;
    if (isHScrollable(el)) return el;
    el = el.parentElement;
  }
  return null;
};

let installed = false;

export const installGlobalDragScroll = () => {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  let el = null;
  let startX = 0;
  let startLeft = 0;
  let moved = false;
  let saved = null;

  const onDown = (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    if (e.target.closest('input, textarea, select, option, [contenteditable="true"], [data-no-drag], iframe, video')) return;
    const scroller = findScroller(e.target);
    if (!scroller) return;
    // Tables: leave text selection alone
    if (scroller.querySelector(':scope > table')) return;
    el = scroller;
    startX = e.clientX;
    startLeft = el.scrollLeft;
    moved = false;
  };

  const onMove = (e) => {
    if (!el) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 5) {
      moved = true;
      saved = { snap: el.style.scrollSnapType, behavior: el.style.scrollBehavior, cursor: el.style.cursor, select: el.style.userSelect };
      el.style.scrollSnapType = 'none';
      el.style.scrollBehavior = 'auto';
      el.style.cursor = 'grabbing';
      el.style.userSelect = 'none';
      window.getSelection()?.removeAllRanges();
    }
    if (moved) el.scrollLeft = startLeft - dx;
  };

  const end = () => {
    if (!el) return;
    if (moved && saved) {
      el.style.scrollSnapType = saved.snap;
      el.style.scrollBehavior = saved.behavior;
      el.style.cursor = saved.cursor;
      el.style.userSelect = saved.select;
      // swallow the click that follows a drag
      const swallow = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, true), 0);
    }
    el = null;
    moved = false;
    saved = null;
  };

  document.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  // stop the browser's native image/link ghost-drag inside scrollers
  document.addEventListener('dragstart', (e) => {
    if (e.target instanceof Element && findScroller(e.target)) e.preventDefault();
  });
};
