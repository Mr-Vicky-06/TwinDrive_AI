/* ============================================================
   TwinDrive AI — Interactive Behaviors
   Scroll reveals, navigation state, animated counters, gauges.
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  // ── Scroll Reveal ──────────────────────────────────────
  const revealElements = document.querySelectorAll('.reveal, .walkthrough-step');

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.12,
    rootMargin: '0px 0px -40px 0px'
  });

  revealElements.forEach(el => revealObserver.observe(el));


  // ── Navigation Scroll State ────────────────────────────
  const nav = document.querySelector('.nav');
  let lastScroll = 0;

  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;
    if (scrollY > 40) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
    lastScroll = scrollY;
  }, { passive: true });


  // ── Smooth Scroll for Nav Links ────────────────────────
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        const offset = 80;
        const top = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });


  // ── Animated Number Counters ───────────────────────────
  const counterElements = document.querySelectorAll('[data-count-to]');

  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseFloat(el.getAttribute('data-count-to'));
        const suffix = el.getAttribute('data-count-suffix') || '';
        const prefix = el.getAttribute('data-count-prefix') || '';
        const duration = 2000;
        const start = performance.now();

        function animate(now) {
          const elapsed = now - start;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 4);  // ease-out quartic
          const current = target * eased;

          if (Number.isInteger(target)) {
            el.textContent = prefix + Math.round(current).toLocaleString() + suffix;
          } else {
            el.textContent = prefix + current.toFixed(1) + suffix;
          }

          if (progress < 1) {
            requestAnimationFrame(animate);
          }
        }

        requestAnimationFrame(animate);
        counterObserver.unobserve(el);
      }
    });
  }, { threshold: 0.3 });

  counterElements.forEach(el => counterObserver.observe(el));


  // ── Gap Bar Animations ─────────────────────────────────
  const gapBars = document.querySelectorAll('.gap-bar-fill');

  const gapBarObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const targetWidth = el.getAttribute('data-width');
        setTimeout(() => {
          el.style.width = targetWidth;
        }, 200);
        gapBarObserver.unobserve(el);
      }
    });
  }, { threshold: 0.3 });

  gapBars.forEach(el => gapBarObserver.observe(el));


  // ── SVG Gauge Animations ───────────────────────────────
  const gauges = document.querySelectorAll('.gauge-fill');

  const gaugeObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const targetOffset = el.getAttribute('data-target-offset');
        setTimeout(() => {
          el.style.strokeDashoffset = targetOffset;
        }, 300);
        gaugeObserver.unobserve(el);
      }
    });
  }, { threshold: 0.3 });

  gauges.forEach(el => gaugeObserver.observe(el));


  // ── Active Nav Link Tracking ───────────────────────────
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a');

  const activeObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        navLinks.forEach(link => {
          link.style.color = '';
          if (link.getAttribute('href') === `#${id}`) {
            link.style.color = '#111111';
            link.style.fontWeight = '600';
          } else {
            link.style.fontWeight = '';
          }
        });
      }
    });
  }, {
    threshold: 0.15,
    rootMargin: '-80px 0px -60% 0px'
  });

  sections.forEach(s => activeObserver.observe(s));

});
