// Shared sidebar follow behaviour used by the article and archive sidebars.
// A long sidebar travels with the document in either direction and pins to the
// matching edge once it cannot move further, so every widget stays reachable.
// `options.reserve` receives the room the sidebar needs to travel, so the
// neighbouring column can be kept tall enough for the sticky offset to apply.
export function initSidebarFollow(sidebar, options = {}) {
  if (!sidebar || sidebar.dataset.followReady) return;
  sidebar.dataset.followReady = 'true';
  const desktop = matchMedia(options.media || '(min-width: 1025px)');
  const abort = new AbortController();
  let frame = 0, measure = true, base = 80;
  let previousY = window.scrollY;
  let previousTop = sidebar.getBoundingClientRect().top;
  let reserved = 0;

  // Keep the neighbour column tall enough for the sidebar to travel down.
  function reserve(height) {
    if (!options.reserve) return;
    const needed = height;
    if (needed === reserved) return;
    reserved = needed;
    options.reserve.style.setProperty('--sidebar-follow-min-height', `${Math.ceil(needed)}px`);
    // Let the column fill the reserved room with real entries instead of blank space.
    options.reserve.dispatchEvent(new CustomEvent('serenity:sidebar-follow-reserve', {
      detail: { height: Math.ceil(needed) }
    }));
  }

  // The sidebar is a static grid on narrow screens, so no travel room is needed.
  function releaseReserve() {
    if (!options.reserve || !reserved) return;
    reserved = 0;
    options.reserve.style.removeProperty('--sidebar-follow-min-height');
    options.reserve.dispatchEvent(new CustomEvent('serenity:sidebar-follow-reserve', {
      detail: { height: 0 }
    }));
  }

  function update() {
    frame = 0;
    // The sidebar left the document (PJAX navigation): release the listeners.
    if (!sidebar.isConnected) {
      abort.abort();
      observer.disconnect();
      sidebar.style.removeProperty('--sidebar-follow-top');
      delete sidebar.dataset.followReady;
      return;
    }
    if (!desktop.matches) {
      sidebar.style.removeProperty('--sidebar-follow-top');
      releaseReserve();
      previousY = window.scrollY;
      previousTop = sidebar.getBoundingClientRect().top;
      measure = true;
      return;
    }
    if (measure) {
      const saved = sidebar.style.getPropertyValue('--sidebar-follow-top');
      sidebar.style.removeProperty('--sidebar-follow-top');
      base = parseFloat(getComputedStyle(sidebar).top) || 0;
      if (saved) sidebar.style.setProperty('--sidebar-follow-top', saved);
      measure = false;
    }
    const height = sidebar.getBoundingClientRect().height;
    reserve(height);
    const bottom = Math.min(base, window.innerHeight - height - 16);
    // Travel with the document in either direction, then pin the corresponding
    // edge. Use the last actual position so changing direction never jumps.
    const next = Math.max(bottom, Math.min(base, previousTop - (window.scrollY - previousY)));
    sidebar.style.setProperty('--sidebar-follow-top', `${next}px`);
    previousY = window.scrollY;
    previousTop = sidebar.getBoundingClientRect().top;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function resize() { measure = true; schedule(); }
  window.addEventListener('scroll', schedule, { passive: true, signal: abort.signal });
  window.addEventListener('resize', resize, { passive: true, signal: abort.signal });
  desktop.addEventListener('change', resize, { signal: abort.signal });
  const observer = new ResizeObserver(resize);
  observer.observe(sidebar);
  observer.observe(document.documentElement);
  update();
  if (typeof window.__pjaxOnLeave === 'function') window.__pjaxOnLeave(() => {
    abort.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    sidebar.style.removeProperty('--sidebar-follow-top');
    releaseReserve();
    delete sidebar.dataset.followReady;
  });
}
