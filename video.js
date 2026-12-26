// A phone gets the same videos up to 720 pixels wide; the ones without a small copy stay as they are
if (Math.min(screen.width, screen.height) <= 600) document.querySelectorAll('video[src^="video/"]').forEach(video => {
  const full = video.getAttribute('src');
  video.addEventListener('error', () => { video.src = full; }, { once: true });
  video.src = full.replace('video/', 'video/small/');
});

// On a touch screen the controls would cover a video all the time. There they come with a tap
// and leave after a few seconds, with a tap past the video, or when it scrolls away
const touch = matchMedia('(hover: none)').matches;
function hideControls(video) {
  let timer, single;
  const hide = () => {
    clearTimeout(timer);
    video.controls = false;
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (video.paused || video.seeking) return; // still in use: the next play starts the count again
      if (video.webkitDisplayingFullscreen || document.fullscreenElement) return later();
      hide();
    }, 4000);
  };
  video.showControls = () => {
    video.controls = true;
    later();
  };
  video.addEventListener('click', () => {
    if (video.controls) return later();
    // Two quick taps enlarge the video (zoom.js), so the controls wait for the second one
    clearTimeout(single);
    single = single ? null : setTimeout(() => {
      single = null;
      video.showControls();
    }, 330);
    if (video.paused) video.play().catch(() => {}); // Low Power Mode doesn't let it start by itself
  });
  ['play', 'seeked', 'volumechange'].forEach(name => video.addEventListener(name, () => video.controls && later()));
  document.addEventListener('pointerdown', e => e.target !== video && hide());
  new IntersectionObserver(([{ isIntersecting }]) => isIntersecting || hide()).observe(video);
  hide();
}

// A video starts when it can play without stops; until then a bubble over its poster says it is on the way
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const start = new Map(), refused = new Set();
  ['touchend', 'click'].forEach(name => document.addEventListener(name, () => {
    refused.forEach(video => video.inView && video.play().then(() => {
      refused.delete(video);
      video.controls = false;
    }, () => {}));
  }));

  document.querySelectorAll('video[poster]').forEach(video => {
    const box = document.createElement('div');
    box.className = 'video-box';
    video.replaceWith(box);
    box.innerHTML = '<div class="loading" aria-hidden="true" hidden>Loading video</div>';
    box.prepend(video);
    const loading = box.querySelector('.loading');
    let asked = false, ready = false;
    if (touch) hideControls(video);

    // The controls bring the browser's own spinner, so they wait too
    const wait = on => {
      loading.hidden = !on;
      if (!touch) video.controls = !on;
    };

    const go = () => {
      ready = true;
      wait(false);
      if (video.inView) video.play().catch(() => {});
    };
    // Safari may stop loading ahead and report "suspend" instead
    ['canplaythrough', 'suspend'].forEach(name => video.addEventListener(name, () => asked && !ready && go()));
    ['playing', 'error'].forEach(name => video.addEventListener(name, () => wait(false)));

    // A phone loads nothing until a video is asked to play, so there it is asked at once.
    // Low Power Mode refuses until the first tap anywhere on the page
    const play = () => {
      if (video.paused && !video.ended) wait(video.readyState < 3);
      video.play().catch(e => {
        if (e.name !== 'NotAllowedError') return;
        wait(false);
        video.showControls();
        refused.add(video);
      });
    };

    start.set(video, () => {
      if (touch) return play();
      if (ready) return go();
      if (asked) return;
      asked = true;
      wait(true);
      video.preload = 'auto';
      setTimeout(() => ready || go(), 8000);
    });
  });

  const seen = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    target.inView = isIntersecting;
    if (isIntersecting) start.get(target)();
    else target.pause();
  }), { threshold: 0.4 });
  start.forEach((_, video) => seen.observe(video));
}

// A mark with a time opens the full video over the page at this moment. Pages opened as files keep the link: YouTube doesn't play there
if (location.protocol !== 'file:') {
  document.querySelectorAll('.video-marks a').forEach(mark => mark.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const query = new URL(mark.href).searchParams;
    const title = mark.textContent.trim();
    const player = document.createElement('dialog');
    player.className = 'player';
    player.setAttribute('aria-label', title);
    player.innerHTML = `<iframe allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
      ${closeButton}`;
    const frame = player.querySelector('iframe');
    frame.title = title;
    frame.src = `https://www.youtube-nocookie.com/embed/${query.get('v')}?start=${parseInt(query.get('t'))}&autoplay=1&playsinline=1&rel=0`;
    // The button and a click past the video close it; Escape works by itself
    player.addEventListener('click', ({ target }) => (target === player || target.closest('button')) && player.close());
    player.addEventListener('close', () => player.remove());
    document.body.append(player);
    player.showModal();
  }));
}
