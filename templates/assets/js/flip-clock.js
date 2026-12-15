(function () {
  'use strict';
  function initFlipClocks() {
  if (!matchMedia('(min-width: 1025px)').matches) return;
  document.querySelectorAll('.flip-clock').forEach(clock => {
    if (clock.dataset.ready) return;
    clock.dataset.ready = 'true';
    const digits = Array.from(clock.querySelectorAll('.flip'));
    const flips = new Set();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let timer, previous = '', stopped = false;
    function update() {
      if (stopped) return;
      if (!matchMedia('(min-width: 1025px)').matches) { timer=setTimeout(update,1000); return; }
      const now = new Date();
      const parts = [now.getHours(),now.getMinutes(),now.getSeconds()].map(value=>String(value).padStart(2,'0'));
      const current = parts.join('');
      clock.setAttribute('aria-label', parts.join(':'));
      digits.forEach((digit,index) => {
        const front=digit.querySelector('.front'), back=digit.querySelector('.back');
        if (current[index]===previous[index]) return;
        if (!previous || reduced.matches || document.hidden) {
          digit.classList.remove('running');
          front.dataset.number=back.dataset.number=current[index];
          return;
        }
        front.dataset.number=previous[index];
        back.dataset.number=current[index];
        digit.classList.add('running');
        const finish=setTimeout(()=>{
          flips.delete(finish);
          digit.classList.remove('running');
          front.dataset.number=current[index];
        },600);
        flips.add(finish);
      });
      previous=current;
      timer=setTimeout(update,1000-(Date.now()%1000));
    }
    function resume() { if (!document.hidden) { clearTimeout(timer); previous=''; update(); } }
    document.addEventListener('visibilitychange',resume);
    update();
    if(typeof window.__pjaxOnLeave==='function')window.__pjaxOnLeave(()=>{
      stopped=true;clearTimeout(timer);flips.forEach(clearTimeout);
      document.removeEventListener('visibilitychange',resume);
    });
  });
  }
  (window.__pjaxPageInit = window.__pjaxPageInit || []).push(initFlipClocks);
  initFlipClocks();
  matchMedia('(min-width: 1025px)').addEventListener('change',initFlipClocks);
})();
