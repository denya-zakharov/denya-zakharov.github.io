// The cases on the home page: one fills the whole frame, and the next one comes in from the top left corner behind an edge of thick glass.
// HUD is the interface of the battle, UI is everything outside it.
// Every file is 16:9. A round goes through all the cases, and the next round shows other pictures of them
const screens = [
  ['Black Signal', 'wg-black-signal.html', 'HUD', ['black-signal.mp4', 'black-signal-respawn.mp4']],
  ['Neon Dash', 'wg-neon-dash.html', 'HUD', ['neon-race.mp4', 'neon-teleport.mp4']],
  ["Jade Emperor's Challenge", 'wg-jade-emperor.html', 'UI', ['jade-cards.mp4', 'jade-progression.mp4']],
  ['WoT Homepage Redesign', 'wg-home-page_redesign.html', 'Web', ['home-scroll.mp4', 'home-holiday-ops.mp4', 'home-responsive.mp4', 'home-cards.mp4', 'home-menu.mp4']],
  ['Equalize!', 'wg-equalize.html', 'UI', ['event-missions.mp4', 'event-progression.mp4']],
  ['Wrike Blog', 'wrike-blog.html', 'Web', ['blog-main.webp', 'blog-covers.webp', 'blog-article.webp']],
  ['WoT Rich Articles', 'wg-wysiwyg.html', 'Web', ['articles-last-stand.mp4', 'articles-tank-stats.mp4']],
  ['WoT Registration Flow', 'wg-multistep-regform.html', 'Web', ['regform-steps.mp4', 'regform-screens.webp']],
  ['WoT Cookie Banner', 'wg-cookie-banner.html', 'Web', ['cookie-settings.mp4', 'cookie-screens.webp']],
].map(([name, url, kind, files]) => ({ name, url, kind, pictures: files.map(file => ({ file })) }));

const HOLD = 4500;   // ms, a case stays on the screen
const TURN = 1100;   // ms, the glass goes across

const block = document.querySelector('.image-section');
const stage = document.querySelector('.globe');
const canvas = stage.querySelector('canvas');
const title = document.querySelector('.globe-title');
const tag = document.querySelector('.globe-tag');
const caption = document.querySelector('.globe-caption');
const pause = document.querySelector('.globe-pause');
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
void main() {
  // Distance along the way from 0 to 1, the new case comes from 1; the edge of the glass runs across it
  float x = dot(uv, abs(way));
  float turn = side * sign(way.x + way.y);
  if (turn < 0.0) x = 1.0 - x;
  vec2 along = abs(way) * vec2(0.316, 1); // square to the edge on a 16:9 picture
  along *= turn / dot(along, abs(way));
  vec2 across = normalize(vec2(-abs(way.y), abs(way.x)));
  float y = dot(uv - 0.5, across);

  float mid = sin(3.14159 * t);
  float glass = smoothstep(0.0, 0.12, mid);
  float edge = mix(1.25, -0.25, t) + 0.1 * mid * cos(3.0 * y / (abs(across.x) + abs(across.y)));
  float d = x - edge;
  float k = exp(-abs(d) / 0.075) * glass;
  vec3 mixed;
  // Red, green and blue bend differently, which gives the colored rim
  for (int i = 0; i < 3; i++) {
    float bend = k * (0.1 + 0.035 * float(i));
    vec2 q = uv - along * sign(d) * bend + across * y * k * 0.25;
    float a = texture(from, q + along * t * 0.12)[i];
    float b = texture(to, 0.5 + (q - 0.5) / (1.0 + 0.18 * (1.0 - t)))[i];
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

const isVideo = picture => picture.file.endsWith('.mp4');

function start() {
  const glass = program(vert, frag);
  gl.useProgram(glass);
  const u = Object.fromEntries(['from', 'to', 't', 'side', 'way'].map(name => [name, gl.getUniformLocation(glass, name)]));
  gl.uniform1i(u.from, 0);
  gl.uniform1i(u.to, 1);

  // from and to count the cases without end, so the way back from the first one is the last one
  let from = 0, to = 0, t = 1, side = 1, tall = true;
  let elapsed = 0, last = 0, visible = false, paused = still, dirty = true, named = null;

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
    picture.image.src = window.globeLocal?.[picture.file] || `images/globe/${isVideo(picture) ? `stills/${picture.file.replace('.mp4', '.webp')}` : picture.file}`;
  }

  function loadVideo(picture) {
    if (picture.video) return;
    picture.video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
    picture.video.onloadeddata = () => {
      picture.moving = true;
      upload(picture, picture.video);
      play();
    };
    picture.video.onerror = () => { picture.failed = !picture.tex; };
    picture.video.src = window.globeLocal?.[picture.file] || `images/globe/${picture.file}`;
  }

  // First frames for the neighbours, videos only for this case and then for the next one
  function fetchAround() {
    if (!visible) return;
    const local = !!window.globeLocal; // the embedded copy has no separate first frames
    [0, 1, -1, 2].forEach(offset => {
      const picture = pictureAt(to + offset);
      if (isVideo(picture) && local) loadVideo(picture);
      else loadStill(picture);
    });
    if (still || navigator.connection?.saveData) return;
    const here = pictureAt(to), after = pictureAt(to + 1);
    if (isVideo(here)) loadVideo(here);
    if (isVideo(after) && (!isVideo(here) || here.moving || here.failed)) loadVideo(after);
  }

  function play() {
    const shown = [pictureAt(to), t < 1 && pictureAt(from)];
    screens.forEach(({ pictures }) => pictures.forEach(picture => {
      if (!picture.video) return;
      if (visible && !paused && shown.includes(picture)) picture.video.play().catch(() => {});
      else picture.video.pause();
    }));
    fetchAround();
  }

  function go(step) {
    from = to;
    to += step;
    side = Math.sign(step);
    tall = !small.matches; // on a phone up and down is for the page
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
  }

  // Nothing moves away from under the keyboard
  const focused = () => [title, back, next, ...dots].some(el => el.matches(':focus-visible'));

  const dots = screens.map((screen, i) => {
    const dot = document.createElement('button');
    const ahead = () => i - mod(to, screens.length);
    dot.setAttribute('aria-label', screen.name);
    dot.addEventListener('pointerenter', () => loadStill(pictureAt(to + ahead())));
    dot.addEventListener('click', () => ahead() && go(ahead()));
    return dot;
  });
  document.querySelector('.globe-dots').append(...dots);

  // Stops everything: the time of the case, its video and the shapes behind it
  function setPaused(value) {
    paused = value;
    block.classList.toggle('paused', paused);
    pause.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    play();
  }

  function render() {
    const a = pictureAt(from).tex, b = pictureAt(to).tex;
    if (!b) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, a || b);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, b);
    gl.uniform1f(u.t, t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
    gl.uniform1f(u.side, side);
    gl.uniform2f(u.way, ...(tall ? [-0.6, -0.4] : [1, 0]));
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
    loading.hidden = !waiting;

    if (t < 1 && !waiting) {
      t = Math.min(1, t + dt / TURN);
      dirty = true;
      if (t === 1) play();
    } else if (!paused && !waiting && !focused()) {
      elapsed += dt;
      if (elapsed > HOLD && (after.tex || after.failed)) go(1);
    }

    // The name goes away with the old case and comes back with the new one
    const between = t < 0.65;
    caption.classList.toggle('between', between);
    if (named !== to && (!between || t > 0.3)) name();

    const current = mod(to, screens.length);
    dots.forEach((dot, i) => dot.toggleAttribute('aria-current', i === current));

    [here, t < 1 && pictureAt(from)].forEach(picture => {
      if (!picture?.moving || picture.video.paused || picture.video.currentTime === picture.time) return;
      picture.time = picture.video.currentTime;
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
  });
  addEventListener('pointerup', () => {
    if (press && Math.abs(moved) > 24) go((moved > 0) === !small.matches ? 1 : -1); // the new case follows the hand
    press = null;
  });
  addEventListener('pointercancel', () => { press = null; });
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
  stage.innerHTML = '<img src="images/globe/stills/black-signal.webp" alt="">';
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
