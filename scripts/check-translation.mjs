import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const sandbox = {
  document: { readyState: 'complete', currentScript: null },
  location: { origin: 'https://example.test' },
  URL,
  setTimeout,
  clearTimeout,
  Promise,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(
    new URL('../templates/assets/js/translation.js', import.meta.url),
    'utf8'
  ),
  sandbox
);
const { createPageTranslator } = sandbox.SerenityTranslation;

function fixture({ blocked = false, load, timeout } = {}) {
  const storage = new Map();
  const session = new Map();
  const calls = [];
  const root = { querySelectorAll: () => [] };
  const browser = {
    sessionStorage: {
      getItem(key) {
        if (blocked) throw new Error('blocked');
        return session.get(key);
      },
      setItem(key, value) {
        if (blocked) throw new Error('blocked');
        session.set(key, value);
      },
      removeItem(key) {
        if (blocked) throw new Error('blocked');
        session.delete(key);
      },
    },
    localStorage: {
      getItem(key) {
        if (blocked) throw new Error('blocked');
        return storage.get(key);
      },
      setItem(key, value) {
        if (blocked) throw new Error('blocked');
        storage.set(key, value);
      },
    },
    document: {
      body: root,
      querySelector: () => root,
      documentElement: { lang: 'zh-CN' },
    },
    location: {
      href: 'https://example.test/article?language=zh-CN#part',
      reload: () => calls.push('reload'),
      replace: (url) => {
        calls.push('replace');
        browser.location.href = url;
      },
    },
  };
  const engine = {
    selectLanguageTag: { show: true },
    service: { use: (name) => calls.push(name) },
    storage: {},
    execute: () => calls.push('execute'),
    request: { send: () => ({ abort: () => calls.push('abort'), readyState: 1 }) },
    reset: () => calls.push('reset'),
    language: { setLocal: (name) => calls.push(name) },
    ignore: { tag: [], class: [] },
    lifecycle: { execute: { translateNetworkAfter: [], renderFinish: [] } },
    setDocuments: (roots) => calls.push(roots[0]),
    listener: { start: () => calls.push('listen') },
    changeLanguage: (language) => {
      calls.push(language);
      for (const callback of engine.lifecycle.execute.renderFinish) callback();
    },
  };
  let loads = 0;
  const translator = createPageTranslator({
    timeout,
    browser: () => browser,
    load: async () => {
      loads++;
      return load ? load(engine) : engine;
    },
  });
  return {
    translator,
    engine,
    browser,
    calls,
    storage,
    root,
    loads: () => loads,
  };
}

test('ordinary visits and selecting original do not load or call the translation provider', async () => {
  const f = fixture();
  await f.translator.restore();
  await f.translator.select('original');
  assert.equal(f.loads(), 0);
  assert.deepEqual(f.calls, []);
  await assert.rejects(f.translator.select('unknown'), /Unsupported/);
  assert.equal(f.loads(), 0);
});

test('a visitor choice initializes one scoped engine and remembers it separately from Halo language', async () => {
  const f = fixture();
  await f.translator.select('english');
  assert.equal(f.loads(), 1);
  assert.ok(f.calls.includes('client.edge'));
  assert.ok(f.calls.includes(f.root));
  assert.equal(f.storage.get('serenity-grace.translation.language'), 'english');
  assert.equal(f.browser.document.documentElement.lang, 'en');
  assert.equal(f.engine.selectLanguageTag.show, false);
  assert.ok(f.engine.ignore.tag.includes('form'));
  assert.ok(f.engine.ignore.tag.includes('input'));
  assert.ok(f.engine.ignore.tag.includes('textarea'));
  f.engine.storage.set('to', 'english');
  assert.equal(f.storage.get('to'), undefined);
  assert.equal(f.storage.get('serenity-grace.translate.v4.to'), 'english');
  await f.translator.select('japanese');
  assert.equal(f.loads(), 1);
  await f.translator.select('original');
  assert.equal(
    f.storage.get('serenity-grace.translation.language'),
    'original'
  );
  assert.ok(f.calls.includes('reset'));
  assert.ok(!f.calls.includes('reload'));
  assert.equal(f.browser.document.documentElement.lang, 'zh-CN');
});

test('translation still works when the visitor blocks browser storage', async () => {
  const f = fixture({ blocked: true });
  await f.translator.select('japanese');
  assert.equal(f.translator.getSnapshot().error, '');
  f.engine.storage.set('text', 'cached');
  assert.equal(f.engine.storage.get('text'), 'cached');
  await f.translator.select('original');
});

test('a failed engine download reports failure and a retry really loads again', async () => {
  let attempt = 0;
  const f = fixture({
    load: (engine) => {
      if (!attempt++) throw new Error('offline');
      return engine;
    },
  });
  await f.translator.select('japanese');
  assert.ok(f.translator.getSnapshot().error);
  assert.equal(f.translator.getSnapshot().language, 'original');
  assert.equal(f.translator.getSnapshot().retryLanguage, 'japanese');
  await f.translator.select('japanese');
  assert.equal(f.loads(), 2);
  assert.equal(f.translator.getSnapshot().error, '');
});

test('restoring original while the lazy engine is loading prevents a late translation', async () => {
  let release;
  const f = fixture({
    load: (engine) =>
      new Promise((resolve) => {
        release = () => resolve(engine);
      }),
  });
  const selection = f.translator.select('english');
  await Promise.resolve();
  await f.translator.select('original');
  release();
  await selection;
  assert.equal(f.translator.getSnapshot().language, 'original');
  assert.ok(!f.calls.includes('english'));
});

test('provider failures remain visible when the render lifecycle finishes', async () => {
  const f = fixture();
  await f.translator.select('english');
  for (const callback of f.engine.lifecycle.execute.translateNetworkAfter)
    callback({ result: 0 });
  for (const callback of f.engine.lifecycle.execute.renderFinish) callback();
  assert.ok(f.translator.getSnapshot().error);
  assert.equal(f.translator.getSnapshot().busy, false);
  assert.equal(f.translator.getSnapshot().language, 'original');
  assert.equal(
    f.storage.get('serenity-grace.translation.language'),
    'original'
  );
  assert.ok(f.calls.includes('reload'));
});

test('the configured default applies only when no supported visitor choice exists', async () => {
  const initial = fixture();
  await initial.translator.restore('english');
  assert.equal(initial.translator.getSnapshot().language, 'english');
  assert.equal(
    initial.storage.get('serenity-grace.translation.language'),
    undefined
  );
  const visitor = fixture();
  visitor.storage.set('serenity-grace.translation.language', 'japanese');
  await visitor.translator.restore('english');
  assert.equal(visitor.translator.getSnapshot().language, 'japanese');
  const chinese = fixture();
  chinese.storage.set('serenity-grace.translation.language', 'original');
  await chinese.translator.restore('english');
  assert.equal(chinese.loads(), 0);
  const invalid = fixture();
  await invalid.translator.restore('unsupported');
  assert.equal(invalid.loads(), 0);
});

test('a timeout returns to Simplified Chinese and prevents automatic retry of a failed default', async () => {
  const f = fixture({ timeout: 5 });
  f.engine.changeLanguage = () => {};
  await f.translator.restore('english');
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(f.translator.getSnapshot().language, 'original');
  assert.equal(f.browser.document.documentElement.lang, 'zh-CN');
  assert.ok(f.calls.includes('reload'));
  const previousLoads = f.loads();
  await f.translator.restore('english');
  assert.equal(f.loads(), previousLoads);
});

test('fallback still prevents a reload loop when both browser storage APIs are blocked', async () => {
  const f = fixture({ blocked: true });
  await f.translator.select('english');
  for (const callback of f.engine.lifecycle.execute.translateNetworkAfter)
    callback({ result: 0 });
  assert.ok(f.calls.includes('replace'));
  const url = new URL(f.browser.location.href);
  assert.equal(url.searchParams.get('serenity-grace-translation'), 'original');
  assert.equal(url.searchParams.get('language'), 'zh-CN');
  assert.equal(url.hash, '#part');
  const previousLoads = f.loads();
  await f.translator.restore('english');
  assert.equal(f.loads(), previousLoads);
});

test('unchanged completion state does not notify DOM renderers again', async () => {
  const f = fixture();
  let notifications = 0;
  f.translator.subscribe(() => notifications++);
  await f.translator.select('english');
  const completed = notifications;
  for (const callback of f.engine.lifecycle.execute.renderFinish) callback();
  assert.equal(notifications, completed);
});

test('returning to source cancels pending work and ignores late callbacks even after translating again', async () => {
  const f = fixture();
  const callbacks = [];
  f.engine.request.send = (url, data, extra, success, method, async, headers, failure) => {
    callbacks.push({ success, failure });
    return { readyState: 1, abort: () => f.calls.push('abort') };
  };
  await f.translator.select('english');
  const received = [];
  f.engine.request.send(
    '/translation',
    '',
    {},
    () => received.push('stale'),
    'post',
    true,
    {},
    () => received.push('stale error'),
  );
  await f.translator.select('original');
  assert.ok(f.calls.includes('abort'));
  assert.equal(f.engine.to, 'chinese_simplified');
  f.engine.execute();
  assert.ok(!f.calls.includes('execute'));
  callbacks[0].success();
  callbacks[0].failure();
  assert.deepEqual(received, []);
  await f.translator.select('english');
  callbacks[0].success();
  assert.deepEqual(received, []);
  f.engine.request.send('/translation', '', {}, () => received.push('current'), 'post', true, {});
  callbacks[1].success();
  assert.deepEqual(received, ['current']);
  assert.ok(!f.calls.includes('reload'));
});

test('an exceptional reset failure keeps the source-text reload recovery', async () => {
  const f = fixture();
  await f.translator.select('english');
  f.engine.reset = () => {
    throw Error('broken library state');
  };
  await f.translator.select('original');
  assert.ok(f.calls.includes('reload'));
  assert.equal(f.storage.get('serenity-grace.translation.language'), 'original');
});


test('source reset preserves the current scroll and synchronizes Lenis without reloading', async () => {
  const f = fixture();
  f.browser.scrollY = 720;
  f.browser.scrollX = 4;
  const lenisCalls = [];
  f.browser.__lenis = { resize() {}, scrollTo: (top, options) => lenisCalls.push({ top, options }) };
  f.browser.scrollTo = ({ top, left }) => { f.browser.scrollY = top; f.browser.scrollX = left; };
  await f.translator.select('english');
  f.engine.reset = () => { f.browser.scrollY = 0; };
  await f.translator.select('original');
  assert.equal(f.browser.scrollY, 720);
  assert.equal(f.browser.scrollX, 4);
  assert.equal(lenisCalls[0].top, 720);
  assert.equal(lenisCalls[0].options.immediate, true);
  assert.ok(!f.calls.includes('reload'));
  await f.translator.select('original');
  assert.equal(lenisCalls.length, 1);
});
