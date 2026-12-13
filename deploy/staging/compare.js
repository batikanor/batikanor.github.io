// Staging only. The device viewer has its own toolbar, and its frames show the clean site.
if (window.top === window && !location.pathname.startsWith('/devices/')) {
  const banner = document.createElement('div');
  banner.id = 'staging-banner';
  banner.setAttribute('role', 'region');
  banner.setAttribute('aria-label', 'Staging tools');
  banner.innerHTML = `
    <span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
        <path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>
      </svg>
      Staging
    </span>`;
  const link = document.createElement('a');
  link.id = 'compare-screens';
  link.title = 'Compare this page on different screens (Alt + Shift + D)';
  link.setAttribute('aria-label', 'Devices — compare this page on different screens');
  link.setAttribute('aria-keyshortcuts', 'Alt+Shift+D');
  link.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="M11 16H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1v2M6 20h5m-2-4v4"/><rect x="14" y="10" width="8" height="11" rx="1.4"/><path d="M18 18.5h.1"/></svg><span>Devices</span>';
  const styles = document.createElement('style');
  styles.textContent = `
    #staging-banner { display:none; }
    @media screen {
      :root {
        --staging-bar: 40px;
        --staging-top: calc(var(--staging-bar) + env(safe-area-inset-top, 0px));
        scroll-padding-top:var(--staging-top);
      }
      #staging-banner {
        position:fixed; z-index:10000; inset:0 0 auto; box-sizing:border-box;
        display:flex; align-items:center; justify-content:center; gap:18px;
        height:var(--staging-top); padding-top:env(safe-area-inset-top, 0px);
        background:#ffca66; color:#202d2e; box-shadow:0 1px 0 #141e2026;
        font:var(--portfolio-weight-bold, 800) 12px/1 'DM Sans',system-ui,sans-serif; text-transform:uppercase;
        letter-spacing:.14em; white-space:nowrap; -webkit-text-size-adjust:100%;
      }
      #staging-banner > span, #compare-screens {
        display:inline-flex; align-items:center; justify-content:center; gap:7px;
      }
      #staging-banner svg { width:17px; height:17px; flex:none; }
      #compare-screens {
        box-sizing:border-box; height:calc(var(--staging-bar) - 8px); padding:0 13px;
        background:#203032; color:#fff; border-radius:6px; touch-action:manipulation;
        font:var(--portfolio-weight-semibold, 700) 13px/1 'DM Sans',system-ui,sans-serif; letter-spacing:0;
        text-decoration:none; text-transform:none;
      }
      #compare-screens:is(:hover, :focus-visible) { background:#354a4c; }
      #compare-screens:focus-visible { outline:2px solid #142224; outline-offset:2px; }

      /* Reserve the strip above each fixed view. Desktop 3D framing reads the
         header bounds and needs its canvas to keep the full viewport size. */
      #intro-screen, #live-projects, .gallery-room.gallery-room-mobile { top:var(--staging-top); }
      #intro-screen .intro-frame { min-height:calc(100% - 52px); }
      .gallery-room:not(.gallery-room-mobile) .gallery-room-header { margin-top:var(--staging-bar); }
      .cv-view.is-page { top:var(--staging-top) !important; height:calc(100dvh - var(--staging-top)) !important; }
      html:not([data-portfolio-experience]) body { padding-top:var(--staging-top); }
      .portfolio-site .fixed.top-6 { margin-top:var(--staging-top); }
    }
    @media screen and (max-width:760px) {
      :root { --staging-bar:44px; }
      #intro-screen .intro-frame { min-height:calc(100% - 24px); }
    }
    @media screen and (max-height:480px) { :root { --staging-bar:36px; } }
  `;
  document.head.append(styles);
  function refresh() {
    const url = new URL(location.href);
    if (url.pathname !== '/') url.searchParams.set('path', url.pathname);
    url.pathname = '/devices/';
    link.href = url.href;
  }
  refresh();
  window.navigation?.addEventListener('currententrychange', refresh);
  for (const type of ['focus', 'pointerenter', 'pointerdown', 'click', 'contextmenu']) link.addEventListener(type, refresh);
  window.addEventListener('keydown', event => {
    if (event.altKey && event.shiftKey && event.code === 'KeyD' && !event.repeat && !event.defaultPrevented) {
      event.preventDefault();
      link.click();
    }
  });
  banner.append(link);
  document.body.append(banner);
}

// Requested mobile design studies. Direct links and comparison frames use the
// same layout. Normal staging visits do not fetch either preview resource.
{
  const layout = document.documentElement.dataset.cards;
  const fan = document.getElementById('intro-project-fan');
  if (fan && ['grid', 'spotlight'].includes(layout)) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/devices/project-cards.css';
    document.head.append(css);
    import('/devices/project-cards.js').then(({previewCards}) => previewCards(fan, layout));
  }
}
