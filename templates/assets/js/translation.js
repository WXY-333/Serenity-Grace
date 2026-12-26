/* SPDX-License-Identifier: GPL-3.0-only; adapted from Nuonuo theme integration. */
(function () {
  'use strict';
  var enginePromise;
  var scriptSource = document.currentScript && document.currentScript.src;
  var engineUrl = new URL(
    'vendor/translate-4.0.0.js',
    scriptSource ||
      location.origin + '/themes/theme-Serenity/assets/js/translation.js'
  ).href;
  function loadLibrary() {
    if (window.SerenityTranslateEngine)
      return Promise.resolve(window.SerenityTranslateEngine);
    if (!enginePromise)
      enginePromise = new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = engineUrl;
        script.dataset.serenityTranslationEngine = 'true';
        script.onload = function () {
          if (window.SerenityTranslateEngine)
            resolve(window.SerenityTranslateEngine);
          else {
            script.remove();
            enginePromise = null;
            reject(new Error('Translation engine unavailable'));
          }
        };
        script.onerror = function () {
          script.remove();
          enginePromise = null;
          reject(new Error('Translation engine failed to load'));
        };
        document.head.append(script);
      });
    return enginePromise;
  }
  // SPDX-License-Identifier: GPL-3.0-only
  const preferenceKey = 'serenity-grace.translation.language';
  const fallbackKey = 'serenity-grace.translation.fallback';
  const fallbackParameter = 'serenity-grace-translation';
  const translationLanguages = [
    { id: 'original', label: '简体中文', lang: 'zh-CN' },
    { id: 'english', label: 'English', lang: 'en' },
    { id: 'chinese_traditional', label: '繁體中文', lang: 'zh-TW' },
    { id: 'japanese', label: '日本語', lang: 'ja' },
    { id: 'korean', label: '한국어', lang: 'ko' },
  ];
  const supported = (id) => translationLanguages.some((item) => item.id === id);

  function createPageTranslator({
    load = loadLibrary,
    browser = () => window,
    timeout = 20000,
  } = {}) {
    let snapshot = {
      language: 'original',
      busy: false,
      error: '',
      retryLanguage: '',
    };
    let loading, engine, timer;
    let failed = false;
    let generation = 0;
    let active = false;
    const pendingRequests = new Set();
    const cancelRequests = () => {
      for (const request of pendingRequests) {
        try {
          request.abort();
        } catch {
          /* Late callbacks are also guarded below. */
        }
      }
      pendingRequests.clear();
    };
    let editableObserver;
    const listeners = new Set();
    const memory = new Map();
    const read = (key) => {
      try {
        return browser().localStorage.getItem(key) || memory.get(key);
      } catch {
        return memory.get(key);
      }
    };
    const write = (key, value) => {
      memory.set(key, value);
      try {
        browser().localStorage.setItem(key, value);
        return true;
      } catch {
        /* Storage is optional. */
        return false;
      }
    };
    const publish = (change) => {
      const next = { ...snapshot, ...change };
      if (Object.keys(next).every((key) => next[key] === snapshot[key])) return;
      snapshot = next;
      for (const listener of listeners) listener();
    };
    const fail = () => {
      if (failed || snapshot.language === 'original') return;
      const language = snapshot.language;
      failed = true;
      active = false;
      generation++;
      cancelRequests();
      clearTimeout(timer);
      const saved = write(preferenceKey, 'original');
      let sessionSaved = false;
      try {
        browser().sessionStorage.setItem(fallbackKey, language);
        sessionSaved = true;
      } catch {
        /* Session storage is optional. */
      }
      browser().document.documentElement.lang = 'zh-CN';
      publish({
        language: 'original',
        busy: false,
        error: '翻译暂不可用，已显示简体中文。',
        retryLanguage: language,
      });
      if (engine) {
        // Reload cancels late translation responses and removes partially translated text.
        if (saved || sessionSaved) browser().location.reload();
        else {
          const url = new URL(browser().location.href);
          url.searchParams.set(fallbackParameter, 'original');
          browser().location.replace(url.href);
        }
      }
    };
    async function initialize() {
      if (!loading)
        loading = load()
          .then((instance) => {
            engine = instance;
            // Guard only this translation engine, leaving the site's other requests untouched.
            const execute = engine.execute;
            engine.execute = function (...args) {
              if (!active) return '';
              return execute.apply(this, args);
            };
            const send = engine.request.send;
            engine.request.send = function (
              url,
              data,
              extra,
              success,
              method,
              async,
              headers,
              failure,
              log,
            ) {
              if (!active) return;
              const epoch = generation;
              let request;
              const guard =
                (callback) =>
                (...args) => {
                  pendingRequests.delete(request);
                  if (active && epoch === generation) return callback?.(...args);
                };
              request = send.call(
                this,
                url,
                data,
                extra,
                guard(success),
                method,
                async,
                headers,
                guard(failure),
                log,
              );
              if (request && request.readyState !== 4) pendingRequests.add(request);
              return request;
            };
            engine.selectLanguageTag.show = false;
            engine.service.use('client.edge');
            // Namespace the library's target and text cache; tolerate blocked localStorage.
            engine.storage.get = (key) =>
              read('serenity-grace.translate.v4.' + key);
            engine.storage.set = (key, value) =>
              write('serenity-grace.translate.v4.' + key, value);
            engine.language.setLocal('chinese_simplified');
            engine.ignore.tag.push(
              'input',
              'textarea',
              'select',
              'option',
              'form'
            );
            engine.ignore.class.push('notranslate', () => true);
            engine.ignore.class.push('language-switcher', () => true);
            engine.ignore.class.push('serenity-no-translate', () => true);
            engine.lifecycle.execute.translateNetworkAfter.push((result) => {
              if (result.to && result.to !== snapshot.language) return;
              if (result.result !== 1) fail();
            });
            engine.lifecycle.execute.renderFinish.push((result) => {
              if (
                snapshot.language === 'original' ||
                (result?.to && result.to !== snapshot.language)
              )
                return;
              clearTimeout(timer);
              if (!failed) {
                browser().document.documentElement.lang =
                  translationLanguages.find(
                    (item) => item.id === snapshot.language
                  )?.lang || 'zh-CN';
              }
              publish({ busy: false, error: failed ? snapshot.error : '' });
            });
            return engine;
          })
          .catch((error) => {
            loading = null;
            throw error;
          });
      return loading;
    }
    function capturePosition() {
      const view = browser();
      const top = Number(view.scrollY) || 0;
      const left = Number(view.scrollX) || 0;
      const containers = Array.from(view.document.querySelectorAll?.('[data-lenis-prevent], [role="dialog"]') || [])
        .map((element) => ({ element, top: element.scrollTop, left: element.scrollLeft }));
      return () => {
        if (view.__lenis?.scrollTo) {
          view.__lenis.resize?.();
          view.__lenis.scrollTo(top, { immediate: true, force: true });
        }
        view.scrollTo?.({ top, left, behavior: 'instant' });
        for (const position of containers) {
          position.element.scrollTop = position.top;
          position.element.scrollLeft = position.left;
        }
      };
    }
    async function select(language, { remember = true } = {}) {
      if (!supported(language))
        throw new Error('Unsupported translation language');
      if (language === 'original') {
        generation++;
        clearTimeout(timer);
        write(preferenceKey, 'original');
        active = false;
        cancelRequests();
        const needsRestore = snapshot.busy || snapshot.language !== 'original';
        if (needsRestore && engine) {
          const restorePosition = capturePosition();
          try {
            // Restore the saved source text on existing nodes; no document navigation.
            if (engine.node && !engine.node.data) engine.node.data = new Map();
            engine.reset({ selectLanguageRefreshRender: false, notTranslateTip: false });
            engine.listener.use = false;
            engine.to = 'chinese_simplified';
            engine.storage.set('to', 'chinese_simplified');
            restorePosition();
          } catch {
            // Exceptional library state retains a safe source-text recovery.
            browser().location.reload();
            return;
          }
        }
        browser().document.documentElement.lang = 'zh-CN';
        try {
          browser().sessionStorage.removeItem(fallbackKey);
        } catch {
          /* Optional storage. */
        }
        publish({
          language: 'original',
          busy: false,
          error: '',
          retryLanguage: '',
        });
        return;
      }
      if (snapshot.busy) return;
      const request = ++generation;
      cancelRequests();
      active = true;
      failed = false;
      try {
        browser().sessionStorage.removeItem(fallbackKey);
        const url = new URL(browser().location.href);
        if (url.searchParams.has(fallbackParameter)) {
          url.searchParams.delete(fallbackParameter);
          browser().history.replaceState(browser().history.state, '', url.href);
        }
      } catch {
        /* Optional browser history and storage. */
      }
      publish({ language, busy: true, error: '', retryLanguage: '' });
      timer = setTimeout(fail, timeout);
      try {
        const instance = await initialize();
        if (request !== generation) return;
        const root = browser().document.body;
        if (!root) throw new Error('Theme root unavailable');
        for (const editable of root.querySelectorAll(
          '[contenteditable], [translate="no"]'
        )) {
          editable.classList.add('serenity-no-translate');
        }
        if (
          !editableObserver &&
          typeof browser().MutationObserver === 'function'
        ) {
          editableObserver = new (browser().MutationObserver)((records) => {
            function protect(node) {
              if (node.nodeType !== 1) return;
              if (node.matches('[contenteditable], [translate="no"]'))
                node.classList.add('serenity-no-translate');
              for (const editable of node.querySelectorAll(
                '[contenteditable], [translate="no"]'
              ))
                editable.classList.add('serenity-no-translate');
            }
            for (const record of records) {
              if (record.type === 'attributes') protect(record.target);
              for (const node of record.addedNodes) protect(node);
            }
          });
          editableObserver.observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['contenteditable', 'translate'],
          });
        }
        instance.setDocuments([root]);
        instance.listener.start();
        publish({ language });
        if (remember) write(preferenceKey, language);
        instance.changeLanguage(language);
      } catch {
        fail();
      }
    }
    return {
      getSnapshot: () => snapshot,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      select,
      restore: (defaultLanguage = 'original') => {
        let fallback;
        try {
          fallback = browser().sessionStorage.getItem(fallbackKey);
          browser().sessionStorage.removeItem(fallbackKey);
        } catch {
          /* Optional storage. */
        }
        let forceOriginal = false;
        try {
          forceOriginal =
            new URL(browser().location.href).searchParams.get(
              fallbackParameter
            ) === 'original';
        } catch {
          /* Optional URL. */
        }
        if (fallback || forceOriginal) {
          write(preferenceKey, 'original');
          browser().document.documentElement.lang = 'zh-CN';
          publish({
            language: 'original',
            busy: false,
            error: '翻译暂不可用，已显示简体中文。',
            retryLanguage: supported(fallback) ? fallback : 'english',
          });
          return;
        }
        const preference = read(preferenceKey);
        const language = supported(preference) ? preference : defaultLanguage;
        if (supported(language) && language !== 'original')
          return select(language, { remember: supported(preference) });
      },
    };
  }

  window.SerenityTranslation = {
    createPageTranslator: createPageTranslator,
    languages: translationLanguages,
  };
  function start() {
    var config = window.__SERENITY_TRANSLATION__ || {};
    if (config.enabled !== true) return;
    var root = document.querySelector('[data-serenity-translation]');
    if (!root || root.dataset.translationReady) return;
    root.dataset.translationReady = 'true';
    var trigger = root.querySelector('[data-translation-trigger]');
    var menu = root.querySelector('.header-language-menu');
    var buttons = Array.from(
      root.querySelectorAll('[data-translation-language]')
    );
    var status = root.querySelector('[data-translation-status]');
    var retry = root.querySelector('[data-translation-retry]');
    var controller = createPageTranslator();
    window.SerenityTranslation.controller = controller;
    function close(focus) {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (focus) trigger.focus();
    }
    function fitMenu() {
      if (menu.hidden) return;
      menu.style.right = '0';
      menu.style.transform = 'translateX(0)';
      menu.style.maxWidth = Math.max(120, window.innerWidth - 24) + 'px';
      var anchor = root.getBoundingClientRect();
      var header = root.closest('.header');
      var top = Math.max(
        anchor.bottom + 10,
        header ? header.getBoundingClientRect().bottom + 8 : 0
      );
      menu.style.top = top - anchor.top + 'px';
      menu.style.maxHeight =
        Math.max(100, window.innerHeight - top - 12) + 'px';
      var rect = menu.getBoundingClientRect();
      var shift =
        rect.left < 12
          ? 12 - rect.left
          : Math.min(0, window.innerWidth - 12 - rect.right);
      menu.style.transform = 'translateX(' + shift + 'px)';
    }

    function render() {
      var state = controller.getSnapshot();
      root.classList.toggle('is-translating', state.busy);
      root.classList.toggle('is-translated', state.language !== 'original');
      root.setAttribute('aria-busy', String(state.busy));
      buttons.forEach(function (button) {
        button.setAttribute(
          'aria-pressed',
          String(button.dataset.translationLanguage === state.language)
        );
        button.disabled =
          state.busy && button.dataset.translationLanguage !== 'original';
      });
      status.textContent =
        state.error || (state.busy ? '正在翻译…' : '在线翻译由 Microsoft 提供');
      retry.hidden = !state.error;
    }
    trigger.addEventListener('click', function () {
      menu.hidden = !menu.hidden;
      trigger.setAttribute('aria-expanded', String(!menu.hidden));
      if (!menu.hidden) {
        fitMenu();
        (root.querySelector('[aria-pressed="true"]') || buttons[0]).focus();
      }
    });
    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        controller.select(button.dataset.translationLanguage);
      });
    });
    retry.addEventListener('click', function () {
      controller.select(
        controller.getSnapshot().retryLanguage ||
          (config.defaultLanguage === 'original'
            ? 'english'
            : config.defaultLanguage) ||
          'english'
      );
    });
    window.addEventListener('resize', fitMenu);
    document.addEventListener('pointerdown', function (event) {
      if (!root.contains(event.target)) close(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !menu.hidden) {
        event.preventDefault();
        close(true);
      }
    });
    controller.subscribe(render);
    render();
    controller.restore(config.defaultLanguage || 'original');
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
