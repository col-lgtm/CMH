(() => {
  const $ = (s, r = document) => r.querySelector(s);

  // Menu
  const toggle = $('.menu-toggle'), nav = $('.main-nav');
  const setMenu = open => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
    nav.classList.toggle('open', open);
  };
  toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav?.classList.contains('open')) { setMenu(false); toggle.focus(); }
  });

  // Freemasonry hero: walk up to the hall, open the doors, step inside
  const hero = $('.door-hero');
  if (hero && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('motion');
    const facade = $('.facade'), copy = $('.door-copy'), room = $('.door-room'), img = $('.door-room img');
    const l = $('.leaf-l'), r = $('.leaf-r'), line = $('.door-room p');
    const clamp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
    const ease = t => t * t * (3 - 2 * t);
    let queued = false;
    const draw = () => {
      queued = false;
      const p = clamp(-hero.getBoundingClientRect().top, 0, hero.offsetHeight - innerHeight);
      const walk = clamp(p, 0, .62), open = ease(clamp(p, .12, .5)), inside = ease(clamp(p, .46, .64));
      facade.style.transform = `scale(${1 + 7 * walk ** 2.2})`;
      l.style.transform = r.style.transform = `scaleX(${1 - .9 * open})`;
      const c = 1 - clamp(p, .02, .2);
      copy.style.opacity = c; copy.style.visibility = c ? 'visible' : 'hidden';
      room.style.opacity = inside; room.style.visibility = inside ? 'visible' : 'hidden';
      img.style.transform = `scale(${1.12 - .12 * clamp(p, .46, 1)})`;
      line.style.opacity = clamp(p, .62, .74);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); draw();
  }

  // Home: change the lighting in the room
  document.querySelectorAll('.lights button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.lights button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    document.querySelectorAll('.light-hero .shot').forEach(s => {
      const on = s.dataset.light === b.dataset.light;
      if (on && s.dataset.src) { s.srcset = s.dataset.srcset; s.src = s.dataset.src; delete s.dataset.src; }
      s.classList.toggle('on', on);
    });
  }));

  // Google map: loads only when asked for, so nobody gets its cookies without choosing to
  const map = $('.map-frame');
  $('button', map || document.createElement('i'))?.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = map.dataset.map; frame.title = 'Google map showing Cunliffe Hall, Cunliffe Street, Chorley';
    frame.allowFullscreen = true; frame.tabIndex = 0;
    map.querySelector('p').remove(); map.querySelector('button').remove(); map.prepend(frame); map.classList.add('open'); frame.focus();
  });

  // Count presses of the call and email buttons. Each opens a blank page out of sight, which
  // shows in Cloudflare Web Analytics as /click/call/ or /click/email/. Nothing personal is sent.
  const counted = {};
  const count = kind => {
    if (counted[kind]) return;
    counted[kind] = true;
    const tally = document.createElement('iframe');
    tally.src = `/click/${kind}/`; tally.title = ''; tally.tabIndex = -1; tally.setAttribute('aria-hidden', 'true'); tally.className = 'tally';
    document.body.append(tally); setTimeout(() => tally.remove(), 15000);
  };
  document.addEventListener('click', e => {
    const href = e.target.closest?.('a')?.getAttribute('href') || '';
    if (href.startsWith('tel:')) count('call'); else if (href.startsWith('mailto:')) count('email');
  });

  // Snow on the homepage and Christmas page, 1 December to 6 January
  const snowy = $('[data-snow]'), now = new Date(), month = now.getMonth();
  if (snowy && (month === 11 || (month === 0 && now.getDate() <= 6)) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const sky = document.createElement('canvas'), stop = document.createElement('button'), ctx = sky.getContext('2d');
    sky.className = 'snow'; sky.setAttribute('aria-hidden', 'true');
    stop.className = 'snow-stop'; stop.type = 'button';
    snowy.append(sky, stop);
    let w, h, flakes = [], frame = 0, last = 0, seen = true, on = true;
    try { on = localStorage.getItem('snow') !== 'off'; } catch { /* private browsing */ }
    const flake = y => ({ x: Math.random() * w, y: y ?? Math.random() * h, r: 1 + Math.random() * 2.6, v: 22 + Math.random() * 38, s: Math.random() * 6.3 });
    const size = () => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      if (w === snowy.clientWidth && h === snowy.clientHeight) return;
      w = snowy.clientWidth; h = snowy.clientHeight;
      sky.width = w * scale; sky.height = h * scale; ctx.setTransform(scale, 0, 0, scale, 0, 0);
      flakes = Array.from({ length: Math.min(130, Math.round(w * h / 6500)) }, () => flake());
    };
    const draw = t => {
      const dt = Math.min(.05, (t - last) / 1000); last = t;
      ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#fff';
      flakes.forEach((f, i) => {
        f.y += f.v * dt; f.s += dt; f.x += Math.sin(f.s) * 12 * dt;
        if (f.y > h + 5) f = flakes[i] = flake(-5);
        ctx.globalAlpha = .35 + f.r / 7; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.3); ctx.fill();
      });
      frame = requestAnimationFrame(draw);
    };
    const run = () => {
      cancelAnimationFrame(frame); sky.hidden = !on; stop.textContent = on ? 'Stop the snow' : 'Let it snow';
      if (on && seen && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(draw); }
    };
    stop.addEventListener('click', () => { on = !on; try { localStorage.setItem('snow', on ? 'on' : 'off'); } catch { /* not remembered */ } run(); });
    new IntersectionObserver(e => { seen = e[0].isIntersecting; run(); }).observe(snowy);
    document.addEventListener('visibilitychange', run); new ResizeObserver(size).observe(snowy); size(); run();
  }

  // Enquiry: write the message for them
  const form = $('.builder');
  if (form) {
    const out = form.elements.message, status = $('[role=status]', form);
    let edited = false;
    const write = () => {
      if (edited) return;
      const f = form.elements, d = f.date.value && new Date(f.date.value + 'T12:00');
      const when = d ? d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '[date]';
      out.value = `Hello, is Cunliffe Hall available on ${when}? It's for ${f.occasion.value.toLowerCase()}, with around ${f.guests.value || '[number]'} guests.` +
        (f.notes.value ? ` ${f.notes.value.trim()}` : '') + ` Could you let me know which room would suit and what it would cost? Thank you${f.name.value ? ', ' + f.name.value.trim() : ''}.` +
        (f.phone.value ? ` My number is ${f.phone.value.trim()}.` : '');
    };
    form.addEventListener('input', e => { if (e.target === out) edited = true; else write(); });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (form.dataset.recipient) {
        const f = form.elements, date = f.date.value ? new Date(f.date.value + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'date to be decided';
        const subject = `Venue enquiry: ${f.occasion.value.replace(/^An? /, '')}, ${date}`;
        count('email');
        let copied = false;
        try { await navigator.clipboard.writeText(out.value); copied = true; } catch { /* the message is still on the page */ }
        location.href = `mailto:${encodeURI(form.dataset.recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(out.value)}`;
        status.textContent = `Your email app should open. Press send there to finish. If nothing opens, email ${form.dataset.recipient}${copied ? ' and paste the message, which we have copied for you' : ' with the message above'}.`;
        return;
      }
      try { await navigator.clipboard.writeText(out.value); status.textContent = 'Copied. Paste it into a Facebook message to the hall.'; }
      catch { out.focus(); out.select(); status.textContent = 'Press and hold the message to copy it.'; }
    });
    write();
  }

  // Hide events that have passed since the site was last published
  const list = $('.events');
  if (list) {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' }).format(new Date());
    list.querySelectorAll('.event').forEach(e => { if (e.dataset.date < today) e.remove(); });
    if (!list.children.length) $('.no-events').hidden = false;
  }
})();
