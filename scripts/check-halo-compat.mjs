import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
function element() {
  const listeners = new Map();
  const classes = new Set();
  return {
    style: {}, value: '', innerHTML: '', listeners,
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) },
    setAttribute() {}, focus() {},
    addEventListener(name, handler) { listeners.set(name, handler); },
  };
}
const elements = new Map(['search-modal', 'search-input', 'search-results', 'search-box'].map(id => [id, element()]));
const attributes = new Map([['data-content-language', 'en']]);
const rootElement = { lang: 'en', getAttribute: (name) => attributes.get(name) || '', setAttribute: (name, value) => attributes.set(name, value) };
const pageListeners = new Map();
const requests = [];
const timers = [];
const context = {
  document: {
    documentElement: rootElement, readyState: 'complete', activeElement: null, body: { style: {} },
    getElementById: id => elements.get(id),
    addEventListener: (name, handler) => pageListeners.set(name, handler),
  },
  location: { href: 'https://example.test/archives?preview-theme=theme-Serenity&language=en', origin: 'https://example.test' },
  URL, URLSearchParams, AbortController, Promise,
  requestAnimationFrame: fn => fn(),
  setTimeout: fn => { timers.push(fn); return timers.length; }, clearTimeout() {},
  fetch: (url, options = {}) => new Promise((resolve, reject) => requests.push({ url, options, resolve, reject })),
};
context.window = context;
vm.createContext(context);
vm.runInContext(read('templates/assets/js/halo-compat.js'), context);
const compat = context.SerenityCompat;
assert.equal(compat.apiUrl('/apis/api.content.halo.run/v1alpha1/posts?page=2'), '/apis/api.content.halo.run/v1alpha1/posts?page=2&language=en');
assert.equal(compat.apiUrl('/apis/posts?language=ja'), '/apis/posts?language=ja');
assert.equal(compat.pageUrl('/about#content'), '/about?preview-theme=theme-Serenity#content');
assert.equal(compat.pageRequestUrl('/moments?page=2#item'), '/moments?page=2&language=en&preview-theme=theme-Serenity#item');
assert.equal(compat.pageUrl('/photos'), '/photos?preview-theme=theme-Serenity');
assert.equal(compat.pageUrl('/about?language=ja#content'), '/about?language=ja&preview-theme=theme-Serenity#content');
assert.equal(compat.pageRequestUrl('/about?language=ja'), '/about?language=ja&preview-theme=theme-Serenity');
for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
  attributes.set('data-content-language', lang);
  assert.equal(compat.pageUrl('/moments'), '/moments?preview-theme=theme-Serenity');
  assert.equal(new URL(compat.pageRequestUrl('/moments'), context.location.origin).searchParams.get('language'), lang);
}
attributes.set('data-content-language', 'en');
const pjax = read('templates/assets/js/pjax.js');
assert.ok(pjax.includes('fetch(requestHref,'));
assert.ok(pjax.includes("pushState({ pjax: true }, '', href)"));
assert.equal(compat.pageUrl('/console/dashboard'), '/console/dashboard');
assert.equal(compat.pageUrl('https://external.test/about'), 'https://external.test/about');
const translatedDoc = { documentElement: { lang: 'ja', getAttribute: () => 'ja' } };
assert.equal(compat.languageChanged(translatedDoc), true);
compat.syncDocument(translatedDoc);
assert.equal(rootElement.lang, 'ja');
assert.equal(compat.language(), 'ja');
attributes.set('data-content-language', 'en');
rootElement.lang = 'en';

vm.runInContext(read('templates/assets/js/search.js'), context);
const settle = () => new Promise(resolve => setImmediate(resolve));
const response = (title) => ({ ok: true, json: async () => ({ items: [{ spec: { title }, status: { excerpt: title, permalink: '/post' } }], hasNext: false }) });
context.openSearchModal();
assert.equal(requests.length, 1);
assert.equal(new URL(requests[0].url, context.location.origin).searchParams.get('language'), 'en');
attributes.set('data-content-language', 'ja');
context.openSearchModal();
assert.equal(requests.length, 2);
assert.equal(requests[0].options.signal.aborted, true);
assert.equal(new URL(requests[1].url, context.location.origin).searchParams.get('language'), 'ja');
requests[1].resolve(response('JP current language'));
await settle();
const input = elements.get('search-input');
const results = elements.get('search-results');
function search(value) { input.value = value; input.listeners.get('input')({ target: input }); timers.splice(0).forEach(fn => fn()); }
search('JP');
assert.match(results.innerHTML, /JP/);
// A transport may deliver a result after being aborted; it must not replace the new language.
requests[0].resolve(response('EN stale language'));
await settle();
search('JP');
assert.match(results.innerHTML, /JP/);
assert.doesNotMatch(results.innerHTML, /EN stale/);
context.openSearchModal();
assert.equal(requests.length, 2);
attributes.set('data-content-language', 'ko');
context.openSearchModal();
requests[2].reject(new Error('offline'));
await settle();
context.openSearchModal();
assert.equal(requests.length, 4);
requests[3].resolve(response('KO retry'));
await settle();
search('KO');
assert.match(results.innerHTML, /KO/);

assert.match(read('templates/layout.html'), /th:fragment="html\(head, content\)"/);
const archive = read('templates/archives.html');
assert.ok(archive.includes('postFinder.list(archives.page, archives.size)'));
assert.ok(!archive.includes('post : ${month.posts}'));
assert.ok(!read('templates/assets/js/archives.js').includes('sortPinnedPosts'));
const theme = read('theme.yaml');
assert.match(theme, /version: 2\.2\.3/);
assert.match(theme, /requires: ">=2\.28\.1"/);
for (const file of ['templates/modules/header.html', 'templates/modules/layout.html', 'templates/gateway_fragments/layout.html']) {
  assert.ok(read(file).includes('serenity-logo-light'), file);
  assert.ok(read(file).includes('serenity-logo-dark'), file);
  assert.ok(read(file).includes('site.darkLogo'), file);
}
const folder = path.join(root, 'templates/assets/js');
const files = fs.readdirSync(folder).filter(name => name.endsWith('.js') && !name.endsWith('.min.js') && name !== 'ani-cursor.bundle.js');
for (const file of files) execFileSync(process.execPath, ['--check', path.join(folder, file)], { stdio: 'pipe' });
console.log(`PASS: ${files.length} script syntax checks, language/preview URLs, search cache isolation, aborted-request races, retry, native archive pagination and dark Logo markup.`);