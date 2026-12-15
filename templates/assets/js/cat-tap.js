(function () {
  'use strict';
  function initCatTaps() {
    if (!matchMedia('(min-width: 1025px)').matches) return;
    document.querySelectorAll('.cat-tap').forEach(panel => {
      if (panel.dataset.ready) return;
      panel.dataset.ready = 'true';
      const viewport = panel.querySelector('.cat-tap-viewport');
      const stage = panel.querySelector('.cat-tap-stage');
      const left = panel.querySelector('.leftPaw');
      const right = panel.querySelector('.rightPaw');
      const pads = [...panel.querySelectorAll('.paws')];
      const toes = [...panel.querySelectorAll('.circles')];
      const abort = new AbortController();
      const reduced = matchMedia('(prefers-reduced-motion: reduce)');
      let timer, down = false, visible = true;
      function resize() {
        const scale = viewport.clientWidth / 400;
        stage.style.transform = `scale(${scale})`;
        viewport.style.height = `${158 * scale}px`;
      }
      function pose(value) {
        down = value;
        left.className = value ? 'leftPaw2' : 'leftPaw';
        right.className = value ? 'rightPaw2' : 'rightPaw';
        pads.forEach(pad => pad.classList.toggle('paws', !value));
        toes.forEach(toe => toe.classList.toggle('circles', !value));
        panel.classList.toggle('is-down', value);
      }
      function tick() {
        pose(!down);
        timer = setTimeout(tick, 250);
      }
      function sync() {
        clearTimeout(timer);
        pose(false);
        if (visible && !document.hidden && !reduced.matches && matchMedia('(min-width: 1025px)').matches) tick();
      }
      document.addEventListener('visibilitychange', sync, { signal: abort.signal });
      reduced.addEventListener('change', sync, { signal: abort.signal });
      const visibility = new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        sync();
      });
      visibility.observe(panel);
      sync();
      const observer = new ResizeObserver(resize);
      observer.observe(viewport);
      resize();
      if (typeof window.__pjaxOnLeave === 'function') window.__pjaxOnLeave(() => {
        clearTimeout(timer);
        observer.disconnect();
        visibility.disconnect();
        abort.abort();
        pose(false);
        delete panel.dataset.ready;
      });
    });
  }
  // Classic scripts execute again on PJAX navigation; register only once.
  if (!window.__serenityCatTapInit) {
    window.__serenityCatTapInit = initCatTaps;
    matchMedia('(min-width: 1025px)').addEventListener('change', initCatTaps);
    (window.__pjaxPageInit = window.__pjaxPageInit || []).push(initCatTaps);
  }
  window.__serenityCatTapInit();
})();
