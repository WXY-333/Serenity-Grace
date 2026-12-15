import { simulateSnake } from './snake-evolution/engine.js';
import { renderAnimatedSVG, renderStaticSVG } from './snake-evolution/renderer.js';

import { contributionGrid } from './projects-snake-data.js';
export { contributionGrid } from './projects-snake-data.js';


function initProjectSnake() {
  const panel = document.getElementById('projectsSnake');
  if (!panel || panel.dataset.ready) return;
  let config;
  const configElement = panel.querySelector('.projects-snake-config');
  config = { ...configElement.dataset };
  panel.dataset.ready = 'true';
  const username = String(config.username || '').trim();
  const summary = panel.querySelector('.projects-snake-summary');
  const chart = panel.querySelector('.projects-snake-chart');
  const account = panel.querySelector('.projects-snake-account');
  chart.replaceChildren();
  account.hidden = true;
  panel.classList.remove('is-pending');
  const abort = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frames, grid, stopped = false, drawFrame = 0, previousPalette, previousStatic;

  function place() {
    const projectGrid = document.getElementById('projectsGrid');
    if (projectGrid && panel.nextElementSibling !== projectGrid) projectGrid.before(panel);
    if (typeof AOS !== 'undefined') AOS.refresh();
  }
  place();
  document.addEventListener('projects:rendered', place, { signal: abort.signal });
  // Resolve colors to RGB before handing them to the SVG renderer. No raw
  // configuration values or remote SVG markup are inserted into the document.
  function color(value, fallback) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    context.fillStyle = fallback;
    if (value && CSS.supports('color', value)) context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }
  const rgb = values => `rgb(${values.map(Math.round).join(',')})`;
  const mix = (a, b, amount) => rgb(a.map((v, i) => v * (1 - amount) + b[i] * amount));
  function render() {
    drawFrame = 0;
    if (!grid || stopped) return;
    const style = getComputedStyle(panel);
    const dark = document.documentElement.dataset.theme === 'dark';
    const accent = color(config[dark ? 'darkColor' : 'lightColor'], style.getPropertyValue('--color-accent').trim() || '#79cfe5');
    const background = color(style.getPropertyValue('--color-bg-soft').trim(), dark ? '#242430' : '#f3f4f6');
    const ink = color(config[dark ? 'darkSnakeColor' : 'lightSnakeColor'], style.getPropertyValue('--color-text').trim() || (dark ? '#ffffff' : '#24292f'));
    const empty = mix(background, ink, dark ? 0.12 : 0.08);
    const levels = [0.28, 0.5, 0.75, 1].map(amount => mix(background, accent, amount));
    const options = {
      width: grid.weeks.length, height: 7,
      palette: { name: 'Serenity', background: 'transparent', empty, levels, snake: { head: rgb(ink), body: mix(ink, accent, 0.25), tail: rgb(accent) } },
      frameDelay: Math.max(40, Math.min(400, Number(config.frameDelay) || 100)), loop: true
    };
    const isStatic = reduced.matches || grid.totalContributions === 0;
    const palette = [empty, ...levels, options.palette.snake.head, options.palette.snake.body, options.palette.snake.tail];
    const existing = chart.querySelector('svg');
    if (existing && previousStatic === isStatic) {
      // Recolor the live SVG, including SMIL fill values, without replacing its
      // nodes or resetting the animation clock on root class/style mutations.
      const replacements = new Map(previousPalette.map((value, i) => [value, palette[i]]));
      if (previousPalette.some((value, i) => value !== palette[i])) {
        existing.querySelectorAll('[fill]').forEach(node => {
          const value = replacements.get(node.getAttribute('fill'));
          if (value) node.setAttribute('fill', value);
        });
        existing.querySelectorAll('animate[attributeName="fill"]').forEach(node => {
          node.setAttribute('values', node.getAttribute('values').split(';').map(value => replacements.get(value) || value).join(';'));
        });
      }
      previousPalette = palette;
      panel.style.setProperty('--snake-empty', empty);
      levels.forEach((level, i) => panel.style.setProperty(`--snake-level-${i + 1}`, level));
      return;
    }
    previousPalette = palette;
    previousStatic = isStatic;
    const markup = isStatic
      ? renderStaticSVG(grid, { segments: [], length: 0 }, options)
      : renderAnimatedSVG(frames, options);
    chart.innerHTML = markup;
    const calendar = document.createElement('div');
    calendar.className = 'projects-snake-calendar';
    const weekdays = document.createElement('div');
    weekdays.className = 'projects-snake-weekdays';
    for (const text of ['周一', '周三', '周五']) {
      const label = document.createElement('span'); label.textContent = text; weekdays.append(label);
    }
    const main = document.createElement('div'); main.className = 'projects-snake-calendar-main';
    const months = document.createElement('div'); months.className = 'projects-snake-months';
    months.style.setProperty('--snake-weeks', grid.weeks.length);
    let previousMonth = '';
    grid.weeks.forEach((week, index) => {
      const date = week.find(day => day.date)?.date;
      const month = date?.slice(0, 7);
      if (index === 0 && Number(date?.slice(8, 10)) > 21) { previousMonth = month; return; }
      if (month && month !== previousMonth && index < grid.weeks.length - 2) {
        const label = document.createElement('span');
        label.textContent = `${Number(date.slice(5, 7))}月`;
        label.style.gridColumn = `${index + 1} / span 3`;
        label.style.gridRow = '1';
        months.append(label); previousMonth = month;
      }
    });
    const image = chart.firstElementChild;
    main.append(months, image); calendar.append(weekdays, main); chart.append(calendar);
    const svg = chart.querySelector('svg');
    svg.setAttribute('aria-hidden', 'true');
    const pause = () => {
      if (document.hidden || !visible) svg.pauseAnimations?.();
      else svg.unpauseAnimations?.();
    };
    pauseMedia = pause;
    pause();
    panel.style.setProperty('--snake-empty', empty);
    levels.forEach((level, i) => panel.style.setProperty(`--snake-level-${i + 1}`, level));
  }
  let visible = true, pauseMedia = () => {};
  function scheduleRender() { if (!drawFrame) drawFrame = requestAnimationFrame(render); }
  const observer = new MutationObserver(scheduleRender);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style', 'class'] });
  const visibility = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; pauseMedia(); });
  visibility.observe(panel);
  document.addEventListener('visibilitychange', () => pauseMedia(), { signal: abort.signal });
  reduced.addEventListener('change', scheduleRender, { signal: abort.signal });

  // All visitors use the snapshot saved by the administrator. No contribution
  // API requests or browser-local data caches run on the public page.
  try {
    const snapshot = JSON.parse(config.snapshot || 'null');
    if (!snapshot || String(snapshot.username).toLowerCase() !== username.toLowerCase()) {
      throw new Error('No matching snapshot');
    }
    grid = contributionGrid(snapshot.data);
    frames = grid.totalContributions ? simulateSnake(grid, { frameMode: 'every' }) : [];
    summary.textContent = `最近一年 · ${grid.totalContributions.toLocaleString()} 次贡献`;
    summary.title = `数据更新于 ${new Date(snapshot.updatedAt).toLocaleString()}`;
    const days = snapshot.data.contributions.slice().sort((a, b) => a.date.localeCompare(b.date));
    let longest = 0, running = 0;
    for (const day of days) { running = day.count > 0 ? running + 1 : 0; longest = Math.max(longest, running); }
    let end = days.length - 1;
    if (days[end]?.count === 0 && days[end]?.date === new Date(snapshot.updatedAt).toISOString().slice(0, 10)) end--;
    let current = 0;
    while (end >= 0 && days[end--].count > 0) current++;
    const stats = panel.querySelector('.projects-snake-streaks');
    if (stats) stats.textContent = `最长连续贡献 ${longest} 天　·　最近连续贡献 ${current} 天`;
    const avatar = document.createElement('img');
    const avatarSources = [...new Set([config.avatar?.trim(), snapshot.avatar, config.siteLogo?.trim()].filter(Boolean))];
    let avatarIndex = 0;
    if (avatarSources.length) avatar.src = avatarSources[avatarIndex];
    else avatar.hidden = true;
    avatar.width = avatar.height = 22;
    avatar.alt = '';
    avatar.decoding = 'async';
    avatar.addEventListener('error', () => {
      if (++avatarIndex < avatarSources.length) avatar.src = avatarSources[avatarIndex];
      else avatar.hidden = true;
    }, { signal: abort.signal });
    const label = document.createElement('span');
    label.textContent = `@${username}`;
    account.replaceChildren(avatar, label);
    account.href = `https://github.com/${encodeURIComponent(username)}`;
    account.hidden = false;
    render();
  } catch (_) {
    summary.textContent = '贡献记录准备中';
    panel.classList.add('is-pending');
  }
  if (typeof window.__pjaxOnLeave === 'function') window.__pjaxOnLeave(() => {
    stopped = true;
    abort.abort();
    observer.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(drawFrame);
    chart.querySelector('svg')?.pauseAnimations?.();
    delete panel.dataset.ready;
  });
}

initProjectSnake();
(window.__pjaxPageInit = window.__pjaxPageInit || []).push(initProjectSnake);
