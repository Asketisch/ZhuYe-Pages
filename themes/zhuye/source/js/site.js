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
})();
