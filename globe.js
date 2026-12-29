// The cases on the home page: one fills the whole frame, and the next one comes in from the top left corner behind an edge of thick glass.
// HUD is the interface of the battle, UI is everything outside it.
// On a wide screen a picture may have any proportions and gets the biggest frame that fits, square ones stand between the wide ones.
// On a small screen all of them fill the same 5:4 frame
// A round goes through all the cases, and the next round shows other pictures of them
const screens = [
  ['WoT Black Signal', 'wg-black-signal.html', 'HUD', ['black-signal-respawn.mp4']],
  ['WoT Equalize!', 'wg-equalize.html', 'UI', ['event-missions.mp4', 'event-progression.mp4']],
  ['WoT Neon Dash', 'wg-neon-dash.html', 'HUD', ['neon-race.mp4']],
  ['Wrike Blog', 'wrike-blog.html', 'Web', ['blog-main.webp', 'blog-covers.webp', 'blog-article.webp']],
  ["WoT Jade Emperor's Challenge", 'wg-jade-emperor.html', 'UI', ['jade-cards.mp4', 'jade-progression.mp4']],
  ['WoT Registration Flow', 'wg-multistep-regform.html', 'Web', ['regform-steps.mp4', 'regform-screens.webp']],
  ['WoT Homepage Redesign', 'wg-home-page_redesign.html', 'Web', ['home-scroll.mp4', 'home-holiday-ops.mp4', 'home-responsive.mp4', 'home-cards.mp4', 'home-menu.mp4']],
  ['Wrike Marketing Campaigns', 'wrike-marketing-campaigns.html', 'Web', ['campaign-gantt.mp4', 'landing-cubes.webp', 'banner-infographic.webp']],
  ['WoT Cookie Banner', 'wg-cookie-banner.html', 'Web', ['cookie-settings.mp4', 'cookie-screens.webp']],
  ['Wrike Screenshot Library', 'wrike-screenshot-library.html', 'Web', ['wrike-screenshots.webp']],
  ['WoT Rich Articles', 'wg-wysiwyg.html', 'Web', ['articles-last-stand.mp4', 'articles-tank-stats.mp4']],
].map(([name, url, kind, files]) => ({ name, url, kind, pictures: files.map(file => ({ file })) }));

const HOLD = 4500;   // ms, a case stays on the screen
const TURN = 1100;   // ms, the glass goes across
const SLIDE = 450;   // ms, on a small screen the pictures just move sideways

const block = document.querySelector('.image-section');
const stage = document.querySelector('.globe');
const canvas = stage.querySelector('canvas');
const title = document.querySelector('.globe-title');
const tag = document.querySelector('.globe-tag');
const caption = document.querySelector('.globe-caption');
const pause = document.querySelector('.globe-pause');
const all = document.querySelector('.globe-all');
const cardRow = document.querySelector('.case-row');
const strip = document.querySelector('.globe-strip');
const [back, next] = document.querySelectorAll('.globe-step');
const loading = block.querySelector('.loading');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });

const mod = (i, n) => ((i % n) + n) % n;
const caseAt = i => screens[mod(i, screens.length)];
const pictureAt = i => {
  const { pictures } = caseAt(i);
  return pictures[mod(Math.floor(i / screens.length), pictures.length)];
};

const vert = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0, 1);
}`;

const frag = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D from, to;
uniform float t, side; // side: 1 for the next case, -1 for the one before
uniform vec2 way;      // how much the case travels across and down, together 1
uniform bool plain;    // no glass, one picture pushes the other out
uniform vec2 frame;    // the frame's part of the canvas; the rest is cut off
uniform vec4 fit;      // the part of each picture that the frame shows: from, to
uniform float ratio;   // of the frame
vec4 old(vec2 q) { return texture(from, 0.5 + (q - 0.5) * fit.xy); }
vec4 fresh(vec2 q) { return texture(to, 0.5 + (q - 0.5) * fit.zw); }
void main() {
  vec2 p = 0.5 + (uv - 0.5) / frame;
  if (plain) {
    vec2 q = p + vec2(t * side, 0);
    bool gone = q.x >= 0.0 && q.x <= 1.0;
    color = vec4((gone ? old(q) : fresh(q - vec2(side, 0))).rgb, 1);
    return;
  }
  // Distance along the way from 0 to 1, the new case comes from 1; the edge of the glass runs across it
  float x = dot(p, abs(way));
  float turn = side * sign(way.x + way.y);
  if (turn < 0.0) x = 1.0 - x;
  vec2 along = abs(way) * vec2(1.0 / (ratio * ratio), 1); // square to the edge
  along *= turn / dot(along, abs(way));
  vec2 across = normalize(vec2(-abs(way.y), abs(way.x)));
  float y = dot(p - 0.5, across);

  float mid = sin(3.14159 * t);
  float glass = smoothstep(0.0, 0.12, mid);
  float edge = mix(1.25, -0.25, t) + 0.1 * mid * cos(3.0 * y / (abs(across.x) + abs(across.y)));
  float d = x - edge;
  float k = exp(-abs(d) / 0.075) * glass;
  vec3 mixed;
  // Red, green and blue bend differently, which gives the colored rim
  for (int i = 0; i < 3; i++) {
    float bend = k * (0.1 + 0.035 * float(i));
    vec2 q = p - along * sign(d) * bend + across * y * k * 0.25;
    float a = old(q + along * t * 0.12)[i];
    float b = fresh(0.5 + (q - 0.5) / (1.0 + 0.18 * (1.0 - t)))[i];
    mixed[i] = mix(a, b, smoothstep(-0.004, 0.004, d));
  }
  color = vec4(mixed + 0.22 * exp(-abs(d) / 0.004) * glass, 1);
}`;

function program(...sources) {
  const made = gl.createProgram();
  sources.forEach((source, i) => {
    const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  });
  gl.linkProgram(made);
  return made;
}

// Large shapes from around the photo float behind the picture. Place and size in percent of the block,
// tilt in degrees, then how far (in percent of itself), how much and how slowly each of them moves
document.querySelector('.globe-shapes').innerHTML = [
  [0, 3, 20, 40, 0, 35, 25, 0, 26],
  [1, 95, 86, 50, 34, -22, -20, 60, 30],
  [2, 9, 100, 46, -38, 25, -12, -45, 34],
  [3, 95, 14, 34, 15, -25, 25, 130, 38],
  [4, 66, -2, 46, -30, -35, 12, 40, 32],
].map(([i, x, y, size, tilt, dx, dy, turn, time]) => `<svg viewBox="-34 -34 68 68" 
  style="width: ${size}%; left: ${x}%; top: ${y}%; margin: ${-size / 2}%; rotate: ${tilt}deg; --dx: ${dx}%; --dy: ${dy}%; --turn: ${turn}deg; --time: ${time}s">${shapes[i]}</svg>`).join('');

// The first frame of a video or the picture itself
const stillOf = picture => {
  const file = picture.file.replace('.mp4', '.webp');
  return `images/globe/${small.matches ? 'small/' : isVideo(picture) ? 'stills/' : ''}${file}`;
};
// On a small screen videos are 640 wide and five and a half seconds long, about a tenth of the size
const videoOf = picture => `images/globe/${small.matches ? 'small/' : ''}${picture.file}`;
const isVideo = picture => picture.file.endsWith('.mp4');

function start() {
  const glass = program(vert, frag);
  gl.useProgram(glass);
  const u = Object.fromEntries(['from', 'to', 't', 'side', 'way', 'plain', 'frame', 'fit', 'ratio'].map(name => [name, gl.getUniformLocation(glass, name)]));
  gl.uniform1i(u.from, 0);
  gl.uniform1i(u.to, 1);

  // from and to count the cases without end, so the way back from the first one is the last one
  let from = 0, to = 0, t = 1, side = 1, plain = false;
  let elapsed = 0, last = 0, visible = false, paused = still, dirty = true, named = null;
  let open = false;  // on a small screen: the pictures are a row that moves under the finger
  let held = false;  // and the finger runs along the strip of all the cases

  function upload(picture, source) {
    if (!picture.tex) {
      picture.tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, picture.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    picture.ratio = (source.videoWidth || source.naturalWidth) / (source.videoHeight || source.naturalHeight);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, picture.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    dirty = true;
  }

  // The picture; for a video it is its first frame
  function loadStill(picture) {
    if (picture.image) return;
    picture.image = new Image();
    picture.image.onload = () => picture.moving || upload(picture, picture.image);
    picture.image.onerror = () => { picture.failed = true; };
    picture.image.src = window.globeLocal?.[picture.file] || stillOf(picture);
  }

  function loadVideo(picture) {
    if (picture.video) return;
    picture.video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
    const { video } = picture;
    // Safari stands still for a second when it is asked for a frame that isn't on the screen yet, so it says when there is one
    const exact = 'requestVideoFrameCallback' in video;
    const seen = () => {
      picture.moving = picture.fresh = true;
      if (exact) video.requestVideoFrameCallback(seen);
    };
    if (exact) video.requestVideoFrameCallback(seen);
    else video.ontimeupdate = seen;
    video.onloadeddata = () => {
      picture.ready = true;
      if (window.globeLocal) upload(picture, video); // it has no separate first frame
      play();
    };
    video.onerror = () => {
      picture.failed = !picture.tex;
      picture.ready = true;
    };
    const local = window.globeLocal?.[picture.file];
    if (local || !small.matches) {
      video.src = local || videoOf(picture);
      return;
    }
    // iPhones don't load a video before it plays, so a phone gets the whole file, and it starts at once
    (window.early?.[videoOf(picture)] || fetch(videoOf(picture))).then(answer => answer.ok ? answer.blob() : Promise.reject()).then(blob => {
      video.src = URL.createObjectURL(blob);
      picture.ready = true;
      play();
    }).catch(() => video.onerror());
  }

  // First frames for the neighbours, videos only for this case and then for the next one.
  // On a phone the block is below the text, so it doesn't wait to be seen, and one more video loads ahead
  function fetchAround() {
    if (!visible && !small.matches) return;
    const local = !!window.globeLocal; // the embedded copy has no separate first frames
    [0, 1, -1, 2].forEach(offset => {
      const picture = pictureAt(to + offset);
      if (isVideo(picture) && local) loadVideo(picture);
      else loadStill(picture);
    });
    if (still || navigator.connection?.saveData) return;
    for (const offset of small.matches ? [0, 1, 2] : [0, 1]) {
      const picture = pictureAt(to + offset);
      if (!isVideo(picture)) continue;
      loadVideo(picture);
      if (!picture.moving && !picture.failed && !picture.ready) break; // one at a time
    }
  }

  function play() {
    const shown = [pictureAt(to), t < 1 && pictureAt(from)];
    screens.forEach(({ pictures }) => pictures.forEach(picture => {
      if (!picture.video) return;
      if (visible && !paused && !open && shown.includes(picture)) picture.video.play().catch(() => {});
      else picture.video.pause();
    }));
    fetchAround();
    roll();
  }

  // Shows a case at once. Its video waits until the finger has stopped, so the ones on the way don't load
  let settled;
  function jump(i) {
    if (i === to) return;
    from = to = i;
    t = 1;
    elapsed = 0;
    dirty = true;
    loadStill(pictureAt(to));
    clearTimeout(settled);
    settled = setTimeout(play, 200);
  }

  function go(step) {
    from = to;
    to += step;
    side = Math.sign(step);
    plain = small.matches;
    t = still ? 1 : 0;
    elapsed = 0;
    dirty = true;
    play();
  }

  function name() {
    const now = caseAt(to);
    named = to;
    title.textContent = now.name;
    title.href = now.url;
    tag.textContent = tag.dataset.kind = now.kind;
    all.setAttribute('aria-valuenow', mod(to, screens.length) + 1);
    all.setAttribute('aria-valuetext', now.name);
  }

  // Nothing moves away from under the keyboard
  const focused = () => [title, back, next, all, ...dots].some(el => el.matches(':focus-visible'));

  const dots = screens.map((screen, i) => {
    const dot = document.createElement('button');
    const ahead = () => i - mod(to, screens.length);
    dot.setAttribute('aria-label', screen.name);
    dot.addEventListener('pointerenter', () => loadStill(pictureAt(to + ahead())));
    dot.addEventListener('click', () => ahead() && go(ahead()));
    return dot;
  });
  const row = document.querySelector('.globe-dots');
  row.append(...dots);
  dots[0].toggleAttribute('aria-current', true);
  const tame = () => { row.inert = small.matches; }; // there one button lies over all the dots
  small.addEventListener('change', tame);
  tame();

  // On a small screen the dots are one button. A tap makes the picture smaller, and it becomes a card in a row
  // that moves under the finger, all inside the same frame. A tap on the card in the middle makes it big again
  const cards = screens.map((screen, i) => {
    const card = document.createElement('div');
    card.className = 'case-card';
    card.innerHTML = '<img alt="">';
    card.addEventListener('click', () => {
      if (i === near) closeRow();
      else list.scrollTo({ left: card.place * placeWidth(), behavior: still ? 'instant' : 'smooth' });
    });
    return card;
  });
  // The row goes round and round: it has hundreds of empty places, and the cards take the ones nearest to the middle of the frame
  const places = 40 * cards.length;
  const list = cardRow.querySelector('.case-list');
  list.innerHTML = '<i class="case-place"></i>'.repeat(places);
  const placeWidth = () => list.firstChild.offsetWidth && parseFloat(getComputedStyle(list.firstChild).width); // not a whole number, and it adds up over a hundred places
  list.append(...cards);
  const film = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true });
  const CARD = 0.72; // of the frame, the same as in the styles
  let near = -1, zoom = null;

  // The card in the middle is the biggest, and it is the current case
  function spread() {
    if (!open) return;
    const middle = list.scrollLeft / placeWidth();
    let now = 0;
    cards.forEach((card, i) => {
      const place = i + cards.length * Math.round((middle - i) / cards.length);
      if (place !== card.place) card.style.setProperty('--place', card.place = place);
      const away = Math.abs(place - middle);
      card.style.setProperty('--away', Math.min(1, away).toFixed(3));
      if (away <= 0.5) now = i;
    });
    if (now === near) return;
    near = now;
    film.remove();
    jump(cards[near].at);
  }
  list.addEventListener('scroll', spread, { passive: true });

  // Only the card in the middle has a video
  function roll() {
    const picture = pictureAt(to);
    if (!open || paused || still || !isVideo(picture)) return film.pause();
    if (film.parentNode !== cards[near]) {
      const time = picture.video?.currentTime || 0;
      film.src = picture.video?.src || videoOf(picture);
      film.onloadedmetadata = () => { film.currentTime = time; };
      cards[near].append(film);
    }
    film.play().catch(() => {});
  }

  function resizeRow(a, b) {
    zoom?.cancel();
    zoom = list.animate({ scale: [a, b] }, { duration: still ? 0 : 350, easing: 'cubic-bezier(0.3, 0, 0.1, 1)', fill: 'forwards' });
    return zoom;
  }

  function openRow() {
    from = to;
    t = 1;
    elapsed = 0;
    render();
    const now = pictureAt(to).tex && canvas.toDataURL('image/jpeg', 0.9); // the very frame of the video that is on the screen
    const here = mod(to, screens.length);
    cards.forEach((card, i) => {
      card.at = to + i - here;
      card.firstChild.src = i === here && now || stillOf(pictureAt(card.at));
    });
    cardRow.hidden = false;
    block.classList.add('choosing');
    open = true;
    near = here;
    film.remove();
    list.scrollTo({ left: (places / 2 - places / 2 % cards.length + here) * placeWidth(), behavior: 'instant' });
    spread();
    resizeRow(1 / CARD, 1);
    play();
  }

  function closeRow(atOnce) {
    if (!open) return;
    pull = null;
    stopRow();
    list.scrollTo({ left: cards[near].place * placeWidth(), behavior: 'instant' });
    spread();
    // The big picture goes on from the same moment of the video
    const picture = pictureAt(to);
    if (film.parentNode === cards[near] && film.readyState > 1) {
      upload(picture, film);
      picture.moving = true;
      if (picture.video) picture.video.currentTime = film.currentTime;
    }
    open = false;
    elapsed = 0;
    block.classList.remove('choosing');
    play();
    const hide = () => { cardRow.hidden = true; };
    if (atOnce) hide();
    else resizeRow(1, 1 / CARD).finished.then(hide, () => {});
  }
  small.addEventListener('change', () => closeRow(true));

  // A swipe over the big picture or over the dots does what a tap on the dots does, and the row moves with the finger at once.
  // When the finger is already on the row, the browser scrolls it
  let pull = null, glide;

  function stopRow() {
    cancelAnimationFrame(glide);
    list.style.scrollSnapType = '';
  }

  function pullRow(x) {
    if (!pull) {
      if (!open) openRow();
      stopRow();
      list.style.scrollSnapType = 'none';
      pull = { x, start: list.scrollLeft, place: Math.round(list.scrollLeft / placeWidth()), trail: [] };
    }
    list.scrollLeft = pull.start + pull.x - x;
    pull.trail = [...pull.trail.filter(([, time]) => performance.now() - time < 100), [x, performance.now()]];
  }

  // The row stops at a card: the nearest one, and after a quick swipe at least the next one
  function dropRow() {
    if (!pull) return;
    const { place, trail } = pull;
    pull = null;
    const [x, time] = trail[0], [lastX, lastTime] = trail.at(-1);
    const fresh = performance.now() - lastTime < 80; // the finger didn't stop before it went up
    const speed = fresh && lastTime > time ? (x - lastX) / (lastTime - time) : 0; // px in ms
    const a = list.scrollLeft, wide = placeWidth();
    let end = Math.round(a / wide + Math.max(-1, Math.min(1, speed * 150 / wide))); // a quick swipe adds one card at most
    if (end === place && Math.abs(speed) > 0.3) end += Math.sign(speed);
    const b = end * wide, begin = performance.now();
    const move = now => {
      const k = still ? 1 : Math.max(0, Math.min(1, (now - begin) / 350));
      list.scrollLeft = a + (b - a) * (1 - (1 - k) ** 3);
      if (k < 1) glide = requestAnimationFrame(move);
      else stopRow();
    };
    glide = requestAnimationFrame(move);
  }
  list.addEventListener('pointerdown', stopRow);

  // The row takes its touches itself, the frame under it would turn the page
  ['pointerdown', 'click'].forEach(type => cardRow.addEventListener(type, e => e.stopPropagation()));

  // Holding the dots brings a strip of all the cases, and the picture follows the finger
  strip.append(...screens.map(() => Object.assign(new Image(), { alt: '', draggable: false })));
  let touch = null, timer, slid = false;

  function slide(x) {
    const { left, width } = all.getBoundingClientRect();
    const i = Math.max(0, Math.min(screens.length - 1, Math.floor((x - left) / width * screens.length)));
    jump(to - mod(to, screens.length) + i);
    [...strip.children].forEach((image, k) => image.classList.toggle('current', k === i));
  }

  function hold() {
    clearTimeout(timer);
    closeRow(true);
    held = slid = true;
    [...strip.children].forEach((image, i) => { image.src = stillOf(pictureAt(to - mod(to, screens.length) + i)); });
    block.classList.add('sliding');
    slide(touch.x);
  }

  function release() {
    clearTimeout(timer);
    touch = null;
    dropRow();
    if (!held) return;
    held = false;
    elapsed = 0;
    block.classList.remove('sliding');
  }

  all.setAttribute('aria-valuemax', screens.length);
  all.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary) return;
    slid = false;
    touch = { x: e.clientX, from: e.clientX };
    all.setPointerCapture(e.pointerId);
    timer = setTimeout(hold, 300);
  });
  all.addEventListener('pointermove', e => {
    if (!touch) return;
    touch.x = e.clientX;
    if (held) slide(touch.x);
    else if (pull || Math.abs(touch.x - touch.from) > 8) {
      clearTimeout(timer);
      slid = true;
      pullRow(touch.x);
    }
  });
  all.addEventListener('pointerup', release);
  all.addEventListener('pointercancel', release);
  all.addEventListener('touchmove', e => held && e.cancelable && e.preventDefault(), { passive: false }); // the page stays where it is
  all.addEventListener('contextmenu', e => e.preventDefault());
  all.addEventListener('click', e => {
    if (slid && e.detail) return;
    if (open) closeRow();
    else openRow();
  });
  all.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (e.key === 'Escape') closeRow();
    if (!step) return;
    e.preventDefault();
    closeRow(true);
    go(step);
  });

  // Stops everything: the time of the case, its video and the shapes behind it
  function setPaused(value) {
    paused = value;
    block.classList.toggle('paused', paused);
    pause.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    play();
  }

  // The biggest frame of these proportions, as parts of the canvas
  function frameOf(ratio = 16 / 9) {
    if (small.matches) return [1, 1];
    const room = canvas.width / canvas.height;
    return [Math.min(1, ratio / room), Math.min(1, room / ratio)];
  }

  // The part of a picture that fills the frame
  const part = (ratio, shape) => [Math.min(1, shape / ratio), Math.min(1, ratio / shape)];

  function render() {
    const { tex: b, ratio: after } = pictureAt(to);
    const { tex: a = b, ratio: before = after } = pictureAt(from);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    // While one case replaces the other, the frame grows from the shape of the first into the shape of the second
    const first = frameOf(before), second = frameOf(after);
    const [w, h] = first.map((size, i) => size + (second[i] - size) * eased);
    stage.style.clipPath = `inset(${(50 - h * 50).toFixed(3)}% ${(50 - w * 50).toFixed(3)}% round 8px)`;
    // The name stands halfway between the top of the block and the top of the picture
    caption.style.setProperty('--picture-top', `${stage.offsetTop + stage.clientHeight * (1 - h) / 2}px`);
    if (!b) return;
    const shape = canvas.width * w / (canvas.height * h);
    gl.uniform2f(u.frame, w, h);
    gl.uniform4f(u.fit, ...part(before, shape), ...part(after, shape));
    gl.uniform1f(u.ratio, shape);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, a);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, b);
    gl.uniform1f(u.t, eased);
    gl.uniform1f(u.side, side);
    gl.uniform2f(u.way, -0.6, -0.4);
    gl.uniform1i(u.plain, plain);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    dirty = false;
  }

  function resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.max(1, stage.clientWidth * dpr);
    canvas.height = Math.max(1, stage.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    render(); // resizing clears the canvas, so repaint before the browser shows it
  }

  function draw(now) {
    requestAnimationFrame(draw);
    if (!visible) return;
    const dt = Math.min(now - last, 50);
    last = now;

    const here = pictureAt(to), after = pictureAt(to + 1);
    const waiting = !here.tex && !here.failed;
    loading.hidden = !waiting || open;

    if (t < 1 && !waiting) {
      t = Math.min(1, t + dt / (plain ? SLIDE : TURN));
      dirty = true;
      if (t === 1) {
        const gone = pictureAt(from);
        // A short video, or the only one of its case, plays from the start every time
        if (gone.video && gone !== here && (small.matches || caseAt(from).pictures.length === 1)) gone.video.currentTime = 0;
        play();
      }
    } else if (!paused && !open && !held && !waiting && !focused()) {
      elapsed += dt;
      if (elapsed > HOLD && (after.tex || after.failed)) go(1);
    }

    // The name goes away with the old case and comes back with the new one
    const between = t < 0.65;
    caption.classList.toggle('between', between);
    if (named !== to && (!between || t > 0.3)) name();

    const current = mod(to, screens.length);
    dots.forEach((dot, i) => dot.toggleAttribute('aria-current', i === current));
    dots[current].style.setProperty('--full', open || held ? 1 : Math.min(1, elapsed / HOLD)); // the stick is full when it is time for the next case

    [here, t < 1 && pictureAt(from)].forEach(picture => {
      if (!picture?.fresh) return;
      picture.fresh = false;
      upload(picture, picture.video);
    });
    if (dirty) render();
  }

  let press = null, moved = 0;
  stage.addEventListener('pointerdown', e => {
    press = [e.clientX, e.clientY];
    moved = 0;
  });
  addEventListener('pointermove', e => {
    if (!press) return;
    const x = e.clientX - press[0], y = e.clientY - press[1];
    moved = Math.abs(x) > Math.abs(y) ? x : y;
    if (small.matches && (pull || Math.abs(x) > 8 && moved === x)) pullRow(e.clientX);
  });
  addEventListener('pointerup', () => {
    if (press && small.matches) dropRow();
    else if (press && Math.abs(moved) > 24) go(moved > 0 ? 1 : -1); // the new case follows the hand
    press = null;
  });
  addEventListener('pointercancel', () => {
    if (press) dropRow();
    press = null;
  });
  stage.addEventListener('click', () => {
    if (Math.abs(moved) < 7) location.href = caseAt(to).url;
  });
  back.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  pause.addEventListener('click', () => setPaused(!paused));
  setPaused(paused);
  name();
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    play();
  }, { rootMargin: '200px' }).observe(stage);
  requestAnimationFrame(draw);
}

if (!gl) {
  stage.innerHTML = '<img src="images/globe/stills/black-signal-respawn.webp" alt="">';
  title.textContent = screens[0].name;
  title.href = screens[0].url;
  tag.textContent = tag.dataset.kind = screens[0].kind;
  pause.hidden = document.querySelector('.globe-nav').hidden = true;
} else if (location.protocol === 'file:') {
  // Browsers forbid WebGL textures from disk, so the double-clicked page takes an embedded copy
  const script = document.createElement('script');
  script.src = 'globe-local.js';
  script.onload = script.onerror = start;
  document.head.append(script);
} else {
  start();
}
