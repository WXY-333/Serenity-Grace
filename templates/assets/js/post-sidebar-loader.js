// Hidden sidebars keep their markup, but download no media or widget modules.
const desktop = matchMedia('(min-width: 1025px)');
const pending = new Map();
function stylesheet(name) {
  const href = new URL(`../css/${name}.css`, import.meta.url).href;
  if ([...document.querySelectorAll('link[rel="stylesheet"]')].some(link => link.href === href)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}
function widget(name, css) {
  if (css) stylesheet(name);
  if (pending.has(name)) return;
  const promise = import(`./${name}.js`).catch(error => {
    pending.delete(name);
    console.warn(`Sidebar widget could not load: ${name}`, error);
  });
  pending.set(name, promise);
}
function initSidebarAssets() {
  if (!desktop.matches) return;
  const sidebar = document.querySelector('.post-sidebar');
  if (!sidebar) return;
  if (sidebar.querySelector('.author-avatar-rainbow')) stylesheet('author-avatar-rainbow');
  widget('post-sidebar');
  if (sidebar.querySelector('img[data-sidebar-src], .author-card-cover')) widget('author-cover');
  if (sidebar.querySelector('.author-name')) widget('author-particles');
  if (sidebar.querySelector('.flip-clock')) widget('flip-clock', true);
  if (sidebar.querySelector('.cat-tap')) widget('cat-tap', true);
  if (sidebar.querySelector('.widget-tags-sphere')) widget('tag-sphere');
}
desktop.addEventListener('change', initSidebarAssets);
(window.__pjaxPageInit = window.__pjaxPageInit || []).push(initSidebarAssets);
initSidebarAssets();
