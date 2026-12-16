/* Serenity-Grace image loading: Halo official responsive thumbnails.
 * Existing project license and copyright statements apply. */
(function () {
  'use strict';
  if (window.SerenityImages) return;
  var states = new WeakMap();
  var endpoint = '/apis/api.storage.halo.run/v1alpha1/thumbnails/-/via-uri';
  function candidates(source) {
    try {
      var url = new URL(source, location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith('/upload/') ||
          url.pathname.startsWith('/upload/thumbnails/') || url.search || url.hash ||
          !/\.(png|jpe?g|webp|avif)$/i.test(url.pathname)) return '';
      return [['s',400],['m',800],['l',1200],['xl',1600]].map(function (size) {
        return endpoint + '?uri=' + encodeURIComponent(url.pathname) + '&size=' + size[0] + ' ' + size[1] + 'w';
      }).join(', ');
    } catch (_) { return ''; }
  }
  function sizesFor(image) {
    if (image.closest('.post-content, .page-content')) return '(max-width: 768px) 100vw, 900px';
    if (/background|wallpaper|hero-bg/.test(image.className || '') || image.id === 'bg-wallpaper-img') return '100vw';
    if (/avatar|logo|icon/.test(image.className || '') || image.closest('.article-cover')) return '160px';
    return '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw';
  }
  function optimize(image) {
    if (!(image instanceof HTMLImageElement)) return;
    if (image.closest('[data-serenity-original-images]')) return;
    if (!image.closest('.post-hero-bg, .post-content, #photos-masonry, .link-card, .moments-list .moment-content, .moments-list .moment-media')) return;
    // Wallpapers retain the original theme's source switching and load timing.
    if (image.closest('.hero-background') || /wallpaper|hero-background-img|hero-bg-/.test(image.className || '') || image.id === 'bg-wallpaper-img') return;
    // Overlays, CAPTCHA and explicitly controlled hidden media must retain original URLs.
    if (image.closest('[class*="lightbox"], .afdian-modal-pic') || image.hasAttribute('data-link-captcha') || image.hasAttribute('data-cover-image')) return;
    var source = image.getAttribute('src');
    if (!source) return;
    var state = states.get(image);
    if (state && state.source === source) return;
    var oldManaged = state && state.managed;
    if (oldManaged && image.getAttribute('srcset') === state.managed) image.removeAttribute('srcset');
    state = {source:source, managed:'', failed:false};
    states.set(image, state);
    image.setAttribute('data-serenity-original', source);
    image.loading = image.closest('#photos-masonry, .moments-list, .link-card') ? 'lazy' : 'eager';
    image.decoding = 'async';
    var picture = image.closest('picture');
    if (picture && picture.querySelector('source[srcset]')) return;
    if (image.hasAttribute('srcset')) {
      if (image.getAttribute('srcset').includes(endpoint)) state.managed = image.getAttribute('srcset');
      return;
    }
    var srcset = candidates(source);
    if (!srcset) return;
    state.managed = srcset;
    if (!image.hasAttribute('sizes') || oldManaged) image.setAttribute('sizes', sizesFor(image));
    image.setAttribute('srcset', srcset);
  }
  function scan(root) {
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.tagName === 'IMG') optimize(root);
    root.querySelectorAll('img').forEach(optimize);
  }
  document.addEventListener('error', function(event) {
    var image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    var state = states.get(image);
    if (!state || state.failed || !image.hasAttribute('srcset')) return;
    state.failed = true;
    image.removeAttribute('srcset');
    // Keep src as original, so a failed official endpoint cannot break the image.
    image.setAttribute('src', state.source);
  }, true);
  var observer = new MutationObserver(function(records) {
    records.forEach(function(record) {
      if (record.type === 'attributes') optimize(record.target);
      else record.addedNodes.forEach(scan);
    });
  });
  observer.observe(document.documentElement, {subtree:true, childList:true, attributes:true, attributeFilter:['src']});
  window.SerenityImages = {scan:scan, candidates:candidates};
  scan(document);
})();
