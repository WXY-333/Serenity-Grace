import { isVideo, backgroundVideo, releaseVideo } from './about-background.js';
const desktop = matchMedia('(min-width: 1025px)');

function initAuthorCovers() {
  if (!desktop.matches) return;
  document.querySelectorAll('.post-sidebar img[data-sidebar-src]:not(.author-card-cover img)').forEach(image => {
    if (!image.hasAttribute('src')) image.src = image.dataset.sidebarSrc;
  });
  document.querySelectorAll('.author-card-cover').forEach(cover => {
    if (cover.dataset.mediaReady) return;
    const image = cover.querySelector('img');
    if (!image) return;
    const source = image.dataset.sidebarSrc || image.currentSrc || image.src;
    image.dataset.sidebarSrc = source;
    cover.dataset.mediaReady = 'true';
    const abort = new AbortController();
    const widget = cover.closest('.sidebar-widget');
    const avatar = widget?.querySelector('.author-avatar');
    const resize = new ResizeObserver(() => {
      if (!avatar) return;
      // offset coordinates are unaffected by the widget's entrance animation.
      const author = avatar.closest('.widget-author');
      const frame = avatar.closest('.author-avatar-frame') || avatar;
      cover.style.setProperty('--author-cover-height', `${author.offsetTop + frame.offsetTop + frame.offsetHeight}px`);
    });
    if (avatar) { resize.observe(widget); resize.observe(avatar); }
    const hide = () => {
      cover.hidden = true;
      cover.closest('.sidebar-widget')?.classList.remove('has-author-cover');
    };
    let cleanup;
    if (isVideo(source)) {
      const video = backgroundVideo(source);
      let visible = true;
      const play = () => {
        if (visible && !document.hidden && !cover.hidden) video.play().catch(() => {});
        else video.pause();
      };
      const observer = new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        play();
      });
      cleanup = () => {
        observer.disconnect();
        abort.abort();
        releaseVideo(video);
        image.removeAttribute('src');
        if (video.isConnected) video.replaceWith(image);
      };
      video.addEventListener('error', () => { hide(); cleanup(); }, { once: true, signal: abort.signal });
      image.replaceWith(video);
      observer.observe(cover);
      document.addEventListener('visibilitychange', play, { signal: abort.signal });
      document.addEventListener('pointerdown', play, { signal: abort.signal });
      play();
    } else {
      // Native img rendering preserves GIF animation without a canvas decoder.
      image.addEventListener('error', hide, { once: true, signal: abort.signal });
      if (!image.hasAttribute('src')) image.src = source;
      if (image.complete && !image.naturalWidth) hide();
      cleanup = () => abort.abort();
    }
    const dispose = () => { resize.disconnect(); cleanup(); delete cover.dataset.mediaReady; };
    desktop.addEventListener('change', () => { if (!desktop.matches) dispose(); }, { signal: abort.signal });
    if (typeof window.__pjaxOnLeave === 'function') window.__pjaxOnLeave(dispose);
  });
}

initAuthorCovers();
desktop.addEventListener('change', () => { if (desktop.matches) initAuthorCovers(); });
(window.__pjaxPageInit = window.__pjaxPageInit || []).push(initAuthorCovers);
