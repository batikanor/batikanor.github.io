import { getAchievementTags } from './introFieldTags.js';

const STUDIES = new Set(['tag-cloud', 'tag-index', 'tag-stars', 'tag-pages', 'tag-ribbon-art']);

/** Mount a staging study using the actual achievement labels. */
export function mountCompactAchievementTags({ document: doc = document, projects } = {}) {
  const study = doc.documentElement.dataset.fieldStudy;
  if (!STUDIES.has(study)) return null;
  const field = doc.querySelector('.intro-fact-fields');
  const original = field?.querySelector('.intro-sector-list');
  const label = [...(field?.childNodes || [])].find(node =>
    node.nodeType === 3 && node.nodeValue.includes("I've built in:"));
  if (!field || !original || !label || field.querySelector('.intro-compact-tags')) return null;
  const tags = getAchievementTags(projects);
  if (study !== 'tag-ribbon-art') tags.sort((a, b) => a.label.localeCompare(b.label, 'en'));
  if (!tags.length) return null;

  const make = (name, className, text) => {
    const node = doc.createElement(name);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const wrapper = make('div', 'intro-compact-tags');

  if (study === 'tag-ribbon-art') {
    const scroll = make('div', 'intro-art-ribbon-scroll');
    scroll.setAttribute('tabindex', '0');
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', 'Achievement tags, scroll to explore');
    const list = make('ul', 'intro-art-ribbon');
    for (const tag of tags) {
      const item = make('li', tag.count >= 3 ? 'intro-art-ribbon-featured' : '', tag.label);
      list.append(item);
    }
    scroll.append(list);
    wrapper.append(scroll);
  } else if (study === 'tag-cloud' || study === 'tag-index') {
    const caption = make('div', 'intro-compact-caption', `${tags.length} tags · Scroll to explore`);
    const scroll = make('div', 'intro-compact-scroll');
    scroll.setAttribute('tabindex', '0');
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', 'Achievement tags, scroll to explore');
    const list = make('ul', study === 'tag-cloud' ? 'intro-compact-cloud' : 'intro-compact-index');
    let lastLetter = '';
    for (const tag of tags) {
      const item = make('li');
      if (study === 'tag-index') {
        const letter = tag.label[0].toLocaleUpperCase('en');
        const initial = make('span', 'intro-compact-letter', letter !== lastLetter ? letter : '');
        initial.setAttribute('aria-hidden', 'true');
        item.append(initial);
        lastLetter = letter;
        item.append(make('span', 'intro-compact-name', tag.label));
      } else {
        item.textContent = tag.label;
      }
      list.append(item);
    }
    scroll.append(list);
    wrapper.append(caption, scroll);
  } else if (study === 'tag-stars') {
    const head = make('div', 'intro-compact-stars-head');
    const select = make('select', 'intro-compact-select');
    select.setAttribute('aria-label', 'Choose achievement tag');
    tags.forEach((tag, index) => {
      const option = make('option', '', tag.label);
      option.value = String(index);
      select.append(option);
    });
    const position = make('span', 'intro-compact-position');
    head.append(select, position);
    const selected = make('div', 'intro-compact-current');
    selected.setAttribute('aria-hidden', 'true');
    const dots = make('div', 'intro-compact-dots');
    dots.setAttribute('aria-hidden', 'true');
    const dotNodes = tags.map(() => make('span'));
    dots.append(...dotNodes);
    const range = make('input', 'intro-compact-range');
    range.type = 'range';
    range.min = '0';
    range.max = String(tags.length - 1);
    range.step = '1';
    range.setAttribute('aria-label', 'Browse achievement tags');
    const update = value => {
      const index = Math.min(tags.length - 1, Math.max(0, Number(value) || 0));
      select.value = String(index);
      range.value = String(index);
      range.setAttribute('aria-valuetext', tags[index].label);
      selected.textContent = tags[index].label;
      position.textContent = `${index + 1}/${tags.length}`;
      dotNodes.forEach((dot, i) => { dot.className = i === index ? 'is-current' : ''; });
    };
    select.addEventListener('change', () => update(select.value));
    select.addEventListener('input', () => update(select.value));
    range.addEventListener('input', () => update(range.value));
    range.addEventListener('change', () => update(range.value));
    update(0);
    wrapper.append(head, selected, dots, range);
  } else {
    const page = make('div', 'intro-compact-page');
    page.setAttribute('tabindex', '0');
    page.setAttribute('role', 'region');
    page.setAttribute('aria-label', 'Achievement tags');
    const list = make('ul', 'intro-compact-page-list');
    page.append(list);
    const controls = make('div', 'intro-compact-page-controls');
    const previous = make('button', 'intro-compact-prev', 'Previous');
    const position = make('span', 'intro-compact-position');
    const next = make('button', 'intro-compact-next', 'Next');
    previous.type = next.type = 'button';
    previous.setAttribute('aria-label', 'Previous achievement tags');
    next.setAttribute('aria-label', 'Next achievement tags');
    position.setAttribute('aria-live', 'polite');
    controls.append(previous, position, next);
    let pageIndex = 0;
    const pageSize = 6;
    const lastPage = Math.ceil(tags.length / pageSize) - 1;
    const render = () => {
      const start = pageIndex * pageSize;
      list.textContent = '';
      page.scrollTop = 0;
      for (const tag of tags.slice(start, start + pageSize)) list.append(make('li', '', tag.label));
      position.textContent = `${start + 1}–${Math.min(start + pageSize, tags.length)} of ${tags.length}`;
      previous.setAttribute('aria-disabled', String(pageIndex === 0));
      next.setAttribute('aria-disabled', String(pageIndex === lastPage));
    };
    previous.addEventListener('click', () => { if (pageIndex > 0) { pageIndex--; render(); } });
    next.addEventListener('click', () => { if (pageIndex < lastPage) { pageIndex++; render(); } });
    render();
    const caption = make('div', 'intro-compact-caption', 'Scroll to explore each page');
    wrapper.append(caption, page, controls);
  }

  field.append(wrapper);
  label.nodeValue = label.nodeValue.replace("I've built in:", 'From my achievements:');
  original.hidden = true;
  return { count: tags.length };
}
