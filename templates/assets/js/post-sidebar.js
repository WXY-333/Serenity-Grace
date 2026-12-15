import { initSidebarFollow } from './sidebar-follow.js';

(function () {
  'use strict';
  function initPostSidebarFollow() {
    const sidebar = document.querySelector('.post-sidebar');
    if (!sidebar) return;
    initSidebarFollow(sidebar);
  }
  if (!window.__serenitySidebarFollowInit) {
    window.__serenitySidebarFollowInit = initPostSidebarFollow;
    (window.__pjaxPageInit = window.__pjaxPageInit || []).push(initPostSidebarFollow);
  }
  window.__serenitySidebarFollowInit();
})();
