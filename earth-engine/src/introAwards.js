// Reserve the final layout while each low-priority photograph is loading.
// A failed request must not leave an empty print or move the other photos.
for (const image of document.querySelectorAll('.award-prints img')) {
  const reveal = () => {
    const print = image.parentElement;
    if (!image.naturalWidth) {
      print.hidden = true;
      return;
    }
    print.dataset.loaded = '';
  };
  if (image.complete) reveal();
  else {
    image.addEventListener('load', reveal, {once:true});
    image.addEventListener('error', reveal, {once:true});
  }
}

// Entering a small control directly must not move it under the pointer.
// Approaching it from the enlarged photo keeps the print enlarged.
for (const control of document.querySelectorAll('.award-guest, .award-city')) {
  const print = control.parentElement;
  control.addEventListener('pointerenter', event => {
    if (!print.contains(event.relatedTarget)) print.dataset.controlEntry = '';
  });
  control.addEventListener('pointerleave', () => {
    delete print.dataset.controlEntry;
  });
}

const globe = document.getElementById('intro-achievements-map');
for (const city of document.querySelectorAll('.award-city')) {
  const story = city.parentElement.querySelector('a[href^="/?event="]');
  const slug = new URL(story.href).searchParams.get('event');
  city.addEventListener('click', () => {
    if (!globe || globe.hidden) return;
    globe.dispatchEvent(new CustomEvent('intro-location', {detail: slug}));
    const bounds = globe.getBoundingClientRect();
    const screen = globe.closest('#intro-screen').getBoundingClientRect();
    if (bounds.top < screen.top || bounds.bottom > screen.bottom) {
      globe.scrollIntoView({
        block: 'center', inline: 'nearest',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    }
  });
}
