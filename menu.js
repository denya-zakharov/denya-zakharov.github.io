const projects = {
  2026: [
    ['WoT Black Signal', 'wg-black-signal.html'],
    ['WoT Neon Dash', 'wg-neon-dash.html']
  ],
  2025: [
    ['WoT Equalize!', 'wg-equalize.html'],
    ["WoT Jade Emperor's Challenge", 'wg-jade-emperor.html'],
    ['WoT Rich Articles', 'wg-wysiwyg.html'],
  ],
  2024: [
    ['WoT Homepage Redesign', 'wg-home-page_redesign.html'],
    ['WoT Registration Flow', 'wg-multistep-regform.html'],
    ['WoT Cookie Banner', 'wg-cookie-banner.html'],
  ],
  2023: [
    ['Wrike Blog', 'wrike-blog.html'],
    ['Wrike Marketing Campaigns', 'wrike-marketing-campaigns.html'],
    ['Wrike Screenshot Library', 'wrike-screenshot-library.html'],
  ],
  Earlier: [
    ['36 Days of Type', '36-days-of-type.html'],
    ['Wrike Design System', 'https://www.behance.net/gallery/106911383/Wrike-Web-Design-System'],
    ['Wrike Banner Design System', 'https://www.behance.net/gallery/112182029/Banner-Design-System'],
    ['Wrike Character Builder', 'https://www.behance.net/gallery/129599179/Wrike-Character-Builder'],
    ['Wrike Dark Matter of Work', 'https://www.behance.net/gallery/163857027/Dark-Matter-of-Work-campaign'],
  ],
};

const here = location.pathname.split('/').pop().replace('.html', '');
const isCurrent = ([, url]) => url === here + '.html';

const externalIcon = `
  <svg class="external" viewBox="0 0 16 16" role="img" aria-label="opens in a new tab">
    <path d="M7 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5V9M10 2h4v4M14 2 7.5 8.5"/>
  </svg>`;

const link = item => {
  const external = item[1].startsWith('http');
  return `<li><a href="${item[1]}"${external ? ' target="_blank"' : ''}${isCurrent(item) ? ' aria-current="page"' : ''}>${item[0]}${external ? externalIcon : ''}</a></li>`;
};

// Pages outside the timeline show only the latest year open
const inTimeline = Object.values(projects).flat().some(isCurrent);
const isOpen = year => inTimeline ? projects[year].some(isCurrent) : year === years[0];

const section = year => `
  <li class="collapsible-wrapper">
    <button class="collapsible" aria-expanded="${isOpen(year)}">
      ${year}
      <img class="arrow icon" src="images/icons/arrow.svg" alt="">
    </button>
    <div class="drop"><ul class="nested">${projects[year].map(link).join('')}</ul></div>
  </li>`;

// The same list in the side menu and in the menu on small screens
const years = ['2026', '2025', '2024', '2023', 'Earlier'];
const siteList = (first = '') => `
  <nav class="site-nav" aria-label="Projects">
    <ul class="menu-inside">
      ${first}${years.map(section).join('')}
    </ul>
  </nav>`;

const themeToggle = `
  <button class="theme-toggle" role="switch" aria-label="Dark theme">
    <svg class="sun" viewBox="0 0 20 20"><circle cx="10" cy="10" r="3.5"/><path d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6 16 16M4 16l1.4-1.4M14.6 5.4 16 4"/></svg>
    <svg class="moon" viewBox="0 0 20 20"><path d="M17 11.5A7.3 7.3 0 0 1 8.5 3 7.3 7.3 0 1 0 17 11.5z"/></svg>
  </button>`;

document.getElementById('menu-placeholder').innerHTML = `
  <div class="menu">
    <div class="menu-scroll">${siteList()}</div>
    ${themeToggle}
  </div>`;

// Small screens: the site menu and the chapters open separately. The menu button is in the top right corner,
// and the cross that closes any of them comes to its place
const closeButton = `
  <button class="sheet-close" aria-label="Close">
    <img class="icon" src="images/icons/close.svg" alt="">
  </button>`;

// On a wide screen the way home is always next to the menu, on a small one the menu covers it
const atHome = !here || here === 'index';
const homeLink = `
  <li><a class="menu-home" href="index.html"${atHome ? ' aria-current="page"' : ''}>
    <span><b>Denis Zakharov</b> UX Design Lead</span>
  </a></li>`;

document.body.insertAdjacentHTML('beforeend', `
  <dialog class="sheet site-sheet" aria-label="Menu">
    ${siteList(homeLink)}
    ${closeButton}
    <div class="sheet-bar">${themeToggle}</div>
  </dialog>
  <dialog class="sheet chapter-sheet" aria-label="On this page">
    <div class="chapter-panel"></div>
    ${closeButton}
  </dialog>`);

const menuButton = document.querySelector('.menu-tab-button');
const siteSheet = document.querySelector('.site-sheet');
const chapterSheet = document.querySelector('.chapter-sheet');
menuButton.setAttribute('aria-label', 'Menu');
menuButton.setAttribute('aria-haspopup', 'dialog');
// A dialog gives the focus to its first link, and Safari draws a frame around it. The sheet takes the focus itself
const openSheet = sheet => {
  sheet.showModal();
  sheet.focus({ preventScroll: true });
};
menuButton.addEventListener('click', () => openSheet(siteSheet));
if (atHome) siteSheet.querySelector('.menu-home').addEventListener('click', e => {
  e.preventDefault(); // already here
  siteSheet.close();
  scrollTo({ top: 0 });
});
document.querySelectorAll('.sheet').forEach(sheet => sheet.tabIndex = -1);
document.querySelectorAll('.sheet').forEach(sheet => sheet.addEventListener('click', e => {
  if (e.target === sheet || e.target.closest('.sheet-close, .chapters a')) sheet.close();
}));

const small = matchMedia('(max-width: 1100px)');
small.addEventListener('change', () => document.querySelectorAll('.sheet[open]').forEach(sheet => sheet.close()));

const root = document.documentElement;

// The focus frame is for the keyboard: a tap hides it, Tab brings it back
addEventListener('pointerdown', () => root.classList.add('tapped'), true);
addEventListener('keydown', e => e.key === 'Tab' && root.classList.remove('tapped'), true);
document.addEventListener('touchstart', () => {}, { passive: true }); // without it iPhones don't show :active
// A quick tap is over before :active can be seen
document.querySelectorAll('.sheet').forEach(sheet => sheet.addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a) return;
  a.classList.add('pressed');
  setTimeout(() => a.classList.remove('pressed'), 500);
}));

const toggles = document.querySelectorAll('.theme-toggle');
const setTheme = theme => {
  root.dataset.theme = theme;
  toggles.forEach(toggle => toggle.setAttribute('aria-checked', theme === 'dark'));
};
setTheme(root.dataset.theme);
let fading;
toggles.forEach(toggle => toggle.addEventListener('click', () => {
  root.classList.add('theme-fade');
  setTheme(localStorage.theme = root.dataset.theme === 'dark' ? 'light' : 'dark');
  clearTimeout(fading);
  fading = setTimeout(() => root.classList.remove('theme-fade'), 1000); // if the end of the fade never comes
}));

root.addEventListener('transitionend', e => {
  if (e.target === root && e.propertyName === '--bg') root.classList.remove('theme-fade');
});

document.addEventListener('click', e => {
  const button = e.target.closest('.collapsible');
  if (button) button.setAttribute('aria-expanded', button.getAttribute('aria-expanded') !== 'true');
});

document.querySelectorAll('.content-wrapper > *, .project-wrapper > *').forEach((el, i) => {
  el.classList.add('fade-in', `fade-in-delay-${i}`);
});

// The way back from a case stays in view while reading
document.querySelector('.project-wrapper')?.insertAdjacentHTML('afterbegin', `
  <a href="index.html" class="home-button" aria-label="Home">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3 2 8l5 5M2 8h12"/></svg>
  </a>`);

// A link with a personal code (index.html#key=...) works on pages with nothing hidden too:
// they only remember the code, and the cases open with it later (unlock.js)
const linkCode = !document.querySelector('[data-lock]') && location.hash.match(/^#key=(.+)/)?.[1];
if (linkCode) {
  localStorage.password = decodeURIComponent(linkCode);
  history.replaceState(null, '', location.pathname + location.search);
}

// Chapters of the open page: the intro and every h2
const headings = [...document.querySelectorAll('.case-head, .project-wrapper h2')];
if (headings.length > 1) {
  headings[0].id = 'intro';
  const nav = document.createElement('nav');
  nav.className = 'chapters';
  nav.setAttribute('aria-label', 'On this page');
  const links = headings.map(h => {
    h.id ||= h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const a = document.createElement('a');
    a.href = '#' + h.id;
    a.innerHTML = '<span></span>';
    a.firstChild.textContent = h.id === 'intro' ? 'Intro' : h.textContent;
    return a;
  });
  nav.append(...links);
  nav.style.setProperty('--rows', Math.ceil(links.length / 2)); // for two columns on a phone on its side

  // A timeline of the page, like chapters in a video: every chapter is a piece as long as its text.
  // On a wide screen it stands in place of the scrollbar, on a small one it is a thin line at the top
  const homeButton = document.querySelector('.home-button');
  homeButton.insertAdjacentHTML('afterend', `
    <div class="reading">
      <div class="reading-tip" aria-hidden="true"></div>
      <div class="reading-progress" aria-hidden="true"></div>
    </div>`);
  const bar = document.querySelector('.reading');
  const tip = bar.querySelector('.reading-tip');
  const progress = bar.querySelector('.reading-progress');

  menuButton.insertAdjacentHTML('afterend', `
    <button class="chapter-button" aria-haspopup="dialog">
      <span class="visually-hidden">On this page:</span>
      <span class="chapter-name"></span>
    </button>`);
  const chapterButton = document.querySelector('.chapter-button');
  chapterButton.addEventListener('click', () => {
    openSheet(chapterSheet);
    reveal('instant');
  });

  // One list of chapters: in the bar on a wide screen, in its own sheet on a small one
  const place = () => (small.matches ? chapterSheet.querySelector('.chapter-panel') : bar).prepend(nav);
  small.addEventListener('change', place);
  place();

  let current = -1;

  // In the sheet the current chapter stays in the middle of the list
  const reveal = behavior => {
    const box = nav.getBoundingClientRect(), a = links[current].getBoundingClientRect();
    nav.scrollTo({ top: nav.scrollTop + a.top - box.top - (box.height - a.height) / 2, behavior });
  };

  // The button on a small screen names the current chapter, the tip the one under the pointer or the keyboard focus
  let pointed = null, settled = links[0], timer;
  const showName = () => {
    chapterButton.querySelector('.chapter-name').textContent = settled.textContent;
    if (small.matches) return;
    tip.classList.toggle('shown', !!pointed);
    if (!pointed) return;
    tip.textContent = pointed.textContent;
    const y = pointed.offsetTop + (pointed.offsetHeight - tip.offsetHeight) / 2;
    tip.style.translate = `0 ${Math.max(0, Math.min(bar.clientHeight - tip.offsetHeight, y))}px`;
  };
  // Chapters that only fly by are not named: the name changes when the scrolling stops, or at once after a click
  const settle = a => {
    clearTimeout(timer);
    settled = a;
    showName();
  };
  nav.addEventListener('click', e => e.target.closest('a') && settle(e.target.closest('a')));

  const point = a => {
    pointed = a;
    showName();
  };
  nav.addEventListener('pointerover', e => dragging || point(e.target.closest('a')));
  nav.addEventListener('pointerleave', () => point(null));
  nav.addEventListener('focusin', e => e.target.matches(':focus-visible') && point(e.target));
  nav.addEventListener('focusout', () => point(null));

  // Dragging along the timeline scrolls the page, as the scrollbar would
  let starts = [], end = 1, pressed = null, dragging = false;
  nav.addEventListener('dragstart', e => e.preventDefault());
  nav.addEventListener('pointerdown', e => {
    dragging = false;
    pressed = small.matches || e.button ? null : e.clientY;
  });
  nav.addEventListener('pointermove', e => {
    if (pressed === null || !dragging && Math.abs(e.clientY - pressed) < 4) return;
    if (!dragging) nav.setPointerCapture(e.pointerId);
    dragging = true;
    const i = Math.max(0, links.findLastIndex(a => a.getBoundingClientRect().top <= e.clientY));
    const box = links[i].getBoundingClientRect();
    const part = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
    document.querySelector('.project-wrapper').scrollTo({ top: starts[i] + part * ((starts[i + 1] ?? end) - starts[i]), behavior: 'instant' });
    point(links[i]);
  });
  const release = () => {
    pressed = null;
    setTimeout(() => dragging = false); // after the click that ends the drag
  };
  nav.addEventListener('pointerup', release);
  nav.addEventListener('pointercancel', release);
  nav.addEventListener('click', e => {
    if (!dragging) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  // The timeline doesn't move with the article, so from here the keys that scroll wouldn't reach it
  for (const el of [bar, homeButton]) el.addEventListener('keydown', e => {
    const way = { ' ': e.shiftKey ? -1 : 1, PageDown: 1, PageUp: -1 }[e.key];
    if (!way || small.matches || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const page = document.querySelector('.project-wrapper');
    page.scrollBy({ top: way * page.clientHeight * 0.85 });
  });

  // Nor would the wheel
  bar.addEventListener('wheel', e => {
    if (small.matches || e.ctrlKey) return;
    const page = document.querySelector('.project-wrapper');
    page.scrollBy({ top: e.deltaY * [1, 20, page.clientHeight][e.deltaMode], behavior: 'instant' });
  }, { passive: true });

  const mark = () => {
    if (chapterSheet.open) return; // the list stays still while someone reads it
    const line = Math.min(innerHeight / 3, 240); // a chapter becomes current here; lower on a tall window and a short one would be skipped
    // A short last chapter never reaches the top, so the end of the page counts as it
    const atEnd = [document.querySelector('.project-wrapper'), document.scrollingElement]
      .some(e => e.scrollTop > 0 && e.scrollTop + e.clientHeight >= e.scrollHeight - 2);
    const now = atEnd ? headings.length - 1 : Math.max(0, headings.findLastIndex(h => h.getBoundingClientRect().top < line));

    // Where every chapter starts, in pixels of scrolling: from the top of the page to its end
    const page = small.matches ? document.scrollingElement : document.querySelector('.project-wrapper');
    end = Math.max(1, page.scrollHeight - page.clientHeight);
    starts = headings.map((h, i) => i && Math.min(end, Math.max(0, h.getBoundingClientRect().top + page.scrollTop - line)));
    links.forEach((a, i) => {
      const size = (starts[i + 1] ?? end) - starts[i];
      a.style.setProperty('--size', Math.round(size));
      a.style.setProperty('--read', atEnd || i < now ? 1 : i > now ? 0 : Math.min(1, Math.max(0, (page.scrollTop - starts[i]) / (size || 1))));
    });
    progress.style.scale = `${atEnd ? 1 : page.scrollTop / end} 1`;
    showName();
    clearTimeout(timer);
    timer = setTimeout(() => settle(links[current]), 150);
    if (now === current) return;
    current = now;
    links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    if (small.matches) reveal(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
  };
  addEventListener('scroll', () => {
    if (!dragging) pointed = null; // the page moves on, for example by Space, while the focus or the mouse stays on a chapter
    mark();
  }, { passive: true, capture: true });
  addEventListener('resize', mark);
  // Pictures load and hidden parts open, and the pieces change with the length of the page
  const grown = new ResizeObserver(mark);
  document.querySelectorAll('.project-wrapper > :not(.reading, .home-button)').forEach(el => grown.observe(el));
  chapterSheet.addEventListener('close', mark);
  mark();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

// Site shapes: around the photo on the home page and one at the end of every case
const shapes = [
  '<circle r="26" fill="#f0493d"/>',
  '<path d="M-12-25a25 25 0 0 1 0 50z" fill="#4d7cff"/>',
  '<rect x="-29" y="-9" width="58" height="18" rx="9" fill="#ffc53d"/>',
  '<path d="M0-14V14M-12.1-7 12.1 7M-12.1 7 12.1-7" stroke="var(--ink)" stroke-width="5"/>',
  '<path d="M-26 0H26" fill="none" stroke="#4d7cff" stroke-width="2.5"/><rect x="-6" y="-6" width="12" height="12" fill="var(--bg)" stroke="#4d7cff" stroke-width="2.5"/><circle cx="-26" r="4.5" fill="#4d7cff"/><circle cx="26" r="4.5" fill="#4d7cff"/>',
];
// They float in the card that leads home from the menu. Place in percent of the card, size in pixels, tilt in degrees,
// then how far (in percent of itself), how much and how slowly each of them moves
document.querySelector('.menu-home').insertAdjacentHTML('afterbegin', [
  [0, 97, 6, 52, 0, -14, 14, 0, 9],
  [1, 66, 104, 40, -58, 30, -20, 50, 11],
  [2, 60, -3, 40, -18, -40, 4, 26, 10],
  [3, 91, 58, 24, 15, 14, -12, 180, 12],
  [4, 94, 94, 54, -30, -22, -12, 24, 8],
].map(([i, x, y, size, tilt, dx, dy, turn, time]) => `<svg viewBox="-34 -34 68 68" aria-hidden="true"
  style="width: ${size}px; left: ${x}%; top: ${y}%; margin: ${-size / 2}px; rotate: ${tilt}deg; --dx: ${dx}%; --dy: ${dy}%; --turn: ${turn}deg; --time: ${time}s">${shapes[i]}</svg>`).join(''));

// What doesn't fit fades out at the edge, and only at the side where there is more of it.
// The styles get the distance that is left there, up to 64 pixels: --above and --below
const fades = (el, scroller = el) => {
  const update = () => {
    const above = scroller.scrollTop, below = scroller.scrollHeight - scroller.clientHeight - above;
    el.style.setProperty('--above', Math.max(0, Math.min(64, Math.round(above))));
    el.style.setProperty('--below', Math.max(0, Math.min(64, Math.round(below))));
  };
  (scroller === document.scrollingElement ? window : scroller).addEventListener('scroll', update, { passive: true });
  const size = new ResizeObserver(update);
  [scroller, ...el.children, ...el.querySelectorAll('.collapsible-wrapper')].forEach(part => size.observe(part)); // a year opens and closes
  update();
};
document.querySelectorAll('.menu-scroll, .site-sheet .menu-inside, .chapters, .project-wrapper').forEach(el => fades(el));
const homePage = document.querySelector('.content-wrapper');
if (homePage) fades(homePage, document.scrollingElement);

// Every visit gets a random shape in the browser tab; the black icon from the page stays if this fails.
// Left, top and size of the picture, then the turn. The blue line with a square is left out, it is too thin for a tab
const tabIcons = [
  [-28, -28, 56, 0, shapes[0]],
  [-27, -27, 54, 34, shapes[1]],
  [-31, -31, 62, -45, shapes[2]],
  [-18, -18, 36, 15, shapes[3]],
];
const [iconX, iconY, iconSize, iconTurn, iconShape] = tabIcons[Math.floor(Math.random() * tabIcons.length)];
const tabIcon = document.querySelector('link[rel="icon"]');
if (tabIcon) tabIcon.type = 'image/svg+xml';
if (tabIcon) tabIcon.href = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${iconX} ${iconY} ${iconSize} ${iconSize}">
  <style>:root { --ink: #38332d } @media (prefers-color-scheme: dark) { :root { --ink: #d2cdc4 } }</style>
  <g transform="rotate(${iconTurn})">${iconShape}</g></svg>`);

// Position, turn and delay of the entrance; then how far, how much and how slowly the shape drifts
const shape = (i, x, y, r, delay, dx, dy, turn, time) => `
  <g class="play" data-shape="${i}">
    <g class="shape" style="--x: ${x}px; --y: ${y}px; --r: ${r}deg; --delay: ${delay}s">
      <g class="drift" style="--dx: ${dx}px; --dy: ${dy}px; --turn: ${turn}deg; --time: ${time}s">
        <g class="touch"><circle r="${i === 3 ? 22 : 30}" fill="transparent"/><g class="body">${shapes[i]}</g></g>
      </g>
    </g>
  </g>`;

document.querySelector('.avatar')?.insertAdjacentHTML('afterbegin', `
  <svg viewBox="-100 -100 200 200" aria-hidden="true">
    ${shape(0, 64, -72, 0, 0, 5, 4, 0, 4.5)}
    ${shape(1, 72, 58, 34, 0.06, 0, 0, 24, 5.5)}
    ${shape(2, -66, 72, 128, 0.14, -4, 0, 16, 5)}
    ${shape(3, 92, -8, 15, 0.22, 0, 0, 180, 9)}
    ${shape(4, -72, -89, -42, 0.28, 0, -3, -16, 6)}
  </svg>`);

// A case ends with its neighbors in time: the older one on the left, the newer one on the right.
// The menu goes from new to old, and the first and the last case have only one neighbor
const cases = years.flatMap(year => projects[year]).filter(([, url]) => !url.startsWith('http'));
const spot = cases.findIndex(isCurrent);
const neighbor = (item, side, label, arrow) => item ? `
    <a class="${side}" href="${item[1]}">
      <span>${label}</span> ${item[0]}
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="${arrow}"/></svg>
    </a>` : '';
document.querySelector('.project-wrapper')?.insertAdjacentHTML('beforeend', `
  <div class="end-mark" aria-hidden="true">
    <svg viewBox="-34 -34 68 68">${shape(Math.max(spot, 0) % shapes.length, 0, 0, -20, 0, 0, -5, 40, 5)}</svg>
  </div>
  <nav class="case-nav" aria-label="Other cases">
    ${spot < 0 ? '' : neighbor(cases[spot + 1], 'older', 'Previous', 'M7 3 2 8l5 5M2 8h12') + neighbor(cases[spot - 1], 'newer', 'Next', 'M9 3l5 5-5 5M14 8H2')}
  </nav>`);

// The rights line closes every page
document.querySelector('.project-wrapper, .content-wrapper')?.insertAdjacentHTML('beforeend',
  '<footer class="copyright">© 2026 Denis Zakharov. A personal website. World of Tanks and its images belong to Wargaming, other names and videos to their owners.</footer>');

// The end mark springs out when the reader gets to it
const endMark = document.querySelector('.end-mark');
if (endMark) new IntersectionObserver(([entry], observer) => {
  if (!entry.isIntersecting) return;
  endMark.classList.add('open');
  observer.disconnect();
}, { threshold: 1 }).observe(endMark);

// Shapes are toys: drag one and it springs back, click it and it does its own trick
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const spring = 'linear(0, 0.45 8%, 0.85 17%, 1.05 26%, 1.08 34%, 1.06 43%, 0.99 60%, 0.985 68%, 1)';

  function addTo(parent, markup) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.innerHTML = markup;
    parent.append(g);
    return g;
  }

  // Pieces fly out in a circle and vanish
  function burst(touch, piece, count, distance) {
    return Promise.all(Array.from({ length: count }, (_, i) => {
      const g = addTo(touch, piece);
      const angle = i / count * 360;
      return g.animate([
        { transform: `rotate(${angle}deg) translate(8px, 0) scale(1)` },
        { transform: `rotate(${angle + 40}deg) translate(${distance}px, 0) scale(0)` },
      ], { duration: 700, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)', fill: 'forwards' }).finished.then(() => g.remove());
    }));
  }

  const tricks = [
    // The circle pops and grows back
    (body, touch) => Promise.all([
      burst(touch, '<circle r="6" fill="#f0493d"/>', 9, 62),
      body.animate([
        { transform: 'scale(1)' },
        { transform: 'scale(1.2)', offset: 0.1 },
        { transform: 'scale(0)', offset: 0.18 },
        { transform: 'scale(0)', offset: 0.45, easing: spring },
        { transform: 'scale(1)' },
      ], 1300).finished,
    ]),
    // The half opens into a full circle, like a fan, and closes
    body => {
      const half = addTo(body, shapes[1]);
      const turn = degrees => ({ transform: `translate(-12px, 0) rotate(${degrees}deg) translate(12px, 0)` });
      return half.animate([
        { ...turn(0), easing: spring },
        { ...turn(180), offset: 0.45 },
        { ...turn(180), offset: 0.65, easing: 'ease-in-out' },
        turn(360),
      ], 1700).finished.then(() => half.remove());
    },
    // The pill turns out to be alive: peeks out, looks around, blinks and hides
    body => {
      const eyes = addTo(body, [-4.5, 4.5].map(y => `<g transform="translate(18 ${y})"><g class="eye"><circle r="4.2" fill="#fff"/><circle class="pupil" r="2.1" fill="#161412"/></g></g>`).join(''));
      const all = (selector, frames, options) => eyes.querySelectorAll(selector).forEach(el => el.animate(frames, options));
      all('.eye', [
        { transform: 'scale(0)' },
        { transform: 'scale(0)', offset: 0.1 },
        { transform: 'scale(1.25)', offset: 0.16 },
        { transform: 'scale(1)', offset: 0.62 },
        { transform: 'scale(0.1, 1)', offset: 0.65 },
        { transform: 'scale(1)', offset: 0.68 },
        { transform: 'scale(0.1, 1)', offset: 0.71 },
        { transform: 'scale(1.3)', offset: 0.75 },
        { transform: 'scale(1.3)', offset: 0.86 },
        { transform: 'scale(0)', offset: 0.94 },
        { transform: 'scale(0)' },
      ], 2400);
      all('.pupil', [
        { transform: 'translate(0, 0)' },
        { transform: 'translate(0, 0)', offset: 0.2 },
        { transform: 'translate(0.6px, -1.8px)', offset: 0.26 },
        { transform: 'translate(0.6px, -1.8px)', offset: 0.4 },
        { transform: 'translate(0.6px, 1.8px)', offset: 0.46 },
        { transform: 'translate(0.6px, 1.8px)', offset: 0.6 },
        { transform: 'translate(0, 0)', offset: 0.66 },
        { transform: 'translate(0, 0)' },
      ], 2400);
      return body.animate([
        { transform: 'translate(0, 0) rotate(0)', easing: spring },
        { transform: 'translate(16px, 0) rotate(0)', offset: 0.2 },
        { transform: 'translate(16px, 0) rotate(-14deg)', offset: 0.28 },
        { transform: 'translate(16px, 0) rotate(-14deg)', offset: 0.4 },
        { transform: 'translate(16px, 0) rotate(14deg)', offset: 0.48 },
        { transform: 'translate(16px, 0) rotate(14deg)', offset: 0.6 },
        { transform: 'translate(16px, 0) rotate(0)', offset: 0.66 },
        { transform: 'translate(20px, 0) rotate(0)', offset: 0.75 },
        { transform: 'translate(20px, 0) rotate(0)', offset: 0.86, easing: 'cubic-bezier(0.5, 0, 0.9, 0.4)' },
        { transform: 'translate(-6px, 0) rotate(0)', offset: 0.93 },
        { transform: 'translate(0, 0) rotate(0)' },
      ], 2400).finished.then(() => eyes.remove());
    },
    // The asterisk spins up and throws off small ones
    (body, touch) => Promise.all([
      burst(touch, `<g transform="scale(0.5)">${shapes[3]}</g>`, 7, 58),
      body.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(720deg)' }], { duration: 1200, easing: 'cubic-bezier(0.1, 0.7, 0.2, 1)' }).finished,
    ]),
    // The Bezier handle is plucked like a string
    body => new Promise(done => {
      const line = body.querySelector('path');
      const straight = line.getAttribute('d');
      const start = performance.now();
      requestAnimationFrame(function wave(now) {
        const t = Math.max(0, now - start) / 1000;
        if (t > 1.6) {
          line.setAttribute('d', straight);
          return done();
        }
        const bend = 60 * Math.sin(t * 22) * Math.exp(-t * 3);
        line.setAttribute('d', `M-26 0C-10 ${bend} 10 ${-bend} 26 0`);
        requestAnimationFrame(wave);
      });
    }),
  ];

  // Follows the hand and springs back. scale: how many pixels of the screen are in one unit of its place
  function toy({ touch, held, scale, place, click }) {
    let x = 0, y = 0, vx = 0, vy = 0, last = 0, frame = 0, grab = null;

    function settle(now) {
      const dt = Math.min((now - last) / 1000, 0.03);
      last = now;
      vx += (-190 * x - 11 * vx) * dt;
      vy += (-190 * y - 11 * vy) * dt;
      x += vx * dt;
      y += vy * dt;
      if (Math.hypot(x, y) < 0.1 && Math.hypot(vx, vy) < 1) x = y = vx = vy = frame = 0;
      else frame = requestAnimationFrame(settle);
      place(x, y);
    }

    touch.addEventListener('pointerdown', e => {
      if (e.button || grab) return;
      e.preventDefault();
      cancelAnimationFrame(frame);
      touch.setPointerCapture(e.pointerId);
      grab = { x: e.clientX, y: e.clientY, fromX: x, fromY: y, moved: false };
      held.classList.add('held');
    });
    touch.addEventListener('pointermove', e => {
      if (!grab) return;
      const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
      if (!grab.moved && Math.hypot(dx, dy) < 5) return;
      grab.moved = true;
      // It stretches less the further it goes, so it never leaves its place for good
      const zoom = scale();
      const far = Math.hypot(dx, dy) / zoom;
      const reach = 130 * (1 - Math.exp(-far / 130)) / far / zoom;
      x = grab.fromX + dx * reach;
      y = grab.fromY + dy * reach;
      place(x, y);
    });
    const release = e => {
      if (!grab) return;
      const clicked = !grab.moved && e.type === 'pointerup';
      grab = null;
      held.classList.remove('held');
      if (calm.matches) {
        x = y = 0;
        place(x, y);
        return;
      }
      last = performance.now();
      vx = vy = 0;
      frame = requestAnimationFrame(settle);
      if (clicked) click();
    };
    touch.addEventListener('pointerup', release);
    touch.addEventListener('pointercancel', release);
  }

  const perform = [...document.querySelectorAll('.play')].map(play => {
    const svg = play.ownerSVGElement;
    const touch = play.querySelector('.touch');
    const body = play.querySelector('.body');
    let busy = false;
    const click = async () => {
      if (busy) return;
      busy = true;
      await tricks[+play.dataset.shape](body, touch);
      busy = false;
    };
    toy({ touch, held: play, scale: () => svg.getScreenCTM().a, place: (x, y) => play.setAttribute('transform', `translate(${x} ${y})`), click });
    return click;
  });

  // The photo is a toy too, and a click on it sets off all the shapes one after another
  const photo = document.querySelector('.avatar img');
  if (photo) toy({
    touch: photo,
    held: photo,
    scale: () => 1,
    place: (x, y) => { photo.style.translate = `${x}px ${y}px`; },
    click() {
      photo.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.9)', offset: 0.2, easing: spring }, { transform: 'scale(1)' }], 900);
      perform.forEach((trick, i) => setTimeout(trick, 80 * i));
    },
  });
})();
