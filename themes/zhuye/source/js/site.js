(() => {
  const root = document.documentElement;
  const button = document.querySelector('.theme-toggle');
  button?.addEventListener('click', () => {
    const current = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('zhuye-theme', next); } catch (_) {}
  });
  const lang = document.querySelector('[data-language]');
  if (lang) {
    const target = new URL(lang.href, location.href);
    target.search = location.search;
    target.hash = location.hash;
    lang.href = target.href;
  }
  lang?.addEventListener('click', () => { try { localStorage.setItem('zhuye-language', lang.dataset.language); } catch (_) {} });
  const leaderboard = document.querySelector('[data-leaderboard-language]');
  leaderboard?.addEventListener('click', () => { try { localStorage.setItem('zhuye-language', leaderboard.dataset.leaderboardLanguage); } catch (_) {} });
  // The language preference applies only at the default landing page; direct links stay shareable.
  try {
    const home = document.querySelector('.brand')?.getAttribute('href');
    if (document.documentElement.lang === 'zh-CN' && !document.querySelector('.breadcrumbs') && location.pathname === home && localStorage.getItem('zhuye-language') === 'en') {
      location.replace(lang.href);
    }
  } catch (_) {}

  // 滚动入场。样式只在 html.js 下隐藏元素，脚本没跑起来时内容照常显示。
  // 这里的 DOM 调用都做了存在性判断，脚本在精简环境里也不会抛错。
  const revealables = typeof document.querySelectorAll === 'function' ? [...document.querySelectorAll('[data-reveal]')] : [];
  if (revealables.length) {
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasObserver = typeof window !== 'undefined' && 'IntersectionObserver' in window;
    const inView = (node) => {
      const limit = typeof window !== 'undefined' ? window.innerHeight : 0;
      if (!limit || typeof node.getBoundingClientRect !== 'function') return true;
      const rect = node.getBoundingClientRect();
      return rect.top < limit * .92 && rect.bottom > 0;
    };
    if (still || !hasObserver) {
      revealables.forEach((node) => node.classList.add('is-visible'));
    } else {
      const observer = new window.IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }, { rootMargin: '0px 0px -10% 0px', threshold: .08 });
      // 视口内的先直接显示，避免首屏出现空白。
      revealables.forEach((node) => (inView(node) ? node.classList.add('is-visible') : observer.observe(node)));
    }
  }
})();
