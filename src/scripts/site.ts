export function initSite(): void {
  const root = document.documentElement;
  const themeButton = document.querySelector<HTMLButtonElement>('.theme-toggle');
  themeButton?.addEventListener('click', () => {
    const current =
      root.dataset.theme && root.dataset.theme !== 'auto'
        ? root.dataset.theme
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem('zhuye-theme', next);
      localStorage.setItem('lb_theme', next);
    } catch {
      // Ignore storage errors in private browsing.
    }
  });

  const langLink = document.querySelector<HTMLAnchorElement>('[data-language]');
  if (langLink) {
    const target = new URL(langLink.href, location.href);
    target.search = location.search;
    target.hash = location.hash;
    langLink.href = target.href;
  }
  langLink?.addEventListener('click', () => {
    try {
      if (langLink.dataset.language) {
        localStorage.setItem('zhuye-language', langLink.dataset.language);
      }
    } catch {
      // Ignore storage errors.
    }
  });

  const leaderboardLink = document.querySelector<HTMLAnchorElement>('[data-leaderboard-language]');
  leaderboardLink?.addEventListener('click', () => {
    try {
      const langVal = leaderboardLink.dataset.leaderboardLanguage;
      if (langVal) localStorage.setItem('zhuye-language', langVal);
    } catch {
      // Ignore storage errors.
    }
  });

  // Redirect default Chinese landing page to /en/ only when explicitly stored in localStorage.
  try {
    const homeHref = document.querySelector<HTMLAnchorElement>('.brand')?.getAttribute('href');
    if (
      langLink &&
      document.documentElement.lang === 'zh-CN' &&
      !document.querySelector('.breadcrumbs') &&
      location.pathname === homeHref &&
      localStorage.getItem('zhuye-language') === 'en'
    ) {
      location.replace(langLink.href);
    }
  } catch {
    // Ignore storage errors.
  }

  // Reveal-on-scroll animation with graceful fallback and reduced-motion support.
  const revealables = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
  if (revealables.length) {
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasObserver = 'IntersectionObserver' in window;
    const inView = (node: HTMLElement) => {
      const limit = window.innerHeight;
      if (!limit) return true;
      const rect = node.getBoundingClientRect();
      return rect.top < limit + 60 && rect.bottom > 0;
    };
    if (reducedMotion || !hasObserver) {
      revealables.forEach((node) => node.classList.add('is-visible'));
    } else {
      const observer = new window.IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        },
        { rootMargin: '40px 0px 40px 0px', threshold: 0.01 },
      );
      revealables.forEach((node) => (inView(node) ? node.classList.add('is-visible') : observer.observe(node)));
    }
  }

  // Copy-to-clipboard buttons (code blocks & macOS xattr command).
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-copy-text]');
    if (!button) return;
    const text = button.dataset.copyText || '';
    if (!text || !navigator.clipboard) return;
    const copyLabel = button.dataset.copyLabel || button.textContent || 'Copy';
    const copiedLabel = button.dataset.copiedLabel || 'Copied';
    void navigator.clipboard.writeText(text).then(() => {
      button.textContent = copiedLabel;
      setTimeout(() => {
        button.textContent = copyLabel;
      }, 1500);
    });
  });

  // Native <dialog> image zoom lightbox.
  const dialog = document.getElementById('zoom-lightbox') as HTMLDialogElement | null;
  const dialogImg = document.getElementById('zoom-lightbox-img') as HTMLImageElement | null;
  const dialogCaption = document.getElementById('zoom-lightbox-caption');
  const dialogClose = document.getElementById('zoom-lightbox-close') as HTMLButtonElement | null;
  let lastZoomTrigger: HTMLElement | null = null;

  if (dialog && dialogImg && dialogCaption) {
    document.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const trigger = target?.closest<HTMLElement>('[data-zoom-src]');
      if (!trigger) return;
      event.preventDefault();
      lastZoomTrigger = trigger;
      dialogImg.src = trigger.dataset.zoomSrc || '';
      dialogImg.alt = trigger.dataset.zoomAlt || '';
      dialogCaption.textContent = trigger.dataset.zoomAlt || '';
      if (typeof dialog.showModal === 'function') dialog.showModal();
      dialogClose?.focus();
    });

    dialogClose?.addEventListener('click', () => {
      dialog.close();
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialogImg.src = '';
      lastZoomTrigger?.focus();
      lastZoomTrigger = null;
    });
  }
}

if (typeof document !== 'undefined') {
  initSite();
}
