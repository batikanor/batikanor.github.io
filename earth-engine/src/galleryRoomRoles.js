import {parseAchievementDate, sortAchievementsNewestFirst} from './chronology.js';
import {contestsAndActivities} from './data/contestsAndActivities.js';

const roles = ['Jury', 'Mentor'];
const month = new Intl.DateTimeFormat('en-GB', {month: 'short', year: 'numeric', timeZone: 'UTC'});

// Present and count the same labels. Older stories repeat the person's
// role as a technology, sometimes under a slightly different spelling.
export function galleryTitleTags(project) {
  const active = roles.filter(role => project.categories?.includes(role));
  const labels = new Set();
  for (const tag of project.technologies || []) {
    const name = tag.trim();
    if (!name) continue;
    const alias = active.includes('Mentor') && ['Mentoring', 'Mentorship'].includes(name);
    labels.add(alias ? 'Mentor' : name);
  }
  // Keep the author's order, then add any missing labels from the metadata.
  for (const name of active) labels.add(name);
  return [...labels];
}

// Build from the complete chronology, independent of the visible walls,
// current search and sort order. A dual role still counts once on the intro.
const byTag = new Map(), roleEvents = [];
for (const project of sortAchievementsNewestFirst(contestsAndActivities)) {
  if (roles.some(name => project.categories?.includes(name))) roleEvents.push(project);
  for (const label of galleryTitleTags(project)) {
    if (!byTag.has(label)) byTag.set(label, []);
    byTag.get(label).push(project);
  }
}
export function roleAppearances() {
  return roleEvents;
}
export function tagAppearances(label) {
  return byTag.get(label) ?? [];
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

/** One native modal per gallery, outside the CSS3D wall and its scroll areas. */
export function createGalleryTagPicker(onProjectLink) {
  let dialog;
  function close() {
    if (!dialog) return;
    window.removeEventListener('popstate', close);
    dialog.close();
    dialog.remove();
    dialog = null;
  }

  function open(label, events, currentSlug) {
    close();
    dialog = node('dialog', 'gallery-role-dialog');
    dialog.dataset.tag = label;
    dialog.setAttribute('aria-label', label);
    const content = node('div', 'gallery-role-content');
    const header = node('div', 'gallery-role-header');
    const heading = node('h2', 'gallery-role-heading', label);
    const dismiss = node('button', 'gallery-role-close', '×');
    dismiss.type = 'button';
    dismiss.setAttribute('aria-label', 'Close event list');
    dismiss.addEventListener('click', close);
    header.append(heading, dismiss);
    content.append(header);

    const controls = [dismiss];
    for (const project of events) {
      const current = project.slug === currentSlug;
      const link = node('a', 'gallery-role-option');
      link.href = '/?event=' + encodeURIComponent(project.slug);
      link.dataset.projectSlug = project.slug;
      const meta = node('span', 'gallery-role-date', month.format(parseAchievementDate(project.date).start));
      if (current) {
        link.setAttribute('aria-current', 'page');
        meta.append(' · Current');
      }
      link.append(meta, node('span', 'gallery-role-title', project.title));
      link.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        if (!onProjectLink) return;
        event.preventDefault();
        close();
        if (!current) onProjectLink(project.slug);
      });
      content.append(link);
      controls.push(link);
    }
    dialog.append(content);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    dialog.addEventListener('keydown', event => {
      // The room also handles Escape, arrows and movement keys at window level.
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key === 'Tab') {
        const first = controls[0], last = controls.at(-1);
        if (event.target === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    });
    document.body.append(dialog);
    window.addEventListener('popstate', close);
    dialog.showModal();
  }

  function tag(name, slug) {
    const events = tagAppearances(name);
    const count = events.length;
    if (count < 2) return document.createTextNode(name);
    const button = node('button', 'gallery-tag', name);
    button.type = 'button';
    button.dataset.tag = name;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', name + ' · Show all ' + count + ' achievements');
    button.append(node('span', 'gallery-role-count', count));
    button.addEventListener('click', () => open(name, events, slug));
    return button;
  }
  return {tag, close};
}
