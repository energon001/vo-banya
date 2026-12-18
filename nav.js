// Мобильное меню: лого раскрывает навигацию, повторный тап или выбор пункта закрывает.
(() => {
  document.documentElement.classList.add('js');
  const wrap = document.querySelector('.nav-wrap');
  const brand = wrap?.querySelector('.brand');
  const links = document.getElementById('siteNav');
  if (!wrap || !brand || !links) return;
  const mobile = matchMedia('(max-width: 720px)');
  const setOpen = (open) => {
    wrap.classList.toggle('is-open', open);
    brand.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  brand.addEventListener('click', (e) => {
    if (!mobile.matches) return;
    e.preventDefault();
    setOpen(!wrap.classList.contains('is-open'));
  });
  links.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('click', (e) => {
    if (wrap.classList.contains('is-open') && !wrap.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
  mobile.addEventListener?.('change', () => setOpen(false));
})();
