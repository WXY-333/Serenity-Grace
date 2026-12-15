/**
 * Theme: theme-Serenity
 * Author: Serenity
 * Build: 2026-10-01 20:34:46
 * Fingerprint: 9ac9d5b43683cf67
 * Copyright (c) 2026 Serenity. All rights reserved.
 */

/**
 * Theme: theme-Serenity
 * Author: Serenity
 * Build: 2026-08-31 17:36:31
 * Fingerprint: 897f796e1b7f0d91
 * Copyright (c) 2026 Serenity. All rights reserved.
 */

/**
 * Theme: theme-Serenity
 * Author: Serenity
 * Build: 2026-07-05 00:01:15
 * Fingerprint: 1a93cc3686d739b8
 * Copyright (c) 2026 Serenity. All rights reserved.
 */

// 图库页面 - 筛选、灯箱、加载动画

function initPhotosPage() {
  'use strict';

  if (window.__photosCleanup) {
    window.__photosCleanup();
  }

  var filterBtns = document.querySelectorAll('.filter-btn');
  var photoItems = document.querySelectorAll('.photo-item');
  var masonry = document.getElementById('photos-masonry');

  if (!masonry) return;

  // Reflowing CSS columns changes AOS offsets as each image gets its real height.
  // Refresh on the next frame rather than waiting for a scroll/resize event.
  var refreshFrame = 0;
  function refreshPositions() {
    if (refreshFrame) return;
    refreshFrame = requestAnimationFrame(function() {
      refreshFrame = 0;
      if (window.AOS && typeof AOS.refresh === 'function') AOS.refresh();
    });
  }
  function revealImage(img) {
    var wrapper = img.closest('.photo-wrapper');
    if (wrapper) wrapper.classList.add('img-loaded');
    var item = img.closest('.photo-item');
    if (item) item.classList.add('aos-animate');
    refreshPositions();
  }

  // ========== 分组筛选 ==========
  function handleFilter(e) {
    var btn = e.target.closest('.filter-btn');
    if (!btn) return;
    var group = btn.dataset.group;
    filterBtns.forEach(function(b) { b.classList.remove('active'); });
    btn.classList.add('active');
    photoItems.forEach(function(item) {
      if (group === 'all' || item.dataset.group === group) {
        item.classList.remove('hidden');
      } else {
        item.classList.add('hidden');
      }
    });
    refreshPositions();
  }

  var filterContainer = document.querySelector('.photos-filter');
  if (filterContainer) {
    filterContainer.addEventListener('click', handleFilter);
  }

  // ========== 图片加载淡入 ==========
  var imgs = masonry.querySelectorAll('.photo-wrapper img');
  imgs.forEach(function(img) {
    var w = img.closest('.photo-wrapper');
    if (img.complete && img.naturalHeight > 0) {
      revealImage(img);
    } else {
      img.addEventListener('load', function() {
        revealImage(img);
      });
      img.addEventListener('error', function() {
        revealImage(img);
      });
    }
  });

  // ========== 灯箱 ==========
  if (!window.__photosLightbox && typeof SerenityLightbox !== 'undefined') {
    window.__photosLightbox = SerenityLightbox.create({
      className: 'photo-lightbox',
      delegateSelector: '.photo-wrapper img'
    });
  }

  // ========== 清理 ==========
  window.__photosCleanup = function() {
    cancelAnimationFrame(refreshFrame);
    if (filterContainer) {
      filterContainer.removeEventListener('click', handleFilter);
    }
    window.__photosCleanup = null;
  };

  // 注册 PJAX 离场清理
  if (typeof window.__pjaxOnLeave === 'function') {
    window.__pjaxOnLeave(function () {
      if (window.__photosCleanup) window.__photosCleanup();
    });
  }
}

// 首次加载初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPhotosPage);
} else {
  initPhotosPage();
}
