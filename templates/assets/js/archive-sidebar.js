import { initSidebarFollow } from './sidebar-follow.js';

(function () {
  'use strict';
  // Below 901px the archive sidebar becomes a static two-column grid.
  const desktop = matchMedia('(min-width: 901px)');
  function initArchiveSidebarFollow() {
    const sidebar = document.querySelector('.archive-sidebar');
    if (!sidebar || !desktop.matches) return;
    // Below 901px the archive sidebar becomes a static two-column grid.
    initSidebarFollow(sidebar, {
      media: '(min-width: 901px)',
      reserve: document.querySelector('.archive-main')
    });
  }
  if (!window.__serenityArchiveSidebarFollowInit) {
    window.__serenityArchiveSidebarFollowInit = initArchiveSidebarFollow;
    (window.__pjaxPageInit = window.__pjaxPageInit || []).push(initArchiveSidebarFollow);
    desktop.addEventListener('change', initArchiveSidebarFollow);
  }
  // Modules run before the deferred scripts, so wait until the PJAX hooks exist.
  if (document.readyState === 'complete') {
    initArchiveSidebarFollow();
  } else {
    document.addEventListener('DOMContentLoaded', initArchiveSidebarFollow, { once: true });
  }
})();
