/* Halo 2.28.1 presentation-language helpers. No external requests. */
(function () {
  'use strict';
  function language(doc) {
    var root = (doc || document).documentElement;
    return root ? (root.getAttribute('data-content-language') || root.lang || '').trim() : '';
  }
  function localUrl(value, page, request) {
    var url;
    try { url = new URL(value, window.location.href); } catch (_) { return value; }
    if (url.origin !== window.location.origin || !/^https?:$/.test(url.protocol)) return value;
    if (page && /^\/(apis|console|uc|login|logout|signup|password-reset)(\/|$)/.test(url.pathname)) return value;
    var current = language();
    if (request && current && !url.searchParams.has('language')) url.searchParams.set('language', current);
    if (page) {
      var preview = new URL(window.location.href).searchParams.get('preview-theme');
      if (preview && !url.searchParams.has('preview-theme')) url.searchParams.set('preview-theme', preview);
    }
    return url.pathname + url.search + url.hash;
  }
  window.SerenityCompat = {
    language: language,
    apiUrl: function (value) { return localUrl(value, false, true); },
    pageUrl: function (value) { return localUrl(value, true); },
    pageRequestUrl: function (value) { return localUrl(value, true, true); },
    languageChanged: function (doc) {
      var before = language(), after = language(doc);
      return !!before && !!after && before.toLowerCase() !== after.toLowerCase();
    },
    syncDocument: function (doc) {
      if (doc.documentElement.lang) document.documentElement.lang = doc.documentElement.lang;
      var current = language(doc);
      if (current) document.documentElement.setAttribute('data-content-language', current);
    }
  };
  // Keep preview context on links without adding request-only content language.
  document.addEventListener('click', function (event) {
    var anchor = event.target.closest && event.target.closest('a[href]');
    if (!anchor || anchor.hasAttribute('download')) return;
    var href = anchor.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:)/i.test(href)) return;
    anchor.href = window.SerenityCompat.pageUrl(anchor.href);
  }, true);
})();
