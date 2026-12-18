// ВО: температурная шкала (скролл меняет формат), фильтр и горизонтальная лента работ,
// калькулятор стартовой сметы, счётчики, полоса прогресса, параллакс hero.

(() => {
  document.documentElement.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- форматы: пин-скролл по одному формату + температурная шкала ---------- */
  const items = [...document.querySelectorAll('.line__item')];
  const pics = [...document.querySelectorAll('.line__pic')];
  const details = [...document.querySelectorAll('.line__detail')];
  const lineDeg = document.getElementById('lineDeg');
  const lineNote = document.getElementById('lineNote');
  const lineSection = document.getElementById('line');
  const linePin = document.getElementById('linePin');
  const navWrap = document.querySelector('.nav-wrap');
  const thermo = document.getElementById('thermo');
  const thermoRange = document.getElementById('thermoRange');
  const thermoGlow = document.getElementById('thermoGlow');
  const thermoMarks = [...document.querySelectorAll('.thermo__marks button')];
  const pinQuery = matchMedia('(min-width: 981px) and (prefers-reduced-motion: no-preference)');
  const linePinQuery = matchMedia('(prefers-reduced-motion: no-preference)');
  const N = items.length;
  let curIdx = 0;

  function lineGeometry() {
    const navH = navWrap ? navWrap.getBoundingClientRect().height : 0;
    lineSection.style.setProperty('--nav-h', `${Math.round(navH)}px`);
    const r = lineSection.getBoundingClientRect();
    const pinH = linePin ? linePin.getBoundingClientRect().height : innerHeight;
    return { top: r.top, travel: Math.max(1, r.height - pinH), pinH };
  }

  /* последний формат наступает до конца пина, чтобы пин не отпускал прямо в момент клика */
  const LINE_SPAN = 0.82;

  function stateY(i) {
    const g = lineGeometry();
    return g.top + scrollY + g.travel * LINE_SPAN * Math.min(N - 1, Math.max(0, i)) / (N - 1);
  }

  let prevPic = pics.findIndex((p) => p.classList.contains('is-visible'));
  let prevTimer = 0;
  function activate(idx) {
    idx = Math.min(N - 1, Math.max(0, idx));
    curIdx = idx;
    items.forEach((it, i) => it.classList.toggle('is-on', i === idx));
    details.forEach((d, i) => d.classList.toggle('is-on', i === idx));
    // старый кадр остаётся непрозрачным под новым, пока новый проявляется — без мигания
    if (prevPic !== -1 && prevPic !== idx) {
      const old = pics[prevPic];
      old.classList.remove('is-visible');
      old.classList.add('is-prev');
      clearTimeout(prevTimer);
      prevTimer = setTimeout(() => old.classList.remove('is-prev'), 600);
    }
    pics.forEach((p, i) => {
      if (i === idx) {
        p.classList.remove('is-prev');
        p.classList.add('is-visible');
      } else {
        p.classList.remove('is-visible');
        if (i !== prevPic) p.classList.remove('is-prev');
      }
    });
    prevPic = idx;
    const el = items[idx];
    if (lineDeg) lineDeg.textContent = el.dataset.temp || '';
    if (lineNote) lineNote.textContent = el.dataset.note || '';
    if (thermo) {
      thermo.style.setProperty('--thermo-p', `${(idx / (N - 1)) * 100}%`);
      thermo.dataset.zone = idx === 0 ? 'snow' : idx === 1 ? 'ice' : 'fire';
    }
    if (thermoGlow) thermoGlow.style.left = `${(idx / (N - 1)) * 100}%`;
    if (thermoRange) thermoRange.value = String(idx);
    thermoMarks.forEach((b, i) => b.setAttribute('aria-selected', i === idx ? 'true' : 'false'));
  }

  /* при программном скролле (колесо, метки, range) не даём промежуточным кадрам откатывать формат назад:
     html { scroll-behavior: smooth } делает даже behavior:'auto' плавным, и onLineScroll на полпути
     успевает активировать соседний формат — отсюда моргание картинки и текста. */
  let scrollTarget = null;
  let scrollTargetTimer = 0;
  function endProgrammaticScroll() {
    scrollTarget = null;
    clearTimeout(scrollTargetTimer);
  }
  addEventListener('scrollend', endProgrammaticScroll);

  function goTo(idx, instant) {
    idx = Math.min(N - 1, Math.max(0, idx));
    if (linePinQuery.matches) {
      const useInstant = Boolean(instant) || reduce.matches;
      scrollTarget = idx;
      clearTimeout(scrollTargetTimer);
      window.scrollTo({ top: stateY(idx), behavior: useInstant ? 'instant' : 'smooth' });
      scrollTargetTimer = setTimeout(endProgrammaticScroll, useInstant ? 80 : 1100);
    }
    activate(idx);
  }

  /* авто-доскролл к блоку, как только он появляется в экране — один раз за загрузку */
  let autoLineDone = false;
  // явный клик по якорю (меню, кнопка «Собрать смету») — не перехватываем переход авто-доскроллом
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('a[href^="#"]')) autoLineDone = true;
  });
  function maybeAutoLine() {
    if (autoLineDone || !pinQuery.matches || !lineSection) return;
    const g = lineGeometry();
    if (g.top < 0) { autoLineDone = true; return; }
    if (g.top > innerHeight * 0.82) return;
    autoLineDone = true;
    goTo(0);
  }

  function onLineScroll() {
    if (!linePinQuery.matches || scrollTarget !== null) return;
    const g = lineGeometry();
    const p = Math.min(1, Math.max(0, (-g.top) / (g.travel * LINE_SPAN)));
    const idx = Math.round(p * (N - 1));
    if (idx !== curIdx) activate(idx);
  }

  /* один оборот колеса = один формат, пока блок прилип; на последнем отпускает */
  let wheelAcc = 0;
  let wheelLock = 0;
  if (lineSection) {
    lineSection.addEventListener('wheel', (e) => {
      if (!linePinQuery.matches) return;
      const g = lineGeometry();
      if (-g.top < -1 || -g.top > g.travel + 1) return;
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      if ((dir > 0 && curIdx === N - 1) || (dir < 0 && curIdx === 0)) return;
      e.preventDefault();
      const now = performance.now();
      if (now < wheelLock) return;
      if (Math.sign(wheelAcc) !== dir) wheelAcc = 0;
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) < 20) return;
      wheelLock = now + 420;
      wheelAcc = 0;
      goTo(curIdx + dir, true);
    }, { passive: false });
  }

  if (thermoRange) {
    thermoRange.addEventListener('input', () => goTo(Number(thermoRange.value)));
    thermoRange.addEventListener('change', () => goTo(Number(thermoRange.value)));
  }
  thermoMarks.forEach((b) => b.addEventListener('click', () => goTo(Number(b.dataset.idx))));

  /* запасной режим без пин-скролла (например, prefers-reduced-motion: reduce):
     активный формат: первый пункт, который ещё ниже блока с картинкой */
  function onLineScrollMobile() {
    if (linePinQuery.matches || !lineSection) return;
    const stage = lineSection.querySelector('.line__stage');
    const stageBottom = stage ? stage.getBoundingClientRect().bottom : (navWrap ? navWrap.getBoundingClientRect().bottom : 0);
    const ref = Math.min(innerHeight - 1, Math.max(0, stageBottom) + 40);
    let idx = N - 1;
    for (let i = 0; i < N; i++) {
      if (items[i].getBoundingClientRect().bottom > ref) { idx = i; break; }
    }
    if (idx !== curIdx) activate(idx);
  }
  function startLine() {
    if (!lineSection) return;
    if (linePinQuery.matches) onLineScroll();
    else onLineScrollMobile();
  }

  activate(0);
  startLine();
  linePinQuery.addEventListener('change', startLine);

  /* ---------- этапы: пин-скролл по одному этапу (модель «Пяти форматов») ---------- */
  const steps = [...document.querySelectorAll('.step')];
  const stepsNow = document.getElementById('stepsNow');
  const stepsBar = document.getElementById('stepsBar');
  const stepsSection = document.getElementById('steps');
  const stepsPin = document.getElementById('stepsPin');
  const S = steps.length;
  let curStep = 0;
  let stepUnit = 0;
  const STEPS_SPAN = 0.8;
  /* «Замер» держим 5 прокруток колеса до перехода к «Проекту», остальные переходы — по одной */
  const STEP0_SCROLLS = 3;
  const STEP_UNITS = [0];
  for (let i = 1; i < S; i++) {
    STEP_UNITS.push(STEP_UNITS[i - 1] + (i === 1 ? STEP0_SCROLLS : 1));
  }
  const STEP_UNITS_TOTAL = Math.max(1, STEP_UNITS[S - 1] || 0);

  function stepsGeometry() {
    const navH = navWrap ? navWrap.getBoundingClientRect().height : 0;
    if (stepsSection) stepsSection.style.setProperty('--nav-h', `${Math.round(navH)}px`);
    const r = stepsSection.getBoundingClientRect();
    const pinH = stepsPin ? stepsPin.getBoundingClientRect().height : innerHeight;
    return { top: r.top, travel: Math.max(1, r.height - pinH), pinH };
  }

  function stepsUnitY(u) {
    const g = stepsGeometry();
    return g.top + scrollY + g.travel * STEPS_SPAN * Math.min(STEP_UNITS_TOTAL, Math.max(0, u)) / STEP_UNITS_TOTAL;
  }

  function setStepUnit(u) {
    u = Math.min(STEP_UNITS_TOTAL, Math.max(0, Math.round(u)));
    stepUnit = u;
    let i = 0;
    for (let k = 1; k < S; k++) if (u >= STEP_UNITS[k]) i = k;
    curStep = i;
    steps.forEach((el, k) => el.classList.toggle('is-on', k === i));
    if (stepsNow) stepsNow.textContent = steps[i].querySelector('h3').textContent;
    if (stepsBar) {
      const base = ((i + 1) / S) * 100;
      const next = (Math.min(S, i + 2) / S) * 100;
      const span = Math.max(1, (i < S - 1 ? STEP_UNITS[i + 1] : STEP_UNITS[i]) - STEP_UNITS[i]);
      const frac = i < S - 1 ? (u - STEP_UNITS[i]) / span : 0;
      stepsBar.style.width = `${base + (next - base) * frac}%`;
    }
  }

  function setStep(i) {
    i = Math.min(S - 1, Math.max(0, i));
    setStepUnit(STEP_UNITS[i] || 0);
  }

  let stepsScrollTarget = null;
  let stepsScrollTimer = 0;
  addEventListener('scrollend', () => {
    stepsScrollTarget = null;
    clearTimeout(stepsScrollTimer);
  });

  function goStepUnit(u, instant) {
    u = Math.min(STEP_UNITS_TOTAL, Math.max(0, Math.round(u)));
    if (pinQuery.matches) {
      const useInstant = Boolean(instant) || reduce.matches;
      stepsScrollTarget = u;
      clearTimeout(stepsScrollTimer);
      window.scrollTo({ top: stepsUnitY(u), behavior: useInstant ? 'instant' : 'smooth' });
      stepsScrollTimer = setTimeout(() => { stepsScrollTarget = null; }, useInstant ? 80 : 1100);
    }
    setStepUnit(u);
  }

  function onStepsScroll() {
    if (!pinQuery.matches || stepsScrollTarget !== null || !S) return;
    const g = stepsGeometry();
    const p = Math.min(1, Math.max(0, (-g.top) / (g.travel * STEPS_SPAN)));
    const u = Math.round(p * STEP_UNITS_TOTAL);
    if (u !== stepUnit) setStepUnit(u);
  }

  /* один оборот колеса = один шаг прокрута, пока блок прилип; на краях отпускает */
  let stepsWheelAcc = 0;
  let stepsWheelLock = 0;
  if (stepsSection && S) {
    stepsSection.addEventListener('wheel', (e) => {
      if (!pinQuery.matches) return;
      const g = stepsGeometry();
      if (-g.top < -1 || -g.top > g.travel + 1) return;
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      if ((dir > 0 && curStep === S - 1 && stepUnit >= STEP_UNITS_TOTAL) || (dir < 0 && stepUnit === 0)) return;
      e.preventDefault();
      const now = performance.now();
      if (now < stepsWheelLock) return;
      if (Math.sign(stepsWheelAcc) !== dir) stepsWheelAcc = 0;
      stepsWheelAcc += e.deltaY;
      if (Math.abs(stepsWheelAcc) < 20) return;
      stepsWheelLock = now + 420;
      stepsWheelAcc = 0;
      goStepUnit(stepUnit + dir, true);
    }, { passive: false });
  }

  let stepsIO = null;
  function startSteps() {
    if (!stepsSection || !S) return;
    if (pinQuery.matches) {
      if (stepsIO) { stepsIO.disconnect(); stepsIO = null; }
      onStepsScroll();
    } else if ('IntersectionObserver' in window && !stepsIO) {
      stepsIO = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          setStep(steps.indexOf(e.target));
        });
      }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
      steps.forEach((el) => stepsIO.observe(el));
    }
  }
  pinQuery.addEventListener('change', startSteps);
  setStep(0);

  /* ---------- полоса прогресса + параллакс hero + лента работ ---------- */
  const fill = document.getElementById('meterFill');
  const heroImg = document.getElementById('heroImg');
  const heroVideo = document.getElementById('heroVideo');
  if (heroVideo) {
    if (reduce.matches) heroVideo.pause();
    reduce.addEventListener?.('change', () => {
      if (reduce.matches) heroVideo.pause();
      else heroVideo.play().catch(() => {});
    });
  }
  const fold = document.getElementById('fold');
  const syncNavH = () => {
    if (!navWrap) return;
    const h = `${Math.round(navWrap.getBoundingClientRect().height)}px`;
    document.documentElement.style.setProperty('--nav-h', h);
    if (fold) fold.style.setProperty('--nav-h', h);
  };
  syncNavH();
  let ticking = false;
  const updateWorks = () => {
    const pin = document.getElementById('worksPin');
    const track = document.getElementById('worksTrack');
    if (!pin || !track || innerWidth <= 980 || reduce.matches) return;
    const r = pin.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (-r.top + innerHeight * 0.2) / (r.height - innerHeight * 0.85)));
    const shift = Math.max(0, track.scrollWidth - innerWidth);
    track.style.transform = `translate3d(${-shift * progress}px, 0, 0)`;
  };
  const onScroll = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - innerHeight;
    const y = scrollY;
    if (fill) fill.style.width = `${max > 0 ? Math.min(100, (y / max) * 100) : 0}%`;
    if (!reduce.matches) {
      const py = Math.min(y, innerHeight);
      const heroT = `translate3d(0, ${py * 0.1}px, 0) scale(1.06)`;
      if (heroImg) heroImg.style.transform = heroT;
      if (heroVideo) heroVideo.style.transform = heroT;
    }
    updateWorks();
    startLine();
    maybeAutoLine();
    startSteps();
    ticking = false;
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  addEventListener('resize', () => { syncNavH(); requestAnimationFrame(() => { updateWorks(); startLine(); }); });
  onScroll();

  /* ---------- параллакс картинок в ленте работ (лёгкий наклон при прокрутке) ---------- */
  const workImgs = [...document.querySelectorAll('.work')];
  const onWorkMove = (e) => {
    const w = e.currentTarget;
    const r = w.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
    const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
    w.style.setProperty('--tiltX', `${(-dy * 2.2).toFixed(2)}deg`);
    w.style.setProperty('--tiltY', `${(dx * 2.2).toFixed(2)}deg`);
  };
  if (!reduce.matches) {
    workImgs.forEach((w) => {
      w.addEventListener('pointermove', onWorkMove);
      w.addEventListener('pointerleave', () => {
        w.style.setProperty('--tiltX', '0deg');
        w.style.setProperty('--tiltY', '0deg');
      });
    });
  }

  /* ---------- фильтр работ ---------- */
  const works = [...document.querySelectorAll('.work')];
  const tabs = [...document.querySelectorAll('.works__tab')];
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const filter = tab.dataset.filter;
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      works.forEach((w) => {
        w.hidden = !(filter === 'all' || w.dataset.cat === filter);
      });
      // лента пересчитывает ширину после скрытия элементов
      requestAnimationFrame(updateWorks);
    });
  });

  /* ---------- калькулятор стартовой сметы ---------- */
  const calcForm = document.getElementById('calcForm');
  if (calcForm) {
    const area = document.getElementById('calcArea');
    const areaOut = document.getElementById('calcAreaOut');
    const sum = document.getElementById('calcSum');
    const note = document.getElementById('calcNote');
    const wa = document.getElementById('calcWa');
    const selected = () => calcForm.querySelector('input[name="fmt"]:checked');
    const rub = (n) => n.toLocaleString('ru-RU') + '\u00a0₽';

    const update = () => {
      const input = selected();
      if (!input) return;
      const base = Number(input.dataset.base) || 0;
      const name = input.dataset.name || '';
      const a = Number(area.value);
      areaOut.textContent = `${a} м²`;
      const total = base;
      sum.textContent = `от ${rub(total)}`;
      note.textContent = `${name} · ${a} м². Стартовая цена. Точную смету составим после бесплатного замера и зафиксируем в договоре.`;
      if (wa) {
        const msg = `Здравствуйте! Интересует: ${name}, площадь ${a} м². Подскажите по смете и замеру.`;
        wa.href = `https://wa.me/79823657286?text=${encodeURIComponent(msg)}`;
      }
    };
    calcForm.addEventListener('input', update);
    update();
  }

  /* ---------- появление блоков ---------- */
  document.querySelectorAll('.price__row, .work, .steps__facts p, .contact__cols, .faq__item, .facts p, .about__principles div, .about__people div, .useful__item').forEach((el, i) => {
    el.classList.add('reveal');
    el.style.setProperty('--d', `${(i % 4) * 70}ms`);
  });
  const reveals = [...document.querySelectorAll('.reveal')];
  if (!('IntersectionObserver' in window) || reduce.matches) {
    reveals.forEach((el) => el.classList.add('is-in'));
  } else {
    const ro = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        ro.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    reveals.forEach((el) => ro.observe(el));
  }

  /* ---------- отзывы: стена-карусель; десктоп — 3 колонки по 2 отзыва, планшет — 2 по 3, телефон — 1 по 2 ---------- */
  const rvCarousel = document.getElementById('reviewsCarousel');
  const rvViewport = document.getElementById('reviewsViewport');
  const rvTrack = document.getElementById('reviewsTrack');
  const rvPrev = document.getElementById('reviewsPrev');
  const rvNext = document.getElementById('reviewsNext');
  const rvCount = document.getElementById('reviewsCount');
  if (rvCarousel && rvViewport && rvTrack) {
    // Исходная разбивка из разметки: 5 страниц по 6 отзывов, колонки уже подобраны по высоте текстов.
    // Храним по колонкам, чтобы при сборке сохранять авторскую раскладку.
    const rvCols = [...rvTrack.querySelectorAll('.reviews__slide')].map((sl) =>
      [...sl.querySelectorAll('.reviews__col')].map((col) => [...col.querySelectorAll('.review')])
    );
    const rvSource = rvCols.map((cols) => cols.flat());
    const rvFlat = rvSource.flat();
    const rvCfg = () => {
      const w = window.innerWidth;
      if (w <= 720) return { cols: 1 };
      if (w <= 1080) return { cols: 2 };
      return { cols: 3 };
    };
    let rvSlides = [];
    let rvIdx = 0;
    let rvTimer = 0;
    let rvPaused = false;

    const rvSetCount = () => {
      if (rvCount) rvCount.textContent = `${rvIdx + 1} / ${rvSlides.length}`;
    };
    const rvBuild = () => {
      const { cols } = rvCfg();
      const prev = rvSlides.length ? rvIdx : 0;
      const slides = [];
      if (cols === 1) {
        // телефон: по 2 отзыва на страницу, одна колонка
        for (let i = 0; i < rvFlat.length; i += 2) {
          const slide = document.createElement('div');
          slide.className = 'reviews__slide';
          slide.setAttribute('role', 'group');
          const col = document.createElement('div');
          col.className = 'reviews__col';
          rvFlat.slice(i, i + 2).forEach((el) => col.appendChild(el.cloneNode(true)));
          slide.appendChild(col);
          slides.push(slide);
        }
      } else if (cols === 3) {
        // десктоп: 3 колонки, сохраняем авторскую раскладку колонок из разметки
        rvCols.forEach((colGroups) => {
          const slide = document.createElement('div');
          slide.className = 'reviews__slide';
          slide.setAttribute('role', 'group');
          colGroups.forEach((list) => {
            const col = document.createElement('div');
            col.className = 'reviews__col';
            list.forEach((el) => col.appendChild(el.cloneNode(true)));
            slide.appendChild(col);
          });
          slides.push(slide);
        });
      } else {
        // планшет: 2 колонки по 3; высокие карточки - в разные колонки, чтобы низ был ровный
        for (let i = 0; i < rvFlat.length; i += 6) {
          const chunk = rvFlat.slice(i, i + 6);
          const slide = document.createElement('div');
          slide.className = 'reviews__slide';
          slide.setAttribute('role', 'group');
          const colsEl = [document.createElement('div'), document.createElement('div')];
          colsEl.forEach((c) => { c.className = 'reviews__col'; slide.appendChild(c); });
          const items = chunk.map((el, k) => ({ el: el.cloneNode(true), k, len: el.textContent.length }));
          // сортируем по длине текста и раскладываем в менее заполненную колонку
          items.sort((a, b) => b.len - a.len).forEach((it) => {
            const c = colsEl[0].children.length <= colsEl[1].children.length ? 0 : 1;
            colsEl[c].appendChild(it.el);
          });
          slides.push(slide);
        }
      }
      rvTrack.innerHTML = '';
      slides.forEach((sl, i) => {
        sl.setAttribute('aria-label', `Отзывы ${i + 1} из ${slides.length}`);
        rvTrack.appendChild(sl);
      });
      rvSlides = slides;
      rvCarousel.classList.add('is-ready');
      rvTrack.classList.add('is-ready');
      rvIdx = Math.min(prev, rvSlides.length - 1);
      rvSet(rvIdx, false);
    };
    const rvSet = (i, smooth = true) => {
      if (!rvSlides.length) return;
      rvIdx = (i + rvSlides.length) % rvSlides.length;
      const left = rvSlides[rvIdx].offsetLeft;
      rvViewport.scrollTo({ left, behavior: smooth && !reduce.matches ? 'smooth' : 'instant' });
      rvSetCount();
    };
    const rvSchedule = () => {
      clearTimeout(rvTimer);
      if (rvPaused || reduce.matches || rvSlides.length < 2) return;
      rvTimer = setTimeout(() => {
        if (!rvPaused) rvSet(rvIdx + 1);
        rvSchedule();
      }, 5000);
    };
    const rvPause = () => { rvPaused = true; clearTimeout(rvTimer); };
    const rvResume = () => { rvPaused = false; rvSchedule(); };
    if (rvPrev) rvPrev.addEventListener('click', () => { rvSet(rvIdx - 1); rvSchedule(); });
    if (rvNext) rvNext.addEventListener('click', () => { rvSet(rvIdx + 1); rvSchedule(); });
    rvViewport.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); rvSet(rvIdx - 1); rvSchedule(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); rvSet(rvIdx + 1); rvSchedule(); }
    });
    let rvScrollT = 0;
    rvViewport.addEventListener('scroll', () => {
      clearTimeout(rvScrollT);
      rvScrollT = setTimeout(() => {
        const x = rvViewport.scrollLeft;
        let best = 0; let dist = Infinity;
        rvSlides.forEach((sl, i) => { const d = Math.abs(sl.offsetLeft - x); if (d < dist) { dist = d; best = i; } });
        rvIdx = best;
        rvSetCount();
      }, 90);
    }, { passive: true });
    rvViewport.addEventListener('pointerenter', rvPause);
    rvViewport.addEventListener('pointerleave', rvResume);
    rvViewport.addEventListener('focusin', rvPause);
    rvViewport.addEventListener('focusout', rvResume);
    rvViewport.addEventListener('pointerdown', rvPause);
    rvViewport.addEventListener('pointerup', rvResume);
    rvBuild();
    let rvLastKey = JSON.stringify(rvCfg());
    let rvResizeT = 0;
    window.addEventListener('resize', () => {
      clearTimeout(rvResizeT);
      rvResizeT = setTimeout(() => {
        const key = JSON.stringify(rvCfg());
        if (key !== rvLastKey) { rvLastKey = key; rvBuild(); }
      }, 150);
    });
    if ('IntersectionObserver' in window) {
      const rvo = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { rvSchedule(); }
          else { clearTimeout(rvTimer); }
        });
      }, { threshold: 0.15 });
      rvo.observe(rvCarousel);
    } else rvSchedule();
  }

  /* ---------- счётчики ---------- */
  const counters = [...document.querySelectorAll('[data-count]')];
  if ('IntersectionObserver' in window && counters.length) {
    const co = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        co.unobserve(e.target);
        const el = e.target;
        const target = Number(el.dataset.count);
        const suffix = el.dataset.suffix || '';
        if (reduce.matches) { el.textContent = target + suffix; return; }
        const t0 = performance.now();
        const dur = 1100;
        const tick = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.4 });
    counters.forEach((el) => co.observe(el));
  }
})();
