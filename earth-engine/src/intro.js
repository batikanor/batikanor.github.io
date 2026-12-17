import './intro.css';
import './introActions.js';
import './introAwards.js';
import {portfolioUrl} from './portfolioRoute.js';

const $ = id => document.getElementById(id);
// The home wordmark reveals the full name without navigating away.
const nameButton = $('intro-name');
if (nameButton) {
  const showName = visible => nameButton.setAttribute('aria-expanded', String(visible));
  nameButton.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showName(true);
  });
  nameButton.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !nameButton.matches(':focus-visible')) showName(false);
  });
  nameButton.addEventListener('focus', () => {
    if (nameButton.matches(':focus-visible')) showName(true);
  });
  // WebKit can report a tap as a mouse click. Read the original pointer.
  let mouseDown = false;
  nameButton.addEventListener('pointerdown', event => {
    mouseDown = event.pointerType === 'mouse';
  });
  nameButton.addEventListener('click', event => {
    if (event.detail && mouseDown) return;
    const open = nameButton.getAttribute('aria-expanded') === 'true';
    nameButton.focus({preventScroll: true});
    showName(!open);
  });
  nameButton.addEventListener('blur', () => showName(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') showName(false);
  });
}

let pendingEntry = null;
let resolveEntry = null;
let enterBound = false;
let entryDestination = 'map';
let galleryDestination = null;
function setIntroHistoryState(visible, eventSlug) {
  const current = history.state;
  const state = current && typeof current === 'object' && !Array.isArray(current) ? {...current} : {};
  if (visible) {
    history.replaceState({...state, earthIntroVisible: true}, '', location.href);
    return;
  }
  // Keep the landing page behind the first destination, even on a cold click
  // before the gallery module or its first frame has arrived.
  const slug = galleryDestination?.(eventSlug);
  const target = slug ? {eventSlug: slug} : {view: 'world'};
  history.pushState({...state, earthIntroVisible: false, ...(slug && {galleryRoom: true, eventSlug: slug})},
    '', portfolioUrl(location.href, target));
}

export function introHistoryVisible() {
  return history.state?.earthIntroVisible === true;
}

/** A chosen globe marker and the entry button share the same explicit gate. */
export function requestIntroEntry({eventSlug=null}={}) {
  if (!resolveEntry) return false;
  const enter = $('intro-enter');
  enter.disabled = true;
  enter.querySelector('.intro-enter-label').textContent = 'Opening…';
  $('intro-load-status').textContent = entryDestination==='gallery'?'Opening the gallery…':'Opening the map…';
  setIntroHistoryState(false, eventSlug);
  const resolve = resolveEntry;
  resolveEntry = null;
  pendingEntry = null;
  resolve(eventSlug ? {eventSlug} : {});
  return true;
}

/** Resolve only after an explicit activation; never start the map on a timer. */
export function waitForIntroEntry({destination='map', resolveAchievement=null}={}) {
  galleryDestination = resolveAchievement;
  entryDestination = destination;
  const screen = $('intro-screen');
  const enter = $('intro-enter');
  const app = $('app');
  screen.hidden = false;
  document.documentElement.classList.add('intro-active');
  app.inert = true;
  screen.inert = false;
  enter.hidden = false;
  enter.disabled = false;
  enter.querySelector('.intro-enter-label').textContent = 'Explore achievements';
  $('intro-fallback-link').hidden = true;
  $('intro-load-status').textContent = '';
  $('intro-load-status').classList.remove('is-error');
  setIntroHistoryState(true);
  if (!enterBound) {
    enterBound = true;
    enter.addEventListener('click', () => requestIntroEntry());
  }
  // Native focus makes the sole transition discoverable to keyboard users.
  requestAnimationFrame(() => enter.focus({preventScroll:true}));
  if (!pendingEntry) pendingEntry = new Promise(resolve => { resolveEntry = resolve; });
  return pendingEntry;
}

export function finishIntro({keepAppInert=false,focusTarget=$('journey-current')}={}) {
  const screen = $('intro-screen');
  const app = $('app');
  document.documentElement.classList.remove('intro-active');
  screen.inert = true;
  app.inert = keepAppInert;
  screen.hidden = true;
  focusTarget?.focus({preventScroll:true});
}

export function hideIntroForDeepLink() {
  const screen = $('intro-screen');
  document.documentElement.classList.remove('intro-active');
  screen.hidden = true;
  screen.inert = true;
  $('app').inert = false;
}
