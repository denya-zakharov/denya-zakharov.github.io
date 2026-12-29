// Two quick taps on a picture or a video of a case open it over the page, enlarged at the place of the tap.
// One finger moves it, two fingers change the size. Two taps more, one tap past it, the cross or pinching it small bring it back
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const QUICK = 320; // ms between the taps

  // Calls back when the second tap comes soon and near the first one
  function twoTaps(area, done) {
    let down = null, last = null;
    area.addEventListener('pointerdown', e => {
      down = e.pointerType === 'touch' && e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
      if (!e.isPrimary) last = null;
    });
    area.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return void (last = null);
      const tap = { x: e.clientX, y: e.clientY, target: e.target, time: e.timeStamp };
      const second = last && tap.time - last.time < QUICK && tap.target === last.target && Math.hypot(tap.x - last.x, tap.y - last.y) < 40;
      last = second ? null : tap;
      if (second) done(tap);
    });
    area.addEventListener('pointercancel', () => { down = last = null; });
  }

  // A video plays on in its place, and its frames are drawn enlarged. A phone has a small copy of it there,
  // so the full one loads too and takes over as soon as it plays
  function show(video, canvas) {
    const pen = canvas.getContext('2d');
    let source = video, full = null, frame = 0;
    const draw = () => {
      if (source.readyState > 1) {
        if (canvas.width !== source.videoWidth) [canvas.width, canvas.height] = [source.videoWidth, source.videoHeight];
        pen.drawImage(source, 0, 0);
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    const src = video.getAttribute('src') || '';
    if (src.includes('video/small/') && !video.paused && !navigator.connection?.saveData) {
      full = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true });
      full.addEventListener('loadedmetadata', () => { full.currentTime = video.currentTime; }, { once: true });
      full.addEventListener('timeupdate', () => {
        if (source === full || full.seeking || full.readyState < 3 || full.paused) return;
        // It has loaded for a while, and the small one has gone ahead
        if (Math.abs(full.currentTime - video.currentTime) > 0.3) full.currentTime = video.currentTime;
        else source = full;
      });
      full.src = src.replace('video/small/', 'video/');
      full.play().catch(() => {});
    }
    return () => {
      cancelAnimationFrame(frame);
      full?.pause();
      full?.removeAttribute('src');
      full?.load(); // stops the download
    };
  }

  function open(picture, tap) {
    const from = picture.getBoundingClientRect();
    const view = document.createElement('dialog');
    view.className = 'zoom';
    view.setAttribute('aria-label', picture.alt || 'Picture');
    const isVideo = picture.tagName === 'VIDEO';
    view.innerHTML = `${isVideo ? '<canvas class="zoomed"></canvas>' : '<img class="zoomed" alt="" draggable="false">'}${closeButton}`;
    const image = view.firstChild;
    const stop = isVideo ? show(picture, image) : null;
    if (!isVideo) {
      image.src = picture.currentSrc || picture.src;
      // The grid of small pictures loads small copies
      const large = image.src.replace(/images\/letters\/(?!large\/)/, 'images/letters/large/');
      if (large !== image.src) Object.assign(new Image(), { src: large, onload() { image.src = large; } });
    }

    // The picture is laid out enlarged, so it stays sharp; x and y are its corner, k is the size against this one
    const width = Math.max(from.width * 2.5, innerWidth * 1.6);
    const height = width * from.height / from.width;
    image.style.width = `${width}px`;
    image.style.height = `${height}px`;
    let x, y, k, closing = false, glide = 0;

    const draw = () => { image.style.transform = `translate(${x}px, ${y}px) scale(${k})`; };
    const move = (nx, ny, nk, smooth) => {
      image.classList.toggle('smooth', smooth && !calm.matches);
      if (smooth) image.getBoundingClientRect(); // the transition starts from the place on the screen
      [x, y, k] = [nx, ny, nk];
      draw();
    };
    // A side longer than the screen has no gaps at its ends, a shorter one stands in the middle
    const keep = (at, size, room) => size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, at));
    const inside = (nx, ny, nk) => [keep(nx, width * nk, innerWidth), keep(ny, height * nk, innerHeight), nk];
    const whole = Math.min(innerWidth / width, innerHeight / height, from.width / width);

    function close() {
      if (closing) return;
      closing = true;
      cancelAnimationFrame(glide);
      const back = picture.getBoundingClientRect();
      view.classList.remove('shown');
      move(back.left, back.top, back.width / width, true);
      setTimeout(() => view.close(), calm.matches ? 0 : 300);
    }

    move(from.left, from.top, from.width / width, false);
    document.body.append(view);
    view.showModal();
    picture.style.opacity = 0; // a hidden video could stop
    view.getBoundingClientRect();
    view.classList.add('shown');
    // The place under the finger stays under it
    move(...inside(tap.x - (tap.x - from.left) / from.width * width, tap.y - (tap.y - from.top) / from.height * height, 1), true);

    const fingers = new Map();
    let speed = [0, 0], moved = 0, past = null;
    const centre = () => {
      const points = [...fingers.values()];
      const [a, b = a] = points;
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    view.addEventListener('pointerdown', e => {
      if (closing || e.target.closest('button')) return;
      cancelAnimationFrame(glide);
      // Caught in the middle of a transition, the picture stays where it is seen
      const seen = image.getBoundingClientRect();
      const outside = e.clientX < seen.left || e.clientX > seen.right || e.clientY < seen.top || e.clientY > seen.bottom;
      past = outside && !fingers.size ? { x: e.clientX, y: e.clientY } : null;
      move(seen.left, seen.top, seen.width / width, false);
      view.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      speed = [0, 0];
    });
    view.addEventListener('pointermove', e => {
      if (closing || !fingers.has(e.pointerId)) return;
      const before = centre();
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const now = centre();
      const size = Math.min(2.5, Math.max(whole * 0.6, before.gap && now.gap ? k * now.gap / before.gap : k));
      const nx = now.x - (before.x - x) * size / k, ny = now.y - (before.y - y) * size / k;
      // Past its edge the picture follows the finger three times slower
      const [ex, ey] = inside(nx, ny, size);
      const pull = fingers.size > 1 ? 1 : 1 / 3;
      const px = Math.abs(nx - ex) > Math.abs(x - ex) ? x + (nx - x) * pull : nx;
      const py = Math.abs(ny - ey) > Math.abs(y - ey) ? y + (ny - y) * pull : ny;
      const time = Math.max(1, e.timeStamp - moved);
      speed = fingers.size > 1 ? [0, 0] : [(px - x) / time, (py - y) / time];
      moved = e.timeStamp;
      move(px, py, size, false);
    });
    const lift = e => {
      if (!fingers.delete(e.pointerId) || closing || fingers.size) return;
      if (k < whole * 0.85) return close();
      if (k < whole) return move(...inside(x, y, whole), true);
      const [ex, ey] = inside(x, y, k);
      const thrown = e.timeStamp - moved < 60 && Math.hypot(...speed) > 0.15 && !calm.matches;
      if (!thrown || Math.abs(ex - x) > 1 && Math.abs(ey - y) > 1) return void (ex !== x || ey !== y ? move(ex, ey, k, true) : 0);
      // A quick swipe goes on by itself and slows down
      let last = performance.now();
      const step = now => {
        const dt = Math.min(32, now - last);
        last = now;
        move(...inside(x + speed[0] * dt, y + speed[1] * dt, k), false);
        speed = speed.map(v => v * 0.995 ** dt);
        if (Math.hypot(...speed) > 0.02) glide = requestAnimationFrame(step);
      };
      glide = requestAnimationFrame(step);
    };
    view.addEventListener('pointerup', e => {
      const tapped = past && Math.hypot(e.clientX - past.x, e.clientY - past.y) < 10;
      lift(e);
      if (tapped) close();
    });
    view.addEventListener('pointercancel', lift);

    twoTaps(view, close);
    view.querySelector('button').addEventListener('click', close);
    view.addEventListener('cancel', e => {
      e.preventDefault();
      close();
    });
    addEventListener('resize', close, { once: true }); // the phone was turned
    view.addEventListener('close', () => {
      removeEventListener('resize', close);
      stop?.();
      picture.style.opacity = '';
      view.remove();
    });
    // The page under it neither scrolls nor zooms
    view.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }

  const page = document.querySelector('.project-wrapper');
  // A picture inside a link opens the link with the first tap
  if (page) twoTaps(page, tap => tap.target.matches('img:not(.icon), video') && !tap.target.closest('a, button') && (tap.target.naturalWidth || tap.target.readyState > 1) && open(tap.target, tap));
})();
