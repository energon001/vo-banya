// Страница «Полезное о бане»: высота шапки для якорей, полоса прогресса,
// подсветка текущей статьи в содержании, пауза видео при reduced motion.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const heroVideo = document.querySelector('.page-hero video');
  const nav = document.querySelector('.nav-wrap');

  const setNavH = () => {
    if (nav) document.documentElement.style.setProperty('--nav-h', `${Math.round(nav.getBoundingClientRect().height)}px`);
  };
  setNavH();
  addEventListener('resize', setNavH);

  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      const settle = () => {
        setNavH();
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      };
      if (document.fonts?.ready) document.fonts.ready.then(settle);
      else setTimeout(settle, 300);
      addEventListener('load', settle, { once: true });
    }
  }

  if (heroVideo) {
    if (reduce.matches) heroVideo.pause();
    reduce.addEventListener?.('change', () => {
      if (reduce.matches) heroVideo.pause();
      else heroVideo.play().catch(() => {});
    });
  }

  const fill = document.getElementById('meterFill');
  let ticking = false;
  const onScroll = () => {
    if (fill) {
      const d = document.documentElement;
      const max = d.scrollHeight - innerHeight;
      fill.style.width = `${max > 0 ? Math.min(100, (scrollY / max) * 100) : 0}%`;
    }
    ticking = false;
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  const posts = [...document.querySelectorAll('.post')];
  const revealItems = posts.flatMap((p) => [...p.children]);
  if (revealItems.length && 'IntersectionObserver' in window && !reduce.matches) {
    revealItems.forEach((el) => el.classList.add('reveal'));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    revealItems.forEach((el) => io.observe(el));
  }

  const links = new Map([...document.querySelectorAll('.guide__toc a')].map((a) => [a.getAttribute('href').slice(1), a]));
  if (posts.length && links.size && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.remove('is-active'));
        links.get(e.target.id)?.classList.add('is-active');
      });
    }, { rootMargin: '-35% 0px -60% 0px', threshold: 0 });
    posts.forEach((p) => spy.observe(p));
  }
})();
