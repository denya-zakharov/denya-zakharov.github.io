const home = ['WoT Homepage Redesign', 'wg-home-page_redesign.html'];
const regform = ['WoT Registration Flow', 'wg-multistep-regform.html'];
const cookie = ['WoT Cookie Banner', 'wg-cookie-banner.html'];
const articles = ['WoT Rich Articles', 'wg-wysiwyg.html'];
const blog = ['Wrike Blog', 'wrike-blog.html'];

// Every file is 16:9
const slides = [
  ['home-scroll.mp4', home],
  ['articles-hero.webp', articles],
  ['regform-steps.mp4', regform],
  ['blog-main.webp', blog],
  ['home-holiday-ops.mp4', home],
  ['cookie-settings.mp4', cookie],
  ['articles-widgets.webp', articles],
  ['home-responsive.mp4', home],
  ['blog-covers.webp', blog],
  ['regform-screens.webp', regform],
  ['home-cards.mp4', home],
  ['cookie-screens.webp', cookie],
  ['home-menu.mp4', home],
  ['blog-article.webp', blog],
].map(([file, [name, url]]) => ({ file, name, url }));

const STEP = Math.PI * 2 / 5.5; // angle between neighbours on the spiral
const DROP = 0.2;               // height between neighbours
const CAMERA = 3.3;
const TILE = 0.92;
const FRONT = 1.62;              // how much the front card grows
const FRONT_SHARE = 0.78;       // of the stage width
const FRONT_MAX = 1300;         // px, larger looks blurry
const NEXT_DIM = 0.3;            // how much the previous and next cards are dimmed
const HOLD = 4500;

const stage = document.querySelector('.globe');
const canvas = stage.querySelector('canvas');
const caption = document.querySelector('.globe-title');
const [back, pause, next] = document.querySelectorAll('.globe-controls button');
const ring = pause.querySelector('.ring');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });

const mod = i => ((i % slides.length) + slides.length) % slides.length;
const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = clamp01(x), x * x * (3 - 2 * x));

const tileVert = `#version 300 es
in vec2 p;
uniform float angle, shift, y, size, bend, focal, aspect;
out vec2 uv;
void main() {
  uv = p + 0.5;
  float x = p.x * size;
  vec2 q = vec2(sin(x / bend) * bend, 1.0 + (cos(x / bend) - 1.0) * bend);
  float c = cos(angle), s = sin(angle);
  vec3 w = vec3(q.x * c + q.y * s + shift, y + p.y * size * 0.5625, q.y * c - q.x * s);
  gl_Position = vec4(w.x * focal, w.y * focal * aspect, 0.0, ${CAMERA.toFixed(1)} - w.z);
}`;

const tileFrag = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D tex;
uniform float light;
uniform vec3 ground;
out vec4 color;
void main() {
  vec2 q = abs(uv - 0.5) * vec2(16.0, 9.0) - vec2(8.0, 4.5) + 0.3;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.3;
  float a = clamp(-d / fwidth(d), 0.0, 1.0);
  // The far side is seen from behind: flip it so that text stays readable
  vec2 t = vec2(gl_FrontFacing ? uv.x : 1.0 - uv.x, 1.0 - uv.y);
  color = vec4(mix(ground, texture(tex, t).rgb, light), a);
}`;

const lensVert = `#version 300 es
in vec2 p;
out vec2 uv;
void main() { uv = p + 0.5; gl_Position = vec4(p * 2.0, 0.0, 1.0); }`;

// Clean centre; towards the corners the picture stretches and splits into a spectrum
const lensFrag = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D tex;
out vec4 color;
void main() {
  vec2 c = uv - 0.5;
  float d = smoothstep(0.68, 1.08, length(c) * 1.414);
  vec3 sum = vec3(0.0), weight = vec3(0.0);
  for (int i = 0; i < 24; i++) {
    float t = (float(i) + 0.5) / 24.0;
    vec3 w = clamp(1.5 - abs(4.0 * t - vec3(1.0, 2.0, 3.0)), 0.0, 1.0);
    sum += w * texture(tex, 0.5 + c * (1.0 - d * (0.11 + 0.21 * t))).rgb;
    weight += w;
  }
  color = vec4(sum / weight, 1.0);
}`;

function program(vert, frag) {
  const p = gl.createProgram();
  [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(([type, source]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
  });
  gl.bindAttribLocation(p, 0, 'p');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  return p;
}

function texture() {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return t;
}

function upload(slide) {
  gl.bindTexture(gl.TEXTURE_2D, slide.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, slide.media);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  slide.ready = true;
}

function load(slide) {
  const src = window.globeLocal?.[slide.file] || `images/globe/${slide.file}`;
  slide.tex = texture();
  if (slide.file.endsWith('.webp')) {
    slide.media = new Image();
    slide.media.onload = () => upload(slide);
  } else {
    slide.media = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
    slide.media.onloadeddata = () => upload(slide);
    slide.video = true;
  }
  slide.media.src = src;
}

function start() {
  const tile = program(tileVert, tileFrag);
  const lens = program(lensVert, lensFrag);
  const u = Object.fromEntries(['angle', 'shift', 'y', 'size', 'bend', 'focal', 'aspect', 'light', 'ground'].map(n => [n, gl.getUniformLocation(tile, n)]));
  const COLUMNS = 24;
  const strip = Array.from({ length: COLUMNS + 1 }, (_, i) => [i / COLUMNS - 0.5, 0.5, i / COLUMNS - 0.5, -0.5]).flat();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const scene = texture();
  const buffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);

  let focal = 1, aspect = 1, spread = 1;
  let pos = 0, speed = 0, target = 0;
  let drag = null, moved = 0, hovering = false, visible = true;
  let last = 0, elapsed = 0, paused = still, shown = null;

  function resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.max(1, stage.clientWidth * dpr);
    canvas.height = Math.max(1, stage.clientHeight * dpr);
    aspect = canvas.width / canvas.height;
    const share = Math.min(FRONT_SHARE, FRONT_MAX / stage.clientWidth);
    focal = (CAMERA - 1) * 2 * share / (TILE * FRONT);
    spread = Math.max(1, 0.8 * CAMERA / focal); // side cards reach the edges on any width
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    render(); // resizing clears the canvas, so repaint before the browser shows it
  }

  // Cards of the spiral around the current position, far ones first
  function cards() {
    const list = [];
    for (let i = Math.round(pos) - 11; i <= Math.round(pos) + 11; i++) {
      const off = i - pos;
      const focus = smooth(1 - Math.abs(off));
      const angle = off * STEP;
      list.push({
        i, angle, focus,
        shift: Math.sin(angle) * (spread - 1),
        y: -off * DROP,
        z: Math.cos(angle) + focus,
        size: TILE * (1 + (FRONT - 1) * focus),
        bend: 1.1 + 3 * focus,
        light: (0.2 + 0.8 * smooth((Math.cos(angle) + 0.3) / 0.8)) * (1 - NEXT_DIM * smooth(1 - Math.abs(Math.abs(off) - 1))),
      });
    }
    return list.sort((a, b) => a.z - b.z);
  }

  function pick(e) {
    const box = canvas.getBoundingClientRect();
    let x = (e.clientX - box.left) / box.width - 0.5;
    let y = 0.5 - (e.clientY - box.top) / box.height;
    const bent = 1 - smooth((Math.hypot(x, y) * 1.414 - 0.68) / 0.4) * 0.215;
    x *= 2 * bent;
    y *= 2 * bent;
    return cards().reverse().find(({ angle, shift, y: cy, size }) => {
      const edge = side => {
        const k = focal / (CAMERA - Math.cos(angle) + side * Math.sin(angle) * size / 2);
        return { x: (shift + Math.sin(angle) + side * Math.cos(angle) * size / 2) * k, k: k * aspect };
      };
      const a = edge(-1), b = edge(1);
      const t = (x - a.x) / (b.x - a.x);
      const k = a.k + (b.k - a.k) * t;
      return t >= 0 && t <= 1 && Math.abs(y - cy * k) <= size * 0.28125 * k;
    });
  }

  function go(i) {
    target = i;
    elapsed = 0;
  }

  function setPaused(value) {
    paused = value;
    pause.classList.toggle('paused', paused);
    pause.setAttribute('aria-label', paused ? 'Play' : 'Pause');
  }

  function draw(now) {
    requestAnimationFrame(draw);
    if (!visible) return;
    const dt = Math.min(now - last, 50) / 1000;
    last = now;

    if (!drag) {
      if (!paused && !hovering) elapsed += dt * 1000;
      if (elapsed > HOLD) go(target + 1);
      if (still) pos = target;
      speed += ((target - pos) * 28 - speed * 10.6) * dt;
      pos += speed * dt;
    }

    const front = slides[mod(Math.round(pos))];
    if (front !== shown) {
      shown = front;
      caption.textContent = front.name;
      caption.href = front.url;
    }

    ring.style.strokeDashoffset = 1 - elapsed / HOLD;

    slides.forEach(s => {
      if (s.video && s.ready && !s.media.paused && s.media.currentTime !== s.time) {
        s.time = s.media.currentTime;
        upload(s);
      }
    });
    render();
  }

  // Far cards fade into the page colour; read every frame, it follows the CSS theme transition
  const style = getComputedStyle(stage.parentElement);

  function render() {
    const ground = style.backgroundColor.match(/[\d.]+/g).slice(0, 3).map(v => v / 255);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...ground, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.useProgram(tile);
    gl.uniform3fv(u.ground, ground);
    gl.uniform1f(u.focal, focal);
    gl.uniform1f(u.aspect, aspect);
    cards().forEach(card => {
      const slide = slides[mod(card.i)];
      if (!slide.ready) return;
      gl.bindTexture(gl.TEXTURE_2D, slide.tex);
      ['angle', 'shift', 'y', 'size', 'bend', 'light'].forEach(n => gl.uniform1f(u[n], card[n]));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLUMNS + 1) * 2);
    });

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.useProgram(lens);
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLUMNS + 1) * 2);
  }

  stage.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, pos };
    moved = 0;
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    moved = Math.max(moved, Math.abs(e.clientX - drag.x));
    if (moved > 6) stage.classList.add('dragging');
    const next = drag.pos - (e.clientX - drag.x) / stage.clientWidth * 2.2;
    speed = 0;
    pos = next;
  });
  const drop = () => {
    if (!drag) return;
    const shift = pos - drag.pos;
    if (moved > 6) go(Math.abs(shift) > 0.15 ? Math.round(pos + Math.sign(shift) * 0.35) : Math.round(drag.pos));
    drag = null;
    stage.classList.remove('dragging');
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);

  stage.addEventListener('click', e => {
    const card = moved <= 6 && pick(e);
    if (!card) return;
    if (card.i === Math.round(pos)) location.href = slides[mod(card.i)].url;
    else go(card.i);
  });
  stage.addEventListener('pointermove', e => {
    if (drag || e.pointerType === 'touch') return;
    const card = pick(e);
    hovering = card?.i === Math.round(pos);
    stage.style.cursor = card ? 'pointer' : '';
  });
  stage.addEventListener('pointerleave', () => { hovering = false; });

  back.addEventListener('click', () => go(target - 1));
  next.addEventListener('click', () => go(target + 1));
  pause.addEventListener('click', () => setPaused(!paused));
  setPaused(paused);

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!still) slides.forEach(s => s.video && (visible ? s.media.play().catch(() => {}) : s.media.pause()));
  }).observe(stage);

  slides.forEach(load);
  resize();
  requestAnimationFrame(draw);
}

if (!gl) {
  stage.innerHTML = '<img src="images/globe/articles-hero.webp" alt="">';
} else if (location.protocol === 'file:') {
  // Browsers forbid WebGL textures from disk, so the double-clicked page takes an embedded copy
  const script = document.createElement('script');
  script.src = 'globe-local.js';
  script.onload = script.onerror = start;
  document.head.append(script);
} else {
  start();
}
