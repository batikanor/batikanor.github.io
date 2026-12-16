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

// Keep the song link stationary when approached directly. Moving onto it
// from the enlarged Osaka photo should leave the photo enlarged.
const guest = document.querySelector('.award-guest');
guest?.addEventListener('pointerenter', event => {
  const print = guest.parentElement;
  if (!print.contains(event.relatedTarget)) print.dataset.guestEntry = '';
});
guest?.addEventListener('pointerleave', () => {
  delete guest.parentElement.dataset.guestEntry;
});
