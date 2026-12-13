const byId = id => document.getElementById(id);
const page = byId('page'), gallery = byId('gallery');
const groups = [...document.querySelectorAll('[data-group]')];
const sizes = [
  [['compact', 'Compact phone', 375, 667, 'phones'], ['phone', 'Standard phone', 390, 844, 'phones'], ['plus', 'Large phone', 430, 932, 'phones']],
  [['cover', 'Foldable · cover', 344, 882, 'foldables'], ['open', 'Foldable · open', 768, 884, 'foldables']],
  [['landscape', 'Landscape phone', 844, 390, 'phones'], ['wide', 'Foldable · landscape', 884, 768, 'foldables']],
  [['tablet', 'Portrait tablet', 820, 1180, 'large']],
  [['laptop', 'Laptop', 1366, 768, 'large']],
  [['desktop', 'Desktop', 1440, 900, 'large']],
  [['fullhd', 'Full HD desktop', 1920, 1080, 'large']],
];

if (window === window.top) start();
else {
  // A stale or redirected link inside a preview must never spawn another viewer.
  document.body.replaceChildren();
  const link = document.createElement('a');
  link.href = '/'; link.textContent = 'Back to staging';
  document.body.append(link);
}

function sitePage(href) {
  const url = new URL(href, location.origin);
  // Accept only local page paths, excluding this viewer and non-page resources.
  if (url.origin !== location.origin ||
      !/^\/(?:[a-zA-Z0-9_-]+\/)*(?:[a-zA-Z0-9_-]+|index\.html)?$/.test(url.pathname) ||
      /^\/devices(?:\/|$)/i.test(url.pathname)) return new URL('/', location.origin);
  url.searchParams.delete('screens');
  url.searchParams.delete('path');
  // Do not trigger an automatic CV download once for every device.
  if (url.searchParams.get('download') === 'cv') {
    url.searchParams.delete('download');
    url.searchParams.set('view', 'cv');
  }
  return url;
}

function fromAddress() {
  const url = new URL(location.href);
  url.pathname = url.searchParams.get('path') || '/';
  return sitePage(url);
}

function start() {
  const rows = sizes.map(group => {
    const row = document.createElement('div');
    row.className = 'row';
    gallery.append(row);
    const cards = group.map(([id, name, width, height, family]) => {
      const el = byId('screen').content.firstElementChild.cloneNode(true);
      const dimensions = width + ' × ' + height;
      el.dataset.size = id;
      el.dataset.family = family;
      el.classList.toggle('landscape', width > height);
      el.querySelector('h2').textContent = name;
      el.querySelector('span').textContent = dimensions;
      const button = el.querySelector('button');
      button.setAttribute('aria-label', 'Interact with ' + name + ', ' + dimensions);
      button.addEventListener('click', () => show(id));
      row.append(el);
      return {id, name, width, height, family, el, button, frame: null};
    });
    return {row, cards};
  });
  const all = rows.flatMap(row => row.cards);
  const title = document.title;
  let route, group = 'all', active = null, originalSize = false, previousY = 0;
  let noticeTimer;

  function updateAddress(method = 'replaceState') {
    const url = new URL('/devices/', location.origin);
    url.search = route.search;
    url.hash = route.hash;
    if (route.pathname !== '/') url.searchParams.set('path', route.pathname);
    if (active || group !== 'all') url.searchParams.set('screens', active?.id || group);
    if (location.href !== url.href) history[method](null, '', url);
    byId('direct').href = route.href;
    selectCurrentPage();
  }

  function selectCurrentPage() {
    page.querySelector('[data-current]')?.remove();
    const relative = route.pathname + route.search + route.hash;
    const event = route.searchParams.get('event');
    const view = route.searchParams.get('view');
    const exact = [...page.options].find(option => option.value === relative);
    if (exact) page.value = exact.value;
    else {
      const eventLabel = [...page.options].find(option => option.value === '/?event=' + event)?.text;
      const panel = route.searchParams.get('panel');
      const project = route.searchParams.get('project');
      const name = [...page.options].find(option => option.value === '/?view=live-projects&project=' + project)?.text;
      const label = route.pathname.startsWith('/cv/') || view === 'cv' ? 'CV'
        : eventLabel ? (panel ? panel + ' · ' : '') + eventLabel
        : name ? 'Home · ' + name : relative;
      const custom = new Option(label, relative, true, true);
      custom.dataset.current = '';
      page.prepend(custom);
    }
    page.title = relative;
    document.title = page.selectedOptions[0].text + ' · ' + title;
  }

  // Use the site's existing index so new or renamed achievements appear here too.
  async function addAchievements() {
    try {
      const response = await fetch('/');
      if (!response.ok) return;
      const source = new DOMParser().parseFromString(await response.text(), 'text/html');
      const events = new Map();
      for (const link of source.querySelectorAll('a[href^="/achievements/"]')) {
        const slug = link.getAttribute('href').match(/^\/achievements\/([a-z0-9-]+)\/$/)?.[1];
        if (slug) events.set(slug, link.textContent.trim());
      }
      for (const [slug, name] of events) byId('achievements').append(new Option(name, '/?event=' + slug));
      selectCurrentPage();
    } catch { /* The core routes still work when the index is unavailable. */ }
  }

  function mount(card) {
    if (card.frame) return;
    const frame = document.createElement('iframe');
    const mobile = card.family !== 'large' || card.id === 'tablet';
    frame.name = mobile ? 'batikanor-device-mobile' : 'batikanor-device-desktop';
    frame.title = card.name + ' preview';
    frame.width = card.width;
    frame.height = card.height;
    frame.inert = active !== card;
    card.frame = frame;
    frame.addEventListener('load', () => {
      if (frame !== card.frame) return;
      try {
        frame.contentWindow.addEventListener('keydown', event => {
          if (event.key === 'Escape' && !event.defaultPrevented && active === card) compare();
        });
      } catch { /* Only same-origin previews participate. */ }
      follow();
    });
    frame.src = route.href;
    card.el.querySelector('.screen').append(frame);
  }

  function remove(card) {
    card.frame?.remove();
    card.frame = null;
  }

  // The selected frame owns navigation. Passive previews never compete with
  // its address, including redirects or replaceState during their startup.
  function follow() {
    if (!active?.frame) return;
    try {
      const url = new URL(active.frame.contentWindow.location.href);
      if (url.origin !== location.origin || url.href === route.href) return;
      const next = sitePage(url);
      if (next.href !== url.href) return;
      route = next;
      updateAddress();
    } catch { /* Ignore a frame transitioning between documents. */ }
  }

  function layout() {
    const bar = document.querySelector('header').offsetHeight;
    document.documentElement.style.setProperty('--toolbar', bar + 'px');
    const available = active ? gallery.clientWidth - 24 : gallery.clientWidth;
    const height = Math.max(active ? 230 : 490, document.documentElement.clientHeight - bar - (active ? 96 : 128));
    for (const {row, cards} of rows) {
      const visible = cards.filter(card => !card.el.hidden);
      row.hidden = !visible.length;
      if (!visible.length) continue;
      const gap = parseFloat(getComputedStyle(row).columnGap);
      const spacing = 14 * visible.length + gap * (visible.length - 1);
      const factor = (available - spacing) / visible.reduce((n, card) => n + card.width, 0);
      const shared = visible.length > 1 && (factor >= .67 || (visible[0].width > 800 && factor > .52));
      row.style.flexDirection = !shared && visible.length > 1 ? 'column' : '';
      row.style.alignItems = !shared && visible.length > 1 ? 'center' : '';
      const common = Math.min(1, factor, height / Math.max(...visible.map(card => card.height)));
      for (const {el, width, height: h} of visible) {
        const scale = originalSize ? 1 : shared ? common : Math.min(1, (available - 14) / width, height / h);
        el.style.setProperty('--w', width * scale + 'px');
        el.style.setProperty('--h', h * scale + 'px');
        el.style.setProperty('--scale', scale);
      }
    }
  }

  // Keep onscreen previews live, releasing distant WebGL canvases, videos and
  // cross-origin players instead of keeping eleven copies of the site running.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = all.find(card => card.el === entry.target);
      if (card === active) continue;
      if (entry.isIntersecting && !card.el.hidden) mount(card);
      else remove(card);
    }
  }, {rootMargin: '20px 0px'});

  function render() {
    document.body.classList.toggle('single', !!active);
    byId('controls').hidden = !active;
    byId('groups').hidden = !!active;
    byId('scale').textContent = originalSize ? 'Fit' : '1:1';
    byId('scale').title = originalSize ? 'Fit to window' : 'Show at full size';
    for (const button of groups) button.setAttribute('aria-pressed', String(group === button.dataset.group));
    for (const card of all) {
      card.el.hidden = active ? active !== card : group !== 'all' && group !== card.family;
      if (card.el.hidden) remove(card);
      if (card.frame) card.frame.inert = active !== card;
    }
    layout();
    if (active) mount(active);
  }

  function show(id) {
    follow();
    if (!active) previousY = window.scrollY;
    active = all.find(card => card.id === id);
    originalSize = false;
    render();
    updateAddress();
    gallery.scrollTo(0, 0);
    byId('back').focus({preventScroll: true});
  }

  function compare() {
    if (!active) return;
    follow();
    const previous = active;
    active = null;
    originalSize = false;
    render();
    updateAddress();
    window.scrollTo(0, previousY);
    previous.button.focus({preventScroll: true});
    const bounds = previous.el.getBoundingClientRect();
    const top = document.querySelector('header').offsetHeight;
    if (bounds.top < top || bounds.top > innerHeight - 100) window.scrollBy(0, bounds.top - top - 18);
  }

  function restore() {
    const requested = new URL(location.href).searchParams.get('screens');
    active = all.find(card => card.id === requested);
    group = groups.find(button => button.dataset.group === requested)?.dataset.group || 'all';
    route = fromAddress();
    originalSize = false;
    for (const card of all) {
      remove(card);
      observer.unobserve(card.el);
      observer.observe(card.el);
    }
    render();
    updateAddress();
  }

  function step(direction) {
    const choices = all.filter(card => group === 'all' || group === card.family);
    const index = choices.indexOf(active);
    show(choices[(index + direction + choices.length) % choices.length].id);
  }

  for (const button of groups) button.addEventListener('click', () => {
    group = button.dataset.group;
    render();
    updateAddress();
    window.scrollTo(0, 0);
  });
  page.addEventListener('change', () => {
    route = sitePage(page.value);
    updateAddress('pushState');
    restore();
    window.scrollTo(0, 0);
  });
  byId('back').addEventListener('click', compare);
  byId('previous').addEventListener('click', () => step(-1));
  byId('next').addEventListener('click', () => step(1));
  byId('scale').addEventListener('click', () => {
    originalSize = !originalSize;
    render();
    gallery.scrollTo(0, 0);
  });
  byId('copy').addEventListener('click', async () => {
    follow();
    try {
      await navigator.clipboard.writeText(location.href);
      byId('notice').textContent = 'Link copied';
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => byId('notice').textContent = '', 2000);
    } catch { window.prompt('Copy comparison link', location.href); }
  });
  window.addEventListener('keydown', event => {
    if (active && event.key === 'Escape' && !event.defaultPrevented) compare();
  });
  window.addEventListener('resize', layout);
  window.addEventListener('popstate', restore);
  restore();
  requestAnimationFrame(layout);
  addAchievements();
  // Same-document pushState and replaceState do not dispatch a navigation
  // event. Observe just the active address without patching the site runtime.
  setInterval(() => { if (!document.hidden) follow(); }, 180);
}
