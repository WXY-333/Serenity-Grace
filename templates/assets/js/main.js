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

let lenis = null;

var _pageScrollHandlers = [];
function addPageScrollListener(fn, opts) {
  window.addEventListener('scroll', fn, opts);
  _pageScrollHandlers.push({ fn: fn, opts: opts });
}
function clearPageScrollListeners() {
  _pageScrollHandlers.forEach(function(h) {
    window.removeEventListener('scroll', h.fn, h.opts);
  });
  _pageScrollHandlers = [];
}

// ========== PJAX 页面级事件注册表 ==========
// 通过 bindPageEvent 绑定的事件会登记在此，PJAX 切页前由 clearPageEvents() 统一解绑，
// 避免局部刷新时 document/window/内容层监听重复叠加。
var _pageEventBindings = [];
window.__bindPageEvent = function(target, type, handler, options) {
  target.addEventListener(type, handler, options);
  var dispose = function() {
    try { target.removeEventListener(type, handler, options); } catch (e) {}
  };
  _pageEventBindings.push(dispose);
  return dispose;
};
window.__clearPageEvents = function() {
  _pageEventBindings.forEach(function(dispose) {
    try { dispose(); } catch (e) {}
  });
  _pageEventBindings = [];
};
function clearPageEvents() {
  if (typeof window.__clearPageEvents === 'function') window.__clearPageEvents();
}

function bindPageEvent(target, type, handler, options) {
  if (!target || typeof target.addEventListener !== 'function' || typeof handler !== 'function') {
    return function() {};
  }
  if (typeof window.__bindPageEvent === 'function') {
    return window.__bindPageEvent(target, type, handler, options);
  }
  target.addEventListener(type, handler, options);
  return function() {
    try { target.removeEventListener(type, handler, options); } catch (e) {}
  };
}

function initLenis() {
  if (typeof Lenis === 'undefined') return;

  // PJAX：Lenis 属持久层，已存在则不重建（避免 raf 循环叠加），仅 resize
  if (lenis) {
    try { lenis.resize(); } catch (e) {}
    return;
  }
  
  lenis = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    touchMultiplier: 2,
    infinite: false,
    autoResize: true,
    prevent: (node) => {

      if (node.closest && (
        node.closest('[data-popper-placement]') ||
        node.closest('[class*="emoji"]') ||
        node.closest('[class*="picker"]') ||
        node.closest('[class*="popover"]') ||
        node.closest('[role="dialog"]') ||
        node.closest('[role="listbox"]') ||
        node.closest('emoji-picker')
      )) return true;
      return false;
    }
  });

  window.__lenis = lenis;
  
  function raf(time) {
    if (!lenis) return;
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);

  const welcomeOverlay = document.getElementById('welcomeOverlay');
  if (welcomeOverlay && !welcomeOverlay.classList.contains('hidden') && welcomeOverlay.style.display !== 'none') {
    lenis.stop();

    const observer = new MutationObserver(() => {
      if (welcomeOverlay.classList.contains('hidden') || welcomeOverlay.style.display === 'none') {
        if (lenis) lenis.start();
        observer.disconnect();
      }
    });
    observer.observe(welcomeOverlay, { attributes: true, attributeFilter: ['class', 'style'] });
  }

  function patchLenisPrevent() {

    var selectors = [
      '[data-popper-placement]',
      '.emoji-mart',
      '.emoji-mart-scroll',
      'emoji-picker',
      '[class*="emoji"]',
      '[class*="picker"]',
      '[class*="popover"]',
      '[role="dialog"]',
      '[role="listbox"]'
    ];
    selectors.forEach(function(sel) {
      document.querySelectorAll(sel).forEach(function(el) {
        if (!el.hasAttribute('data-lenis-prevent')) {
          el.setAttribute('data-lenis-prevent', '');
        }
      });
    });
  }

  if (window.__lenisObserver) {
    try { window.__lenisObserver.disconnect(); } catch(e) {}
  }
  window.__lenisObserver = new MutationObserver(patchLenisPrevent);
  window.__lenisObserver.observe(document.body, { childList: true, subtree: true });

  initListScrollPassthrough();
}

function initListScrollPassthrough() {
  document.querySelectorAll('.article-feed, .stream-feed').forEach(function(container) {

    if (container.dataset.scrollBound) return;
    container.dataset.scrollBound = 'true';
    
    container.addEventListener('wheel', function(e) {
      var scrollTop = container.scrollTop;
      var scrollHeight = container.scrollHeight;
      var clientHeight = container.clientHeight;
      var maxScroll = scrollHeight - clientHeight;
      var delta = e.deltaY;

      if (maxScroll <= 0) return;

      if (delta < 0 && scrollTop <= 0) return;

      if (delta > 0 && scrollTop >= maxScroll - 1) return;

      e.stopPropagation();
    }, { passive: false });
  });
}

function initPageTransition() {
  const transition = document.getElementById('page-transition');
  if (!transition) return;

  bindPageEvent(document, 'click', (e) => {
    const link = e.target.closest('a[href*="/console"], a[href*="/login"]');
    if (!link) return;
    
    const href = link.getAttribute('href');

    if (link.target === '_blank') return;
    
    e.preventDefault();
    transition.classList.add('active');
    
    setTimeout(() => {
      window.location.href = href;
    }, 300);
  });
}

function cleanLifeDescriptions() {
  document.querySelectorAll('.life-desc').forEach(el => {
    const raw = el.textContent || el.innerText || '';
    const decoder = document.createElement('div');
    decoder.innerHTML = raw;
    const text = (decoder.textContent || decoder.innerText || raw)
      .replace(/\s+/g, ' ')
      .trim();
    const cleaned = text.substring(0, 30);
    el.textContent = cleaned + (text.length > 30 ? '...' : '');
  });
}

function initThemeToggle() {
  const toggle = document.getElementById('theme-toggle');
  if (!toggle) return;
  
  toggle.addEventListener('click', (e) => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    transitionTheme(() => {
      document.documentElement.setAttribute('data-theme', newTheme);
      document.documentElement.setAttribute('data-color-scheme', newTheme);
      localStorage.setItem('color-scheme', newTheme);
      if (typeof window.__applyThemeAccent === 'function') {
        window.__applyThemeAccent();
      }
    }, e.clientX, e.clientY);
  });
}

function transitionTheme(updateCb, x, y) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    updateCb();
    return;
  }
  
  if (document.startViewTransition) {

    var root = document.documentElement;
    root.style.setProperty('--tx', (x || 0) + 'px');
    root.style.setProperty('--ty', (y || 0) + 'px');

    var maxR = Math.hypot(
      Math.max(x || 0, window.innerWidth - (x || 0)),
      Math.max(y || 0, window.innerHeight - (y || 0))
    );
    root.style.setProperty('--tr', maxR + 'px');
    root.classList.add('theme-vt');
    var vt = document.startViewTransition(updateCb);
    vt.finished.finally(function () {
      root.classList.remove('theme-vt');
    });
  } else {
    document.documentElement.classList.add('theme-transitioning');
    updateCb();
    setTimeout(() => {
      document.documentElement.classList.remove('theme-transitioning');
    }, 500);
  }
}

function setMobileSubmenuOpen(group, open) {
  group.classList.toggle('mobile-submenu-open', open);
  group.querySelector('.mobile-submenu-toggle')?.setAttribute('aria-expanded', String(open));
  group.querySelector(':scope > .nav-btn')?.setAttribute('aria-expanded', String(open));
}

function setMobileMenuOpen(open, restoreFocus) {
  var header = document.querySelector('.header');
  var nav = header && header.querySelector('.nav-left');
  var toggle = header && header.querySelector('.menu-toggle');
  if (!header || !nav || !toggle) return;
  open = !!open && window.innerWidth <= 768;
  header.classList.toggle('mobile-nav-open', open);
  nav.classList.toggle('active', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? '收起导航菜单' : '展开导航菜单');
  if (!open) {
    nav.querySelectorAll('.mobile-submenu-open').forEach(function (group) {
      setMobileSubmenuOpen(group, false);
    });
  }
  if (open) {
    header.classList.remove('header-hidden');
    nav.scrollTop = 0;
    nav.querySelector('a[href]')?.focus({ preventScroll: true });
  } else if (restoreFocus) toggle.focus({ preventScroll: true });
}

function toggleMenu() {
  var header = document.querySelector('.header');
  setMobileMenuOpen(header && !header.classList.contains('mobile-nav-open'));
}

function normalizeMobileMenuIcon(toggle) {
  if (toggle.querySelectorAll('.mobile-menu-line').length === 3 &&
      !toggle.querySelector('.mobile-menu-lines, .mobile-menu-cross')) return;
  // A same-version update can leave an older header in the page cache.
  // Normalize its icon once, keeping the button and its event handlers intact.
  var namespace = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  ['top', 'middle', 'bottom'].forEach(function (part) {
    var line = document.createElementNS(namespace, 'path');
    line.setAttribute('class', 'mobile-menu-line mobile-menu-line-' + part);
    line.setAttribute('d', 'M4 12h16');
    line.setAttribute('stroke-linecap', 'round');
    svg.appendChild(line);
  });
  toggle.replaceChildren(svg);
}

function initMobileNavigation() {
  var header = document.querySelector('.header');
  var nav = header && header.querySelector('.nav-left');
  var toggle = header && header.querySelector('.menu-toggle');
  if (!header || !nav || !toggle || header.dataset.mobileNavReady) return;
  normalizeMobileMenuIcon(toggle);
  header.dataset.mobileNavReady = 'true';
  header.classList.add('mobile-nav-ready');
  toggle.addEventListener('click', toggleMenu);
  nav.querySelectorAll('.nav-dropdown').forEach(function (group, index) {
    var button = group.querySelector('.mobile-submenu-toggle');
    var submenu = group.querySelector('.nav-dropdown-menu');
    if (!button || !submenu) return;
    submenu.id = submenu.id || 'serenity-mobile-submenu-' + index;
    button.setAttribute('aria-controls', submenu.id);
    var parent = group.querySelector(':scope > .nav-btn');
    if (parent) {
      parent.setAttribute('aria-controls', submenu.id);
      parent.setAttribute('aria-expanded', 'false');
    }
    function toggleSubmenu(event) {
      if (window.innerWidth > 768) return;
      event.preventDefault();
      event.stopPropagation();
      var open = !group.classList.contains('mobile-submenu-open');
      nav.querySelectorAll('.mobile-submenu-open').forEach(function (other) {
        setMobileSubmenuOpen(other, false);
      });
      setMobileSubmenuOpen(group, open);
    }
    button.addEventListener('click', toggleSubmenu);
    if (parent) {
      parent.addEventListener('click', function (event) {
        // First tap reveals children; a second tap on the open parent follows its link.
        if (window.innerWidth <= 768 && !group.classList.contains('mobile-submenu-open')) {
          toggleSubmenu(event);
        }
      });
      parent.addEventListener('keydown', function (event) {
        if (window.innerWidth <= 768 && event.key === ' ') {
          event.preventDefault();
          parent.click();
        }
      });
    }
  });
  nav.addEventListener('click', function (event) {
    if (event.target.closest('a[href]')) setMobileMenuOpen(false);
  });
  document.addEventListener('pointerdown', function (event) {
    if (!nav.contains(event.target) && !toggle.contains(event.target)) setMobileMenuOpen(false);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && header.classList.contains('mobile-nav-open')) {
      event.preventDefault();
      setMobileMenuOpen(false, true);
    }
  });
  document.addEventListener('focusin', function (event) {
    if (!nav.contains(event.target) && !toggle.contains(event.target)) setMobileMenuOpen(false);
  });
  window.matchMedia('(max-width: 768px)').addEventListener('change', function () {
    setMobileMenuOpen(false);
  });
  window.addEventListener('pagehide', function () { setMobileMenuOpen(false); });
}

function initHeaderScroll() {
  const header = document.querySelector('.header');
  if (!header) return;

  // 幂等守卫：header 在持久层，PJAX 下只需绑定一次
  if (initHeaderScroll._bound) return;
  initHeaderScroll._bound = true;

  let ticking = false;
  let lastScroll = 0;
  
  window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;
    
    if (!ticking) {
      window.requestAnimationFrame(() => {
        if (header.classList.contains('mobile-nav-open')) {
          header.classList.remove('header-hidden');
        } else if (currentScroll > lastScroll + 5 && currentScroll > 100) {
          header.classList.add('header-hidden');
        } else if (currentScroll < lastScroll - 5) {
          header.classList.remove('header-hidden');
        }
        
        if (currentScroll > 50) {
          header.classList.add('scrolled');
        } else {
          header.classList.remove('scrolled');
        }
        
        lastScroll = currentScroll;
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    bindPageEvent(anchor, 'click', function(e) {
      const href = this.getAttribute('href');
      if (href === '#') return;
      
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        if (lenis) {
          lenis.scrollTo(target, { offset: 0, duration: 1.2 });
        } else {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  });
}

function initMenuClose() {
  initMobileNavigation();
}

function bindSwiperMediaRefresh(root, swiper) {
  if (!root || !swiper) return;

  function resizePage() {
    try { swiper.update(); } catch (e) {}
    try { if (lenis) lenis.resize(); } catch (e) {}
  }

  root.querySelectorAll('img, video').forEach(function(media) {
    var isVideo = media.tagName === 'VIDEO';
    var isReady = isVideo ? media.readyState >= 1 : media.complete;
    if (isReady) return;

    var eventName = isVideo ? 'loadeddata' : 'load';

    media.addEventListener(eventName, resizePage, { once: true });
    media.addEventListener('error', resizePage, { once: true });
  });

  window.requestAnimationFrame(function() {
    resizePage();
  });
}

function initMemoSlider() {
  var memoEl = document.querySelector('.memo-swiper');
  if (!memoEl || typeof Swiper === 'undefined') return;

  // PJAX 切页：先销毁旧实例，避免重复初始化 + autoplay/observer 泄漏
  if (window.__memoSwiper) {
    try { window.__memoSwiper.destroy(true, true); } catch (e) {}
    window.__memoSwiper = null;
  }

  var memoSwiper = new Swiper('.memo-swiper', {
    slidesPerView: 'auto',
    spaceBetween: 12,
    freeMode: true,
    grabCursor: true,
    observer: true,
    observeParents: true,
    watchOverflow: true,
    updateOnWindowResize: true,
    mousewheel: { forceToAxis: true },
    navigation: {
      prevEl: '.memo-swiper-prev',
      nextEl: '.memo-swiper-next'
    },
    autoplay: {
      delay: 4000,
      disableOnInteraction: false,
      pauseOnMouseEnter: true
    },
    breakpoints: {
      768: { spaceBetween: 16 }
    }
  });

  window.__memoSwiper = memoSwiper;
  bindSwiperMediaRefresh(memoEl, memoSwiper);
}

function initMobileDropdowns() {
  // Reset disclosure state after page navigation.
  setMobileMenuOpen(false);
}

// ========== 初始化分组（PJAX 支持） ==========
// initOnce：绑定持久层（header/back-to-top/lenis 等），只执行一次
// initPage：针对 #pjax-main 内容层，首次加载与每次 PJAX 切页都执行
function initOnce() {
  initLenis();
  initThemeToggle();
  initHeaderScroll();
  initMobileNavigation();
}

function initPage(isPjax) {
  initSmoothScroll();
  initMenuClose();
  initBackToTop();
  initPageTransition();
  initMobileDropdowns();
  initMemoSlider();
  initHeroBackground();
  initTypewriter();
  initDragScroll();
  cleanLifeDescriptions();
  sortStreamFeed();

  if (typeof AOS !== 'undefined') {
    if (window.__aosInited) {
      // PJAX 切页：body 已有 aos-initialized，新内容的 [data-aos] 初始 opacity:0
      // 且 base.css 的兜底动画被禁用，必须主动让新元素显示，避免整页空白。
      var container = document.getElementById('pjax-main') || document;
      container.querySelectorAll('[data-aos]').forEach(function (el) {
        // Moments retain scroll-triggered reveals after PJAX navigation.
        if (!el.closest('.moments-page')) el.classList.add('aos-animate');
      });
      if (typeof AOS.refreshHard === 'function') {
        AOS.refreshHard();
      } else if (typeof AOS.refresh === 'function') {
        AOS.refresh();
      }
    } else {
      AOS.init({
        duration: 800,
        easing: 'ease-out-cubic',
        once: true,
        offset: 50,
        delay: 0,
        anchorPlacement: 'top-bottom'
      });
      window.__aosInited = true;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initOnce();
  initPage(false);
});

// PJAX 切页钩子：进场时重跑内容层初始化（离场清理由 pjax.js 框架统一处理 +
// clearPageScrollListeners / __clearPageEvents 覆盖；Swiper/Typewriter 各自在
// 重新 init 时先销毁旧实例，已具备幂等）
// 用全局队列模式，避免与 pjax.js 的脚本加载顺序耦合。
window.__pjaxPageInit = window.__pjaxPageInit || [];
window.__pjaxPageInit.push(function () {
  initPage(true);
  try { if (lenis) lenis.resize(); } catch (e) {}
});

function sortStreamFeed() {
  const feed = document.getElementById('stream-feed');
  if (!feed) return;
  
  const rows = Array.from(feed.querySelectorAll('.stream-row[data-time]'));
  if (rows.length === 0) return;
  
  rows.sort((a, b) => {
    const timeA = a.getAttribute('data-time') || '';
    const timeB = b.getAttribute('data-time') || '';
    return timeB.localeCompare(timeA);
  });
  
  rows.forEach(row => feed.appendChild(row));
}

function initHeroBackground() {
  const heroBackground = document.querySelector('.hero-background');
  if (!heroBackground) return;
  
  const heroBackgroundMedia = heroBackground.querySelectorAll('.hero-background-img');
  if (!heroBackgroundMedia || heroBackgroundMedia.length === 0) return;
  
  // 立即根据当前滚动位置设置状态（防止刷新时闪烁）
  var lastProgress = -1;
  function updateBackground() {
    const scrollY = window.pageYOffset;
    const windowHeight = window.innerHeight;
    const scrollProgress = Math.min(scrollY / windowHeight, 1);

    // 进度无变化（已滚过首屏停在 1，或停在 0）时跳过，避免对全屏背景图持续重算高斯模糊
    if (scrollProgress === lastProgress) return;
    lastProgress = scrollProgress;

    const blurAmount = scrollProgress * 20;
    const opacity = 1 - scrollProgress;

    heroBackgroundMedia.forEach((el) => {
      el.style.filter = `blur(${blurAmount}px)`;
      el.style.opacity = opacity;
    });
  }
  
  // 立即执行一次
  updateBackground();
  
  let ticking = false;
  
  var handler = () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        updateBackground();
        ticking = false;
      });
      ticking = true;
    }
  };
  addPageScrollListener(handler, { passive: true });
}

function initBackToTop() {
  const btn = document.getElementById('back-to-top');
  if (!btn) return;
  
  addPageScrollListener(() => {
    if (window.pageYOffset > 300) {
      btn.classList.add('visible');
    } else {
      btn.classList.remove('visible');
    }
  }, { passive: true });
  
  bindPageEvent(btn, 'click', () => {
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.5 });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
}

function initTypewriter() {
  const textElement = document.querySelector('.typewriter-text');
  if (!textElement) return;

  // PJAX 切页：清除上一页遗留的打字机定时器链
  if (window.__typewriterTimer) {
    clearTimeout(window.__typewriterTimer);
    window.__typewriterTimer = null;
  }

  const text = textElement.getAttribute('data-text') || textElement.textContent;
  const enableBackspace = textElement.getAttribute('data-backspace') === 'true';
  textElement.textContent = '';

  let charIndex = 0;
  const typingSpeed = 150;
  const backspaceSpeed = 80;
  const pauseAfterType = 4000;
  const pauseAfterBackspace = 1000;

  function type() {
    if (charIndex < text.length) {
      textElement.textContent += text.charAt(charIndex);
      charIndex++;
      window.__typewriterTimer = setTimeout(type, typingSpeed);
    } else if (enableBackspace) {
      window.__typewriterTimer = setTimeout(backspace, pauseAfterType);
    }
  }

  function backspace() {
    if (charIndex > 0) {
      charIndex--;
      textElement.textContent = text.substring(0, charIndex);
      window.__typewriterTimer = setTimeout(backspace, backspaceSpeed);
    } else {
      window.__typewriterTimer = setTimeout(type, pauseAfterBackspace);
    }
  }

  window.__typewriterTimer = setTimeout(type, 500);
}

function initDragScroll() {
  var lifeEl = document.querySelector('.life-swiper');
  if (!lifeEl || typeof Swiper === 'undefined') return;

  // PJAX 切页：先销毁旧实例
  if (window.__lifeSwiper) {
    try { window.__lifeSwiper.destroy(true, true); } catch (e) {}
    window.__lifeSwiper = null;
  }

  var lifeSwiper = new Swiper('.life-swiper', {
    slidesPerView: 'auto',
    spaceBetween: 16,
    freeMode: {
      enabled: true,
      momentum: true,
      momentumRatio: 0.8
    },
    grabCursor: true,
    observer: true,
    observeParents: true,
    watchOverflow: true,
    updateOnWindowResize: true,
    mousewheel: { forceToAxis: true }
  });

  window.__lifeSwiper = lifeSwiper;
  bindSwiperMediaRefresh(lifeEl, lifeSwiper);
}

// ========== 全局工具函数 ==========

/** 将 HTML 字符串转为纯文本 */
function htmlToText(html) {
  var temp = document.createElement('div');
  temp.innerHTML = html;
  return temp.textContent || temp.innerText || '';
}

/** 转义 HTML 特殊字符，防止 XSS */
function escapeHtml(text) {
  var div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
