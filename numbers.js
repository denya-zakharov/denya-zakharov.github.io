// Big numbers roll into place when they appear on the screen
function rollNumbers() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const numbers = document.querySelectorAll('.numbers dd:not(.secret)');

  numbers.forEach(dd => {
    dd.innerHTML = [...dd.textContent].map(c => {
      if (!/\d/.test(c)) return c === '<' ? '&lt;' : c;
      const reel = [...'0123456789'.repeat(2)].slice(0, 11 + +c).map(n => `<span>${n}</span>`).join('');
      return `<span class="digit">${c}<span class="reel" aria-hidden="true" style="--steps: ${10 + +c}">${reel}</span></span>`;
    }).join('');
    dd.querySelectorAll('.reel').forEach((reel, i) => reel.style.setProperty('--order', i));
  });

  const seen = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    seen.unobserve(target);
    target.classList.add('rolled');
  }), { threshold: 0.4 });
  document.querySelectorAll('.numbers-row > div').forEach((div, i) => {
    div.style.setProperty('--column', i % 3);
    seen.observe(div);
  });
}
rollNumbers();
