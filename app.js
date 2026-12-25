const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

/* Name: letters thin out around the pointer */
{
  const h1 = $('h1');
  let i = 0;
  $$('span', h1).forEach(line => {
    line.innerHTML = [...line.textContent].map(c => c === ' ' ? ' ' : `<b style="--i:${i++}">${c}</b>`).join('');
  });
  if (mouse && !calm) {
    const letters = $$('b', h1).map(el => ({ el, now: 0, to: 0 }));
    let busy = false;
    const measure = () => letters.forEach(l => {
      l.el.style.fontVariationSettings = '';
      l.x = l.el.offsetLeft + l.el.offsetWidth / 2;
      l.y = l.el.offsetTop + l.el.offsetHeight / 2;
    });
    const draw = () => {
      busy = false;
      letters.forEach(l => {
        l.now += (l.to - l.now) * .16;
        if (Math.abs(l.to - l.now) > .004) busy = true; else l.now = l.to;
        l.el.style.fontVariationSettings = l.now ? `"wdth" ${125 - 50 * l.now}, "wght" ${850 - 600 * l.now}` : '';
      });
      if (busy) requestAnimationFrame(draw);
    };
    const wake = () => { if (!busy) { busy = true; requestAnimationFrame(draw); } };
    h1.style.position = 'relative';
    document.fonts.ready.then(() => setTimeout(measure, 1700));
    addEventListener('resize', measure);
    h1.addEventListener('pointermove', e => {
      const r = h1.getBoundingClientRect(), reach = r.height * .95;
      letters.forEach(l => { l.to = clamp(1 - Math.hypot(e.clientX - r.left - l.x, e.clientY - r.top - l.y) / reach, 0, 1); });
      wake();
    });
    h1.addEventListener('pointerleave', () => { letters.forEach(l => { l.to = 0; }); wake(); });
  }
}

/* Buttons: fill starts at the pointer, and the button leans towards it */
$$('.btn').forEach(b => {
  const at = e => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', `${e.clientX - r.left}px`);
    b.style.setProperty('--y', `${e.clientY - r.top}px`);
    return r;
  };
  b.addEventListener('pointerenter', at);
  b.addEventListener('pointerleave', e => { at(e); b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); });
  if (mouse && !calm) b.addEventListener('pointermove', e => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * .12}px`);
    b.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * .2}px`);
  });
});

/* Sliding marker behind the active item */
const slide = (box, el) => {
  if (!el) { box.style.setProperty('--nw', '0px'); return; }
  box.style.setProperty('--nx', `${el.offsetLeft}px`);
  box.style.setProperty('--nw', `${el.offsetWidth}px`);
};

/* Navigation follows the section on screen */
{
  const nav = $('nav'), links = $$('a', nav);
  const parts = links.map(a => $(a.hash));
  let last;
  const mark = () => {
    const line = innerHeight * .4;
    let on = null;
    parts.forEach((p, i) => { if (p.getBoundingClientRect().top <= line) on = links[i]; });
    if (on === last) return;
    last = on;
    links.forEach(a => a.classList.toggle('on', a === on));
    slide(nav, on);
  };
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', () => { last = undefined; mark(); });
  document.fonts.ready.then(() => { last = undefined; mark(); });
}

/* Hero windows: drag with a mouse, tap to bring forward */
{
  const desk = $('.desk'), wins = $$('.win', desk), tidy = $('.tidy');
  const text = tidy.innerHTML;
  let top = wins.length;
  const front = w => { w.style.zIndex = ++top; };
  wins.forEach(w => {
    let x = 0, y = 0, sx, sy, px, held = false;
    const put = r => { w.style.setProperty('--dx', `${x}px`); w.style.setProperty('--dy', `${y}px`); w.style.setProperty('--r', `${r}deg`); };
    w.addEventListener('pointerdown', e => {
      if (e.target.closest('a') || e.button) return;
      front(w);
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      held = true;
      sx = e.clientX - x; sy = e.clientY - y; px = e.clientX;
      w.setPointerCapture(e.pointerId);
      w.classList.add('drag');
    });
    w.addEventListener('pointermove', e => {
      if (!held) return;
      x = e.clientX - sx; y = e.clientY - sy;
      put(calm ? 0 : clamp((e.clientX - px) * .5, -7, 7));
      px = e.clientX;
    });
    const drop = () => {
      if (!held) return;
      held = false;
      w.classList.remove('drag');
      put(0);
      if (x || y) tidy.innerHTML = '<button type="button">Put them back</button>';
    };
    w.addEventListener('pointerup', drop);
    w.addEventListener('pointercancel', drop);
    w.home = () => { x = y = 0; put(0); w.style.zIndex = ''; };
  });
  tidy.addEventListener('click', e => { if (e.target.closest('button')) { wins.forEach(w => w.home()); tidy.innerHTML = text; } });
}

/* Page previews: move the pointer down to travel down the page. On touch, scrolling does it. */
const travel = (box, imgs, p) => {
  const h = box.clientHeight;
  imgs().forEach(im => {
    const over = Math.max(0, im.offsetHeight - h);
    im.style.transform = `translateY(${-over * clamp(p, 0, 1)}px)`;
  });
};
const previews = [];
const preview = (box, imgs) => {
  if (mouse) {
    box.addEventListener('pointermove', e => {
      const r = box.getBoundingClientRect();
      travel(box, imgs, ((e.clientY - r.top) / r.height - .12) / .76);
    });
    box.addEventListener('pointerleave', () => travel(box, imgs, 0));
  } else previews.push([box, imgs]);
};
if (!mouse) {
  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      previews.forEach(([box, imgs]) => {
        const r = box.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) travel(box, imgs, (innerHeight * .55 - r.top) / (innerHeight * .75));
      });
    });
  }, { passive: true });
}

/* Live websites viewer */
{
  const work = $('.work'), sites = $$('.site', work), stage = $('.stage', work), frame = $('.frame', work);
  const swap = $('.swap', work), url = $('.tools p', work);
  let phone = false, site = sites[0];
  const load = (s, m) => {
    const src = `img/${s.dataset.img}${m ? '-m' : ''}.webp`;
    let im = $(`img[src="${src}"]`, frame);
    if (!im) {
      im = new Image();
      im.src = src;
      im.alt = `${$('button', s).textContent} on a ${m ? 'phone' : 'computer'}`;
      frame.append(im);
    }
    return im;
  };
  const paint = () => {
    const im = load(site, phone);
    $$('img', frame).forEach(o => { o.classList.toggle('on', o === im); o.toggleAttribute('aria-hidden', o !== im); });
    travel(frame, () => [im], 0);
    if (!mouse) { im.onload = () => dispatchEvent(new Event('scroll')); im.onload(); }
    stage.classList.toggle('phone', phone);
    work.style.setProperty('--c', site.dataset.c);
    work.style.setProperty('--on', site.dataset.on || '#fff');
    url.textContent = site.dataset.url;
    sites.forEach(s => { s.classList.toggle('on', s === site); $('button', s).setAttribute('aria-expanded', s === site); });
    $$('button', swap).forEach((b, i) => b.setAttribute('aria-pressed', !!i === phone));
    slide(swap, $$('button', swap)[+phone]);
  };
  sites.forEach(s => {
    const b = $('h3 button', s);
    b.addEventListener('click', () => { site = s; paint(); });
    b.addEventListener('pointerenter', () => load(s, phone));
  });
  $$('button', swap).forEach((b, i) => b.addEventListener('click', () => { phone = !!i; paint(); }));
  const imgs = () => $$('img.on', frame);
  preview(frame, imgs);
  paint();
  addEventListener('resize', () => slide(swap, $$('button', swap)[+phone]));
  document.fonts.ready.then(() => slide(swap, $$('button', swap)[+phone]));
}
$$('.card .pic').forEach(p => { const im = $('img:not(.fit)', p); if (im) preview(p, () => [im]); });

/* Copy buttons */
const copy = async (b, text) => {
  const label = $('.label', b), was = b.dataset.was ||= label.textContent;
  try { await navigator.clipboard.writeText(text); label.textContent = 'Copied'; } catch { label.textContent = text; }
  setTimeout(() => { label.textContent = was; }, 1800);
};
const mail = 'arkaraf99@gmail.com';
$('#copy-mail').addEventListener('click', e => copy(e.currentTarget, mail));

/* Services: picked needs become an email */
{
  const needs = $$('.need'), msg = $('.msg'), send = $('#send');
  const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
  const write = () => {
    const on = needs.filter(n => n.getAttribute('aria-pressed') === 'true').map(n => n.dataset.say);
    msg.replaceChildren();
    if (on.length) {
      msg.append('Hi Ashfaq, I need help with ');
      on.forEach((t, i) => {
        if (i) msg.append(i === on.length - 1 ? ' and ' : ', ');
        const m = document.createElement('mark');
        m.textContent = t;
        msg.append(m);
      });
      msg.append('. Can you tell me the price and how long it takes?');
    } else msg.append('Hi Ashfaq, I have some work for you.');
    const subject = on.length ? `Help with ${list(on)}` : 'New project';
    send.href = `mailto:${mail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg.textContent)}`;
  };
  needs.forEach(n => n.addEventListener('click', () => { n.setAttribute('aria-pressed', n.getAttribute('aria-pressed') !== 'true'); write(); }));
  $('#copy-msg').addEventListener('click', e => copy(e.currentTarget, msg.textContent));
  write();
}
