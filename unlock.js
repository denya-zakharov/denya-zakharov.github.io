// Numbers are encrypted in locked.js. The password comes from the form, from a link (page.html#key=...) or from the last visit
const page = locked.pages[location.pathname.split('/').pop().replace('.html', '')];
const form = document.querySelector('.unlock');
const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

const unlock = async password => {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(locked.salt), iterations: locked.iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(page.iv) }, key, bytes(page.data));
  const blocks = JSON.parse(new TextDecoder().decode(data));
  document.querySelectorAll('[data-lock]').forEach(el => { el.outerHTML = blocks[el.dataset.lock]; });
  localStorage.password = password;
  rollNumbers();
};

form.addEventListener('submit', async e => {
  e.preventDefault();
  const status = form.querySelector('.unlock-status');
  status.textContent = 'Checking…';
  try {
    await unlock(form.querySelector('input').value.trim());
  } catch {
    status.textContent = 'This password doesn’t fit.';
  }
});

const fromLink = location.hash.match(/^#key=(.+)/)?.[1];
if (fromLink) history.replaceState(null, '', location.pathname + location.search);
const saved = fromLink ? decodeURIComponent(fromLink) : localStorage.password;
if (saved) unlock(saved).catch(() => { if (!fromLink) delete localStorage.password; });
