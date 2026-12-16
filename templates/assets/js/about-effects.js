(function () {
  'use strict';
  const scriptSource = document.currentScript?.src;
  const base = scriptSource ? new URL('about-effects-vendor/', scriptSource).href : '';
  const gallery = document.querySelector('.about-effect-gallery');
  if (!base || !gallery || gallery.dataset.initialized) return;
  gallery.dataset.initialized = 'true';
  const stage = gallery.querySelector('.about-effect-stage');
  const status = gallery.querySelector('.about-effect-status');
  const abort = new AbortController();
  const character = document.querySelector('.about-character-card');
  if (character) {
    character.setAttribute('role', 'button');
    character.setAttribute('aria-label', '展开或收起人物卡片');
    character.setAttribute('aria-expanded', 'false');
    function toggleCharacter(event) {
      if (!matchMedia('(hover: none)').matches) return;
      if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      const expanded = character.classList.toggle('is-expanded');
      character.setAttribute('aria-expanded', String(expanded));
    }
    character.addEventListener('click', toggleCharacter, { signal: abort.signal });
    character.addEventListener('keydown', toggleCharacter, { signal: abort.signal });
  }
  let slider, busy = false, timer;
  function script(url) {
    return new Promise((resolve, reject) => {
      const element = document.createElement('script');
      element.src = url;
      const timeout = setTimeout(() => {
        element.remove();
        reject(new Error('Animation script timed out'));
      }, 8000);
      element.onload = () => { clearTimeout(timeout); resolve(); };
      element.onerror = () => { clearTimeout(timeout); element.remove(); reject(new Error('Animation script unavailable')); };
      document.head.appendChild(element);
    });
  }
  async function vendor() {
    if (!window.__serenityFluxReady) window.__serenityFluxReady = (async () => {
      if (!window.SerenityEffectsJQuery) {
        await script(base + 'jquery.js');
        window.SerenityEffectsJQuery = window.jQuery.noConflict(true);
      }
      if (!window.flux?.slider) await script(base + 'flux.js');
      const flux = window.flux;
      // The original predates unprefixed CSS transition events.
      const $ = window.SerenityEffectsJQuery;
      $.fn.transitionEnd = function (callback) {
        return this.each(function () {
          $(this).one('transitionend webkitTransitionEnd oTransitionEnd', function (event) {
            callback.call(this, event);
          });
        });
      };
      flux.browser.init();
      flux.browser.supportsTransitions = true;
      flux.browser.supports3d = CSS.supports('perspective', '1000px');
      return flux;
    })();
    try { return await window.__serenityFluxReady; }
    catch (error) { window.__serenityFluxReady = null; throw error; }
  }
  function resize() { stage.style.transform = `scale(${gallery.clientWidth / 1024})`; }
  const observer = new ResizeObserver(resize);
  observer.observe(gallery);
  resize();
  function normalized(url, optimize = true) {
    return new Promise(resolve => {
      const image = new Image();
      let done = false, fallback = false;
      const timeout = setTimeout(() => finish(null), 12000);
      function finish(result) {
        if (done) return; done = true; clearTimeout(timeout);
        image.onload = image.onerror = null;
        abort.signal.removeEventListener('abort', cancel);
        resolve(result);
      }
      function cancel() {image.removeAttribute('src');finish(null);}
      abort.signal.addEventListener('abort', cancel, {once:true});
      image.decoding = 'async';
      image.onload = async () => {
        // Flux uses a fixed 1024 x 576 background canvas. Crop once using the
        // same cover geometry as the first frame, so initialization cannot squeeze it.
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 1024; canvas.height = 576;
          const context = canvas.getContext('2d');
          const scale = Math.max(1024 / image.naturalWidth, 576 / image.naturalHeight);
          const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
          context.drawImage(image, (1024 - width) / 2, (576 - height) / 2, width, height);
          const frame = new Image();
          frame.decoding = 'async';
          frame.src = canvas.toDataURL('image/webp', 0.92);
          await frame.decode();
          if (!done) finish({image:frame, original:url});
        } catch (_) {
          // Cross-origin images can forbid canvas export; retain their direct URL.
          if (!done) finish({image, original:url});
        }
      };
      image.onerror = () => {
        if (!fallback && image.src !== new URL(url, location.href).href) {fallback = true;image.src = url;}
        else finish(null);
      };
      let source = url;
      if (optimize) {
        try {
          const local = new URL(url, location.href);
          if (local.origin === location.origin && local.pathname.startsWith('/upload/') &&
              !local.pathname.startsWith('/upload/thumbnails/') && !local.search && !local.hash &&
              /\.(png|jpe?g|webp|avif)$/i.test(local.pathname)) {
            const pixels = gallery.clientWidth * Math.min(devicePixelRatio || 1, 2);
            const size = pixels <= 400 ? 's' : pixels <= 800 ? 'm' : pixels <= 1200 ? 'l' : 'xl';
            source = '/apis/api.storage.halo.run/v1alpha1/thumbnails/-/via-uri?uri=' +
              encodeURIComponent(local.pathname) + '&size=' + size;
          }
        } catch (_) {}
      }
      image.src = source;
    });
  }
  (async () => {
    const urls = Array.from(gallery.querySelectorAll('.about-effect-sources img'), img => img.dataset.src || img.src).filter(Boolean);
    let api = '';
    try {
      const candidate = new URL(gallery.dataset.randomApi || '', location.href);
      if (gallery.dataset.randomApi?.trim() && /^https?:$/.test(candidate.protocol)) api = candidate.href;
    } catch (_) {}
    const memoryKey = 'serenity-about-gallery-image';
    let listIndex = 0;
    try {const saved = urls.indexOf(localStorage.getItem(memoryKey));if (saved >= 0) listIndex = saved;} catch (_) {}
    async function loadNext(first = false) {
      if (api) {
        const random = new URL(api);
        random.searchParams.set('_serenity_random', Date.now() + '-' + Math.random().toString(36).slice(2));
        const result = await normalized(random.href, false);
        if (result) return result;
      }
      for (let tries = 0; tries < urls.length; tries++) {
        if (!first || tries) listIndex = (listIndex + 1) % urls.length;
        const result = await normalized(urls[listIndex]);
        if (result) return result;
      }
      return null;
    }
    // Attachment mode retains the original full-list initialization and ordering.
    let attachmentImages = [];
    let first;
    if (api) first = await loadNext(true);
    else {
      // Show the selected image immediately, without waiting for the whole list.
      const selected = await loadNext(true);
      if (abort.signal.aborted || !gallery.isConnected) return;
      if (selected) {stage.replaceChildren(selected.image.cloneNode());status.hidden = true;}
      attachmentImages = (await Promise.all(urls.map(url => selected?.original === url ? selected : normalized(url)))).filter(Boolean);
      const remembered = attachmentImages.findIndex(item => item.original === urls[listIndex]);
      const start = Math.max(0, remembered);
      attachmentImages = attachmentImages.slice(start).concat(attachmentImages.slice(0, start));
      first = attachmentImages[0];
    }
    if (!gallery.isConnected || abort.signal.aborted) return;
    if (!first) {
      stage.replaceChildren();status.hidden = true;
      (gallery.closest('.about-gallery-panel') || gallery).hidden = true;
      return;
    }
    let orderedImages = api ? [first] : attachmentImages;
    stage.replaceChildren(first.image.cloneNode());status.hidden = true;
    let pendingNext = null;
    function preloadNext() {
      if (api && !pendingNext) pendingNext = loadNext();
    }
    preloadNext();
    let currentIndex = 0, initializing = false, activeEffect = gallery.dataset.transition;
    const effects2d = ['bars', 'blinds', 'blocks', 'blocks2', 'concentric', 'dissolve', 'slide', 'swipe', 'warp', 'zip'];
    const failedEffects = new Set();
    function rememberCurrentImage() {
      try { localStorage.setItem(memoryKey, orderedImages[currentIndex].original); }
      catch (_) { /* Storage is optional; the gallery still works without it. */ }
    }
    function resetStage() {
      clearTimeout(timer);
      slider?.stop();
      slider = null;
      window.SerenityEffectsJQuery?.(stage).off('fluxTransitionEnd swipeLeft swipeRight');
      stage.replaceChildren(...orderedImages.map(({ image }) => image.cloneNode()));
    }
    async function initialize(displayIndex = currentIndex) {
      if (initializing || abort.signal.aborted) return false;
      initializing = true;
      // Keep the outgoing pixels visible while Flux replaces/reloads its DOM.
      const retainedFrame = orderedImages[displayIndex].image.cloneNode();
      retainedFrame.className = 'about-effect-retained-frame';
      retainedFrame.alt = '';
      retainedFrame.setAttribute('aria-hidden', 'true');
      retainedFrame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:3;pointer-events:none';
      gallery.appendChild(retainedFrame);
      const releaseFrame = () => retainedFrame.remove();
      abort.signal.addEventListener('abort', releaseFrame, {once:true});
      // Retry the dependency load once. A rejected promise must not poison later visits.
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const flux = await vendor();
          if (abort.signal.aborted) return false;
          resetStage();
          slider = new flux.slider(stage, { autoplay: false, pagination: false, width: 1024, height: 576,
            onTransitionEnd: () => { busy = false; clearTimeout(timer); } });
          // Flux performs its own asynchronous image load, even for cached images.
          // Starting a transition before it finishes lets setupImages remove its tiles.
          const createdSlider = slider;
          await new Promise((resolve, reject) => {
            const deadline = performance.now() + 5000;
            function ready() {
              if (abort.signal.aborted || performance.now() > deadline) {
                reject(new Error('Slider initialization interrupted'));
              } else if (createdSlider.imageLoadedCount >= orderedImages.length) resolve();
              else setTimeout(ready, 20);
            }
            ready();
          });
          if (abort.signal.aborted) return false;
          slider.currentImageIndex = displayIndex;
          slider.setNextIndex(displayIndex + 1);
          slider.setupImages();
          stage.querySelectorAll('.image1, .image2').forEach(el => {
            el.style.backgroundSize = '1024px 576px'; el.style.backgroundPosition = 'center';
          });
          status.hidden = true;
          // Wait until the new background layers have been painted before uncovering.
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          releaseFrame();
          abort.signal.removeEventListener('abort', releaseFrame);
          initializing = false;
          return true;
        } catch (_) {
          if (abort.signal.aborted) return false;
        }
      }
      initializing = false;
      resetStage();
      // If no animation library can load, keep the image visible and allow a tap to retry.
      stage.replaceChildren(orderedImages[currentIndex].image.cloneNode());
      status.hidden = false;
      status.textContent = '切换效果暂不可用，点击重试';
      releaseFrame();
      abort.signal.removeEventListener('abort', releaseFrame);
      return false;
    }
    function transitionTo(target, effect) {
      if (abort.signal.aborted) return;
      busy = true;
      activeEffect = effect;
      gallery.dataset.activeTransition = effect;
      // Completion events can fire synchronously; arm the watchdog first.
      const source = slider.currentImageIndex;
      timer = setTimeout(() => recover(target, effect, source), 5000);
      try { slider.showImage(target, effect); }
      catch (_) { recover(target, effect, source); }
    }
    async function recover(target, failedEffect, source) {
      if (abort.signal.aborted) return;
      failedEffects.add(failedEffect);
      const alternatives = effects2d.filter(effect => !failedEffects.has(effect));
      // Reset the damaged transition without advancing twice or creating a new effect.
      if (!await initialize(source)) { busy = false; return; }
      if (!alternatives.length) {
        currentIndex = target;
        slider.currentImageIndex = target;
        slider.setNextIndex(target + 1);
        slider.setupImages();
        rememberCurrentImage();
        busy = false;
        return;
      }
      const effect = alternatives[Math.floor(Math.random() * alternatives.length)];
      transitionTo(target, effect);
    }
    if (!api) {resetStage();await initialize();}
    let touchStart = null, lastTouchTap = -Infinity;
    async function next(event) {
      if (event.type === 'click' && performance.now() - lastTouchTap < 800) return;
      if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      if (busy || initializing || (!api && orderedImages.length < 2)) return;
      busy = true;
      if (!api) {
        if (!slider && !await initialize()) {busy = false;return;}
        const target = (currentIndex + 1) % orderedImages.length;
        const effect = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'dissolve' : activeEffect;
        transitionTo(target, effect);currentIndex = target;rememberCurrentImage();return;
      }
      preloadNext();
      const nextImage = await pendingNext;
      pendingNext = null;
      if (abort.signal.aborted) return;
      if (!nextImage) {stage.replaceChildren();status.hidden = true;busy = false;return;}
      const outgoing = orderedImages[currentIndex];
      orderedImages = [outgoing, nextImage];currentIndex = 0;
      if (!await initialize(0)) {
        stage.replaceChildren(nextImage.image.cloneNode());currentIndex = 1;
        status.hidden = true;rememberCurrentImage();busy = false;preloadNext();return;
      }
      const target = 1;
      const effect = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'dissolve' : activeEffect;
      // Keep the outgoing frame while recovery retries the same destination.
      transitionTo(target, effect);
      currentIndex = target;
      rememberCurrentImage();
      preloadNext();
    }
    // Handle a touch tap directly; some mobile pages suppress the synthetic click.
    // Ignore scroll gestures and the click generated after an already handled tap.
    gallery.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' && event.isPrimary) {
        touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }
    }, { signal: abort.signal });
    gallery.addEventListener('pointermove', event => {
      if (touchStart?.id === event.pointerId &&
          Math.hypot(event.clientX - touchStart.x, event.clientY - touchStart.y) > 12) touchStart = null;
    }, { signal: abort.signal });
    gallery.addEventListener('pointercancel', () => { touchStart = null; }, { signal: abort.signal });
    gallery.addEventListener('pointerup', event => {
      const tap = touchStart;
      touchStart = null;
      if (tap?.id !== event.pointerId ||
          Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 12) return;
      lastTouchTap = performance.now();
      next(event);
    }, { signal: abort.signal });
    gallery.addEventListener('click', next, { signal: abort.signal });
    gallery.addEventListener('keydown', next, { signal: abort.signal });
  })().catch(() => { status.textContent = '图片效果加载失败，请刷新重试'; });
  if (typeof window.__pjaxOnLeave === 'function') window.__pjaxOnLeave(() => {
    abort.abort(); observer.disconnect(); clearTimeout(timer); slider?.stop();
  });
})();
