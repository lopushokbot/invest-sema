const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Run a DOM change as a soft crossfade where the browser supports it. */
export function smoothly(change: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!doc.startViewTransition || calm()) change();
  else doc.startViewTransition(change);
}

/** Sliding underline under the active .tab. Returns a function that re-positions it. */
export function initTabs(row: HTMLElement) {
  const ink = document.createElement('span');
  ink.className = 'tabs-ink';
  row.append(ink);
  const move = () => {
    const on = row.querySelector<HTMLElement>('.tab.is-active');
    if (!on) return;
    ink.style.width = `${on.offsetWidth}px`;
    ink.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop + on.offsetHeight - 2}px)`;
  };
  move();
  row.classList.add('has-ink');
  addEventListener('resize', move);
  document.fonts?.ready.then(move);
  return move;
}
