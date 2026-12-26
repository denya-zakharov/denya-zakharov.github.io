// Hidden parts are not in this repo: a personal code from a form, a link (page.html#key=...) or the last visit gets them from the server
const server = 'https://portfolio-figures.denya-zakharov.workers.dev';
const page = location.pathname.split('/').pop().replace('.html', '') || 'index';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const form = kind => `<form class="unlock">
  <label>Sadly, I can’t just show this ${kind} to everyone. <a href="mailto:mr.d.zaharov@gmail.com">Ask me</a> for a personal code, and I’ll let you in on it.</label>
  <span class="unlock-row"><input type="password" autocomplete="off" aria-label="Personal code" placeholder="Personal code" required><button>Show</button></span>
  <span class="unlock-status" role="status"></span>
</form>`;

// How the dots look: step = area per dot, speed in px/s
const look = { step: 40, speed: 6.6, size: 1.5 };
const most = matchMedia('(pointer: coarse)').matches ? 3000 : 9000;

// A picture leaves a copy 16 pixels wide on the page: its colors, but no details. Dots take the color of the place they start from
const palette = async el => {
  const source = el.style.getPropertyValue('--blur').match(/url\("?(data:[^")]+)/)?.[1];
  if (!source) return null;
  const image = new Image();
  image.src = source;
  await image.decode();
  const { width, height } = image, pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
  pen.drawImage(image, 0, 0);
  const { data } = pen.getImageData(0, 0, width, height);
  return (x, y) => {
    const i = (Math.min(height - 1, Math.floor(y * height)) * width + Math.min(width - 1, Math.floor(x * width))) * 4;
    const rgb = [data[i], data[i + 1], data[i + 2]], light = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 > 140;
    return `rgb(${rgb.map(c => Math.round(light ? c * 0.4 : c * 0.45 + 140)).join(' ')})`;
  };
};

// A cloud of moving dots over the given rectangles of a block
const cloud = (host, areas, colors, radius = 0) => {
  const canvas = document.createElement('canvas');
  canvas.className = 'secret-dots';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const pen = canvas.getContext('2d');
  let dots = [], paint = null, visible = false, gone = 0, last = 0, done;

  const build = () => {
    const box = canvas.getBoundingClientRect(), scale = Math.min(devicePixelRatio, 2);
    canvas.width = box.width * scale;
    canvas.height = box.height * scale;
    pen.scale(scale, scale);
    const rects = areas().map(r => ({ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }));
    const total = rects.reduce((sum, r) => sum + r.w * r.h, 0);
    const step = Math.max(look.step, total / most);
    dots = rects.flatMap(r => Array.from({ length: r.w * r.h / step }, () => {
      const angle = Math.random() * 7, speed = look.speed * (0.4 + Math.random());
      const x = Math.random(), y = Math.random();
      return { r, x: x * r.w, y: y * r.h, color: paint?.(x, y), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, phase: Math.random() * 7, size: look.size * (0.75 + Math.random() * 0.5) };
    }));
    draw(last);
  };
  const draw = now => {
    const color = getComputedStyle(host).getPropertyValue('--ink'), fade = gone ? Math.max(0, 1 - (now - gone) / 500) : 1;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = color;
    for (const d of dots) {
      // Rounded corners: a dot inside a corner but outside its circle is not drawn
      if (radius && !gone) d.cut = Math.hypot(Math.max(0, radius - d.x, d.x - d.r.w + radius), Math.max(0, radius - d.y, d.y - d.r.h + radius)) > radius;
      if (d.cut) continue;
      pen.globalAlpha = fade * (0.25 + 0.6 * Math.abs(Math.sin(now / 900 + d.phase)));
      if (d.color) pen.fillStyle = d.color;
      pen.fillRect(d.r.x + d.x, d.r.y + d.y, d.size, d.size);
    }
  };
  const frame = now => {
    if (!visible && !gone) return;
    const time = Math.min(now - last, 50) / 1000 * (gone ? 12 : 1);
    last = now;
    for (const d of dots) {
      d.x += d.vx * time;
      d.y += d.vy * time;
      if (!gone) { d.x = (d.x + d.r.w) % d.r.w; d.y = (d.y + d.r.h) % d.r.h; }
    }
    draw(now);
    if (gone && now - gone > 500) return done();
    requestAnimationFrame(frame);
  };
  const size = new ResizeObserver(build);
  size.observe(host);
  addEventListener('secret-look', build);
  const seen = new IntersectionObserver(([entry]) => {
    const start = entry.isIntersecting && !visible;
    visible = entry.isIntersecting;
    if (start && !calm) requestAnimationFrame(frame);
  });
  seen.observe(canvas);
  colors?.then(found => { paint = found; build(); }).catch(() => {});
  return async () => {
    if (visible && !calm) await new Promise(resolve => { done = resolve; gone = performance.now(); });
    size.disconnect();
    removeEventListener('secret-look', build);
    seen.disconnect();
    canvas.remove();
  };
};

const askCode = kind => {
  const dialog = document.createElement('dialog');
  dialog.className = 'secret-dialog';
  dialog.setAttribute('aria-label', 'Personal code');
  dialog.innerHTML = `<div class="secret-card"><b>Shh, it’s a secret</b>${form(kind)}${closeButton}</div>`;
  dialog.querySelector('input').autofocus = true;
  dialog.addEventListener('click', e => (e.target === dialog || e.target.closest('.sheet-close')) && dialog.close());
  // Stays on the page until the closing animation ends
  dialog.addEventListener('close', () => Promise.allSettled(dialog.getAnimations().map(a => a.finished)).then(() => dialog.remove()));
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
};

const clouds = new Map();
const kindOf = el => el.classList.contains('secret-media') ? 'picture' : el.tagName === 'DD' ? 'number' : 'text';
const veil = root => root.querySelectorAll('.secret').forEach(el => {
  const { about } = el.dataset, kind = kindOf(el), media = kind === 'picture';
  if (media) {
    el.innerHTML = '<span class="secret-label" aria-hidden="true"></span>';
    // The caption already says what is in the picture
    const label = el.closest('figure')?.querySelector('figcaption') ? 'Secret picture' : about;
    el.firstChild.append(label);
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.setAttribute('aria-label', `${label}. Enter a personal code to see it`);
    clouds.set(el, cloud(el, () => [el.getBoundingClientRect()], palette(el)));
  } else {
    // Meaningless letters keep the shape of a real text
    let left = +el.dataset.length, filler = '';
    while (left > 0) { const n = kind === 'number' ? left : Math.min(left, 2 + Math.floor(Math.random() * 8)); filler += 'n'.repeat(n) + ' '; left -= n + 1; }
    const whole = el.tagName !== 'SPAN', host = whole ? el : el.parentElement;
    el.innerHTML = `<span class="secret-text" role="button" tabindex="0"><span aria-hidden="true">${filler.trim()}</span></span>${whole && el.tagName !== 'DD' ? '<span class="secret-label" aria-hidden="true"></span>' : ''}`;
    const text = el.firstChild;
    text.title = about;
    text.setAttribute('aria-label', `Hidden: ${about}. Enter a personal code to see it`);
    el.querySelector('.secret-label')?.append(about);
    host.classList.add('secret-host');
    clouds.set(el, cloud(host, () => [...text.firstChild.getClientRects()], null, kind === 'number' ? 28 : 0));
  }
  el.addEventListener('keydown', e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); askCode(kind); } });
  el.addEventListener('click', e => {
    if (el.closest('a')) e.preventDefault();
    askCode(kind);
  });
});
veil(document);

const ask = async body => {
  const response = await fetch(server, { method: 'POST', body: JSON.stringify({ ...body, page }) });
  if (response.status === 403) {
    if (localStorage.password === body.code) delete localStorage.password;
    throw Error('This code doesn’t work or has expired.');
  }
  if (!response.ok) throw Error('Couldn’t load it. Try again later.');
  return response;
};

const reveal = async (el, html, code) => {
  const template = document.createElement('template');
  template.innerHTML = html;
  // The page can show only some numbers of a block: data-only is a word from their labels, data-caption is the caption for them
  const { only, caption } = el.dataset;
  if (only) {
    for (const label of template.content.querySelectorAll('.numbers dt')) if (!label.textContent.includes(only)) label.parentElement.remove();
    const figcaption = template.content.querySelector('figcaption');
    if (caption && figcaption) figcaption.textContent = caption;
  }
  for (const media of template.content.querySelectorAll('[data-file], [data-poster]')) {
    const { file, poster } = media.dataset;
    if (file) media.src = URL.createObjectURL(await (await ask({ code, file })).blob());
    if (poster) media.poster = URL.createObjectURL(await (await ask({ code, file: poster })).blob());
    ['file', 'poster', 'from', 'posterFrom'].forEach(name => delete media.dataset[name]);
    media.removeAttribute('loading');
    if (media.tagName === 'VIDEO') {
      media.autoplay = media.muted = !calm;
      if (!calm && typeof hideControls === 'function' && touch) hideControls(media);
    }
  }
  // A block of numbers is replaced as a whole, with the dots of every number in it
  const hidden = [el, ...el.querySelectorAll('.secret')].filter(part => clouds.has(part));
  await Promise.all(hidden.map(part => clouds.get(part)()));
  if (el.tagName === 'SPAN') el.parentElement.classList.remove('secret-host');
  if (hidden.length) [...template.content.children].forEach(node => node.classList.add('secret-shown'));
  el.replaceWith(template.content);
};

const unlock = async code => {
  const blocks = await (await ask({ code })).json();
  localStorage.password = code;
  await Promise.all([...document.querySelectorAll('[data-lock]')].map(el => blocks[el.dataset.lock] && reveal(el, blocks[el.dataset.lock], code)));
  document.querySelector('.secret-dialog[open]')?.close();
  if (typeof rollNumbers === 'function') rollNumbers();
};

const tryCode = async (code, status) => {
  const say = text => { if (status) status.textContent = text; };
  say('Checking…');
  try {
    await unlock(code);
  } catch (error) {
    // A link with an old code has no form next to it, so the message comes in the popup
    const first = fromLink && !status && document.querySelector('.secret');
    if (first) status = askCode(kindOf(first)).querySelector('.unlock-status');
    say(error instanceof TypeError ? 'Couldn’t reach the server. Try again later.' : error.message);
  }
};

document.addEventListener('submit', e => {
  const target = e.target.closest('.unlock');
  if (!target) return;
  e.preventDefault();
  tryCode(target.querySelector('input').value.trim(), target.querySelector('.unlock-status'));
});

const fromLink = location.hash.match(/^#key=(.+)/)?.[1];
if (fromLink) history.replaceState(null, '', location.pathname + location.search);
const saved = fromLink ? decodeURIComponent(fromLink) : localStorage.password;
if (saved) tryCode(saved);
