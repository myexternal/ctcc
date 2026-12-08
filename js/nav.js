// Sub-pages: the same menu as the home page. Desktop rail marks the current page; phone menu is a bottom sheet.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const rail = $('.rail');
if (rail) {
  const mark = $('.mark', rail);
  const place = () => {
    const a = $('ol a[aria-current="true"]', rail);
    if (a && mark) { mark.style.height = a.offsetHeight * 0.5 + 'px'; mark.style.transform = `translateY(${a.parentElement.offsetTop + a.offsetHeight * 0.25}px)`; }
  };
  place(); addEventListener('resize', place); document.fonts?.ready.then(place);
}

const sheet = $('#sheet'), menuBtn = $('.menu-btn');
if (sheet && menuBtn) {
  let lastFocus = null;
  const open = () => {
    lastFocus = document.activeElement; sheet.hidden = false; void sheet.offsetHeight;
    requestAnimationFrame(() => { document.body.classList.add('sheet-open'); menuBtn.setAttribute('aria-expanded', 'true'); $('a', sheet).focus({ preventScroll: true }); });
  };
  const close = () => {
    document.body.classList.remove('sheet-open'); menuBtn.setAttribute('aria-expanded', 'false');
    sheet.style.transform = ''; sheet.style.transition = '';
    setTimeout(() => { if (!document.body.classList.contains('sheet-open')) sheet.hidden = true; }, 440);
    lastFocus && lastFocus.focus({ preventScroll: true });
  };
  menuBtn.addEventListener('click', open);
  $('.scrim').addEventListener('click', close);
  $$('a', sheet).forEach((a) => a.addEventListener('click', () => close()));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('sheet-open')) close(); });

  // drag down to dismiss, with a rubber band upward
  let y0 = 0, dy = 0, drag = false, hist = [];
  sheet.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button') && e.pointerType === 'mouse') return;
    drag = true; y0 = e.clientY; dy = 0; hist = [{ y: y0, t: performance.now() }];
    sheet.setPointerCapture(e.pointerId); sheet.style.transition = 'none';
  });
  sheet.addEventListener('pointermove', (e) => {
    if (!drag) return;
    dy = e.clientY - y0; hist.push({ y: e.clientY, t: performance.now() }); if (hist.length > 6) hist.shift();
    const v = dy < 0 ? -(Math.abs(dy) * 60) / (60 + Math.abs(dy)) : dy;
    sheet.style.transform = `translateY(${v}px)`;
  });
  const end = () => {
    if (!drag) return; drag = false; sheet.style.transition = '';
    const a = hist[0], b = hist[hist.length - 1]; const vel = (b.y - a.y) / Math.max(1, b.t - a.t);
    if (Math.abs(dy) < 6) { sheet.style.transform = ''; return; }
    if (dy > sheet.offsetHeight * 0.3 || vel > 0.5) close(); else sheet.style.transform = '';
  };
  sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
}
