const projects = {
  2025: [['WoT Rich Articles', 'wg-wysiwyg.html']],
  2024: [
    ['WoT Homepage Redesign', 'wg-home-page_redesign.html'],
    ['WoT Registration Flow', 'wg-multistep-regform.html'],
    ['WoT Cookie Banner', 'wg-cookie-banner.html'],
  ],
  2023: [['Wrike Blog', 'wrike-blog.html']],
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

const section = year => `
  <li class="collapsible-wrapper">
    <button class="collapsible" aria-expanded="${projects[year].some(isCurrent)}">
      ${year}
      <img class="arrow icon" src="https://ucarecdn.com/c864670c-4d8c-4055-9b34-3d88cf93d8b9/" alt="">
    </button>
    <div class="drop"><ul class="nested">${projects[year].map(link).join('')}</ul></div>
  </li>`;

// The same list in the side menu and in the menu on small screens
const siteList = `
  <ul class="menu-inside">
    <li><a href="index.html" class="home-button">Home</a></li>
    ${['2025', '2024', '2023', 'Earlier'].map(section).join('')}
  </ul>`;

const themeToggle = '<button class="theme-toggle" role="switch" aria-label="Dark theme"><span class="knob"></span></button>';

document.getElementById('menu-placeholder').innerHTML = `
  <div class="menu">
    <div class="menu-scroll">
    ${siteList}
    <nav class="chapters" aria-label="On this page" hidden></nav>
    </div>
    ${themeToggle}
  </div>`;

// Small screens: the site menu and the chapters open separately, both from the bottom of the screen
const closeButton = `
  <button class="sheet-close" aria-label="Close">
    <img class="icon" src="https://ucarecdn.com/457e79ce-da48-4fce-a7f4-8d8b876af0a2/" alt="">
  </button>`;

document.body.insertAdjacentHTML('beforeend', `
  <dialog class="sheet site-sheet" aria-label="Menu">
    ${siteList}
    <div class="sheet-bar">${themeToggle}${closeButton}</div>
  </dialog>
  <dialog class="sheet chapter-sheet" aria-label="On this page">
    <div class="sheet-bar"><span>On this page</span>${closeButton}</div>
  </dialog>`);

const menuButton = document.querySelector('.menu-tab-button');
const siteSheet = document.querySelector('.site-sheet');
const chapterSheet = document.querySelector('.chapter-sheet');
menuButton.setAttribute('aria-label', 'Menu');
menuButton.setAttribute('aria-haspopup', 'dialog');
menuButton.addEventListener('click', () => siteSheet.showModal());
document.querySelectorAll('.sheet').forEach(sheet => sheet.addEventListener('click', e => {
  if (e.target === sheet || e.target.closest('.sheet-close, .chapters a')) sheet.close();
}));

const small = matchMedia('(max-width: 1100px)');
small.addEventListener('change', () => document.querySelectorAll('.sheet[open]').forEach(sheet => sheet.close()));

const root = document.documentElement;
const toggles = document.querySelectorAll('.theme-toggle');
const setTheme = theme => {
  root.dataset.theme = theme;
  toggles.forEach(toggle => toggle.setAttribute('aria-checked', theme === 'dark'));
};
setTheme(root.dataset.theme);
toggles.forEach(toggle => toggle.addEventListener('click', () => {
  root.classList.add('theme-fade');
  setTheme(localStorage.theme = root.dataset.theme === 'dark' ? 'light' : 'dark');
  setTimeout(() => root.classList.remove('theme-fade'), 400);
}));

document.addEventListener('click', e => {
  const button = e.target.closest('.collapsible');
  if (button) button.setAttribute('aria-expanded', button.getAttribute('aria-expanded') !== 'true');
});

// Chapters of the open page: the intro and every h2
const headings = [...document.querySelectorAll('.case-head, .project-wrapper h2')];
if (headings.length > 1) {
  headings[0].id = 'intro';
  const nav = document.querySelector('.chapters');
  const links = headings.map(h => {
    h.id ||= h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const a = document.createElement('a');
    a.href = '#' + h.id;
    a.textContent = h.id === 'intro' ? 'Intro' : h.textContent;
    return a;
  });
  nav.append(...links);
  nav.hidden = false;

  menuButton.insertAdjacentHTML('afterend', `
    <button class="chapter-button" aria-haspopup="dialog">
      <span class="visually-hidden">On this page:</span>
      <span class="chapter-name"></span>
    </button>`);
  const chapterButton = document.querySelector('.chapter-button');
  chapterButton.addEventListener('click', () => {
    chapterSheet.showModal();
    nav.querySelector('[aria-current]')?.focus();
  });

  // One list of chapters: in the side menu on a wide screen, in its own sheet on a small one
  const side = nav.parentElement;
  const place = () => (small.matches ? chapterSheet : side)[small.matches ? 'prepend' : 'append'](nav);
  small.addEventListener('change', place);
  place();

  const mark = () => {
    // A short last chapter never reaches the top, so the end of the page counts as it
    const atEnd = [document.querySelector('.project-wrapper'), document.scrollingElement]
      .some(e => e.scrollTop > 0 && e.scrollTop + e.clientHeight >= e.scrollHeight - 2);
    const current = atEnd ? headings.length - 1 : headings.findLastIndex(h => h.getBoundingClientRect().top < innerHeight / 3);
    links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    chapterButton.querySelector('.chapter-name').textContent = links[current]?.textContent ?? 'Intro';
  };
  addEventListener('scroll', mark, { passive: true, capture: true });
  addEventListener('resize', mark);
  mark();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

document.querySelectorAll('.content-wrapper > *, .project-wrapper > *').forEach((el, i) => {
  el.classList.add('fade-in', `fade-in-delay-${i}`);
});
