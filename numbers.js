// The first big numbers of a page roll into place once, all together, when they appear on the screen. The rest just stand there
function rollNumbers() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const row = document.querySelector('.numbers-row');
  if (!row || row.querySelector('dd.secret, .reel')) return; // still hidden, or has rolled already

  [...row.children].forEach((div, i) => {
    const dd = div.querySelector('dd');
    div.style.setProperty('--column', i);
    dd.innerHTML = [...dd.textContent].map(c => {
      if (!/\d/.test(c)) return c === '<' ? '&lt;' : c;
      const reel = [...'0123456789'.repeat(2)].slice(0, 11 + +c).map(n => `<span>${n}</span>`).join('');
      return `<span class="digit">${c}<span class="reel" aria-hidden="true" style="--steps: ${10 + +c}">${reel}</span></span>`;
    }).join('');
    dd.querySelectorAll('.reel').forEach((reel, n) => reel.style.setProperty('--order', n));
  });

  // On a phone they stand one under another, and the first one starts them all
  new IntersectionObserver(([{ isIntersecting }], seen) => {
    if (!isIntersecting) return;
    seen.disconnect();
    [...row.children].forEach(div => div.classList.add('rolled'));
  }, { threshold: 0.4 }).observe(row.firstElementChild);
}
rollNumbers();
