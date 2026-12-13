if (window.top === window) {
  for (const article of document.querySelectorAll('article')) preview(article);
} else {
  // Never start another set of live previews inside one of the screens.
  document.querySelector('.comparisons').remove();
}

function preview(article) {
  const screen = article.querySelector('.screen');
  const open = article.querySelector('.choice a');
  const initial = open.href;
  const reset = document.createElement('button');
  reset.textContent = 'Reset';
  reset.hidden = true;
  open.before(reset);

  const frame = document.createElement('iframe');
  frame.title = article.querySelector('h2').textContent + ' preview';
  frame.name = 'batikanor-device-mobile';
  frame.width = 390;
  frame.height = 480;
  new ResizeObserver(([entry]) => {
    frame.style.setProperty('--scale', entry.contentRect.width / frame.width);
  }).observe(screen);

  function fit(height) {
    frame.height = height;
    screen.style.aspectRatio = frame.width + ' / ' + height;
    frame.classList.add('ready');
  }

  let observer;
  frame.addEventListener('load', async () => {
    observer?.disconnect();
    const doc = frame.contentDocument;
    const intro = doc?.getElementById('intro-screen');
    const start = doc?.querySelector('.intro-exploration');
    const row = doc?.querySelector('.intro-bottom-row');
    const url = new URL(doc?.URL || initial);
    const variant = new URL(initial).searchParams.get('cards');
    if (!intro || !start || !row || url.searchParams.get('cards') !== variant) {
      reset.hidden = false;
      fit(640);
      return;
    }
    await doc.fonts.ready;
    if (frame.contentDocument !== doc) return;

    // Each intro tries to autofocus its own entry button on startup.
    function clearAutoFocus() {
      if (doc.activeElement?.id === 'intro-enter' && !navigator.userActivation?.hasBeenActive) doc.activeElement.blur();
    }
    clearAutoFocus();
    doc.addEventListener('focusin', clearAutoFocus, {once: true});

    // Keep the project choices at the top even when a selection changes their
    // height. Let vertical gestures continue to the outer page on phones.
    intro.style.overscrollBehavior = 'auto';
    function position() {
      if (!row.getClientRects().length) {
        reset.hidden = false;
        fit(640);
        return;
      }
      reset.hidden = true;
      const top = intro.scrollTop + start.getBoundingClientRect().top - 16;
      const height = Math.ceil(intro.scrollHeight - top);
      intro.style.overflowY = height <= 844 ? 'hidden' : 'auto';
      fit(Math.min(844, height));
      intro.scrollTop = top;
    }
    position();
    observer = new ResizeObserver(position);
    observer.observe(row);
    observer.observe(intro.querySelector('.intro-frame'));
  });
  reset.addEventListener('click', () => frame.contentWindow.location.replace(initial));
  frame.src = initial;
  screen.append(frame);
}
