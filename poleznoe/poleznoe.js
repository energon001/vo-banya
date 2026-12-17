// Появление статей при прокрутке; без JS и при reduced motion текст виден сразу.
(() => {
  const posts = [...document.querySelectorAll('.post')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const heroVideo = document.querySelector('.page-hero video');
  if (heroVideo && reduce.matches) heroVideo.pause();
  if (!posts.length || !('IntersectionObserver' in window) || reduce.matches) return;
  posts.forEach((p) => p.classList.add('reveal'));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
  posts.forEach((p) => io.observe(p));
})();
