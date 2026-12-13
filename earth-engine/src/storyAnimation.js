// Short, silent renders of the supplied models. Kept separate from authored
// photos, recordings and research results, including the exportable PDF.
const animations = new Map([
  ['masters-thesis', {
    name: 'cartpole-v1', height: 456,
    caption: 'CartPole demo · One policy balances three different poles.',
    description: 'Three carts move independently to steady poles of different lengths.'
  }],
  ['draeger-2023', {
    name: 'monitor-v1', height: 576,
    caption: 'Dräger prototype · Simulated patient signals and forecasts.',
    description: 'A standing monitor shows moving waveforms and a simulated shock index forecast.'
  }],
  ['mdsi-bundesliga-2024', {
    name: 'pass-v1', height: 620,
    caption: 'Simulated play · A pass breaks the midfield line.',
    description: 'A pass between the red players turns the defending midfield line from blue to gold.'
  }]
]);

export function storyAnimation(slug) {
  const item = animations.get(slug);
  if (!item) return null;
  const path = '/assets/achievement-motion/' + item.name;
  return {...item, width: 1200, src: path + '.mp4', webm: path + '.webm', poster: path + '.webp'};
}

// Leave the story geometry stable before loading. Only the active achievement
// gets a player. A preview of the adjacent wall never initiates a video load.
export function createStoryAnimation(scroll, slug) {
  const item = storyAnimation(slug);
  if (!item) return;
  const figure = document.createElement('figure');
  figure.className = 'story-animation';
  const picture = document.createElement('div');
  picture.className = 'story-animation-picture';
  picture.style.aspectRatio = item.width + ' / ' + item.height;
  // Unlocked neighbors share the still without creating another decoder.
  picture.style.background = 'center / contain no-repeat url("' + item.poster + '")';
  const caption = document.createElement('figcaption');
  const label = document.createElement('span');
  label.textContent = item.caption;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  caption.append(label);
  figure.append(picture, caption);
  scroll.append(figure);
  let player, observer, motion, visible = false, autoPlay = false;
  function showAction(playing) {
    toggle.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
    toggle.innerHTML = '<svg aria-hidden="true" focusable="false" viewBox="0 0 16 16"><path d="' +
      (playing ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M4 2l10 6-10 6z') + '"/></svg>';
  }
  function sync() {
    if (!player) return;
    if (!autoPlay || !visible || document.hidden) {
      player.pause();
      showAction(false);
      return;
    }
    const current = player;
    if (!current.getAttribute('src')) {
      current.src = current.canPlayType?.('video/webm; codecs="vp8"') ? item.webm : item.src;
    }
    const loading = current.getAttribute('src');
    current.play().catch(error => {
      if (current !== player || current.getAttribute('src') !== loading || error.name === 'AbortError') return;
      if (loading === item.webm && error.name === 'NotSupportedError') return;
      autoPlay = false;
      showAction(false);
    });
  }
  toggle.addEventListener('click', () => {
    if (!player) return;
    if (player.error) player.load();
    autoPlay = player.paused;
    sync();
  });
  function respectMotion() {
    if (motion.matches) { autoPlay = false; sync(); }
  }
  function connect() {
    if (player) return;
    const video = document.createElement('video');
    video.muted = video.loop = video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('aria-label', item.description);
    video.poster = item.poster;
    video.addEventListener('playing', () => { if (player === video) showAction(true); });
    video.addEventListener('pause', () => { if (player === video) showAction(false); });
    video.addEventListener('error', () => {
      if (player !== video) return;
      if (video.getAttribute('src') === item.webm) {
        video.src = item.src;
        sync();
        return;
      }
      autoPlay = false;
      showAction(false);
      toggle.setAttribute('aria-label', 'Retry animation');
    });
    picture.append(video);
    caption.append(toggle);
    player = video;
    showAction(false);
    motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    autoPlay = !motion.matches && !window.navigator?.connection?.saveData;
    motion.addEventListener?.('change', respectMotion);
    document.addEventListener?.('visibilitychange', sync);
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => {
        if (player !== video) return;
        visible = entries[entries.length - 1].isIntersecting;
        sync();
      });
      observer.observe(picture);
    } else {
      visible = true;
      sync();
    }
  }
  function disconnect() {
    if (!player) return;
    const old = player;
    player = null;
    observer?.disconnect();
    motion.removeEventListener?.('change', respectMotion);
    document.removeEventListener?.('visibilitychange', sync);
    visible = false;
    old.pause();
    old.removeAttribute('src');
    old.remove();
    toggle.remove();
    old.load();
  }
  return {connect, disconnect};
}
