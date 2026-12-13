import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { contestsAndActivities } from '../src/data/contestsAndActivities.js';
import { getAchievementTags } from '../src/introFieldTags.js';
import { mountCompactAchievementTags } from '../src/introCompactTags.js';

function element(tagName) {
  return {
    tagName: tagName.toUpperCase(), children: [], childNodes: [], attributes: {}, events: {},
    className: '', hidden: false, disabled: false, value: '', _text: '',
    set textContent(value) { this._text = value; this.children = []; this.childNodes = []; },
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); },
    append(...nodes) { this.children.push(...nodes); this.childNodes.push(...nodes); },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    addEventListener(name, callback) { (this.events[name] ||= []).push(callback); },
    fire(name) { for (const callback of this.events[name] || []) callback({ target: this }); },
    querySelector(selector) {
      const name = selector.slice(1);
      const find = node => {
        for (const child of node.children || []) {
          if ((child.className || '').split(/\s+/).includes(name)) return child;
          const result = find(child);
          if (result) return result;
        }
        return null;
      };
      return find(this);
    },
  };
}
function fixture(study) {
  const field = element('li');
  const original = element('ul');
  original.className = 'intro-sector-list';
  const label = { nodeType: 3, nodeValue: "I've built in:" };
  field.childNodes.push(label);
  field.append(original);
  const document = {
    documentElement: { dataset: { fieldStudy: study } },
    querySelector(selector) { return selector === '.intro-fact-fields' ? field : null; },
    createElement: element,
  };
  return { document, field, label, original };
}
const labels = getAchievementTags(contestsAndActivities).map(tag => tag.label).sort((a, b) => a.localeCompare(b, 'en'));
function mounted(study) {
  const f = fixture(study);
  assert.deepEqual(mountCompactAchievementTags({ document: f.document, projects: contestsAndActivities }), { count: 92 });
  assert.equal(f.original.hidden, true);
  assert.equal(f.label.nodeValue, 'From my achievements:');
  assert.equal(mountCompactAchievementTags({ document: f.document, projects: contestsAndActivities }), null);
  return f.field.querySelector('.intro-compact-tags');
}

test('cloud and index expose each actual tag once in a keyboard-focusable region', () => {
  assert.equal(labels.length, 92);
  for (const study of ['tag-cloud', 'tag-index']) {
    const wrapper = mounted(study);
    const scroll = wrapper.querySelector('.intro-compact-scroll');
    assert.equal(scroll.attributes.tabindex, '0');
    assert.equal(scroll.attributes.role, 'region');
    assert.equal(scroll.attributes['aria-label'], 'Achievement tags, scroll to explore');
    assert.equal(wrapper.querySelector('.intro-compact-caption').textContent, '92 tags · Scroll to explore');
    const list = wrapper.querySelector(study === 'tag-cloud' ? '.intro-compact-cloud' : '.intro-compact-index');
    assert.equal(list.children.length, 92);
    assert.deepEqual(list.children.map(item => study === 'tag-cloud' ? item.textContent : item.querySelector('.intro-compact-name').textContent), labels);
    if (study === 'tag-index') {
      let previous = '';
      for (const [index, item] of list.children.entries()) {
        const letter = labels[index][0].toLocaleUpperCase('en');
        const initial = item.querySelector('.intro-compact-letter');
        assert.equal(initial.textContent, letter !== previous ? letter : '');
        assert.equal(initial.attributes['aria-hidden'], 'true');
        previous = letter;
      }
    }
  }
});

test('art ribbon contains every actual label in a single keyboard-scrollable list', () => {
  const wrapper = mounted('tag-ribbon-art');
  const scroll = wrapper.querySelector('.intro-art-ribbon-scroll');
  assert.equal(scroll.attributes.tabindex, '0');
  assert.equal(scroll.attributes.role, 'region');
  assert.equal(scroll.attributes['aria-label'], 'Achievement tags, scroll to explore');
  const list = wrapper.querySelector('.intro-art-ribbon');
  assert.equal(list.tagName, 'UL');
  const frequencyOrder = getAchievementTags(contestsAndActivities);
  assert.deepEqual(list.children.map(item => item.textContent), frequencyOrder.map(tag => tag.label));
  assert.deepEqual(list.children.map(item => item.className === 'intro-art-ribbon-featured'), frequencyOrder.map(tag => tag.count >= 3));
  assert.equal(wrapper.querySelector('.intro-compact-caption'), null);
});

test('native paging reaches all labels once, clamps endpoints and returns to the first page', () => {
  const wrapper = mounted('tag-pages');
  const page = wrapper.querySelector('.intro-compact-page');
  assert.equal(page.attributes.tabindex, '0');
  assert.equal(page.attributes.role, 'region');
  const list = wrapper.querySelector('.intro-compact-page-list');
  const previous = wrapper.querySelector('.intro-compact-prev');
  const next = wrapper.querySelector('.intro-compact-next');
  const position = wrapper.querySelector('.intro-compact-position');
  assert.equal(position.attributes['aria-live'], 'polite');
  assert.equal(previous.attributes['aria-label'], 'Previous achievement tags');
  assert.equal(next.attributes['aria-label'], 'Next achievement tags');
  assert.equal(position.textContent, '1–6 of 92');
  assert.equal(previous.attributes['aria-disabled'], 'true');
  const visited = [];
  for (;;) {
    assert.ok(list.children.length <= 6);
    visited.push(...list.children.map(item => item.textContent));
    if (next.attributes['aria-disabled'] === 'true') break;
    page.scrollTop = 50;
    next.fire('click');
    assert.equal(page.scrollTop, 0, 'a new page starts at its first tag');
  }
  assert.deepEqual(visited, labels);
  assert.equal(position.textContent, '91–92 of 92');
  next.fire('click');
  assert.equal(position.textContent, '91–92 of 92');
  while (previous.attributes['aria-disabled'] !== 'true') previous.fire('click');
  previous.fire('click');
  assert.equal(position.textContent, '1–6 of 92');
  assert.deepEqual(list.children.map(item => item.textContent), labels.slice(0, 6));
});

test('select and slider stay synchronized with position, dot and accessible value', () => {
  const wrapper = mounted('tag-stars');
  const select = wrapper.querySelector('.intro-compact-select');
  const range = wrapper.querySelector('.intro-compact-range');
  const dots = wrapper.querySelector('.intro-compact-dots');
  const position = wrapper.querySelector('.intro-compact-position');
  const selected = wrapper.querySelector('.intro-compact-current');
  assert.equal(select.attributes['aria-label'], 'Choose achievement tag');
  assert.deepEqual(select.children.map(option => option.textContent), labels);
  assert.equal(range.attributes['aria-label'], 'Browse achievement tags');
  assert.equal(range.min, '0'); assert.equal(range.max, '91'); assert.equal(range.step, '1');
  assert.equal(dots.attributes['aria-hidden'], 'true');
  assert.equal(dots.children.length, 92);
  const check = index => {
    assert.equal(select.value, String(index)); assert.equal(range.value, String(index));
    assert.equal(range.attributes['aria-valuetext'], labels[index]);
    assert.equal(selected.textContent, labels[index], 'long selected labels remain visibly readable');
    assert.equal(position.textContent, `${index + 1}/92`);
    assert.deepEqual(dots.children.flatMap((dot, i) => dot.className === 'is-current' ? [i] : []), [index]);
  };
  check(0);
  select.value = '91'; select.fire('change'); check(91);
  range.value = '46'; range.fire('input'); check(46);
});

test('unselected studies and missing labels leave the original list untouched', () => {
  for (const [study, projects] of [['tags', contestsAndActivities], ['tag-cloud', []], ['tag-index', undefined], ['unknown', contestsAndActivities]]) {
    const f = fixture(study);
    assert.equal(mountCompactAchievementTags({ document: f.document, projects }), null);
    assert.equal(f.original.hidden, false);
    assert.equal(f.label.nodeValue, "I've built in:");
    assert.equal(f.field.querySelector('.intro-compact-tags'), null);
  }
});

test('compact studies activate only on staging or local hosts', () => {
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const script=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  const classify=href => {
    const document={documentElement:{dataset:{},classList:{add(){}}}};
    runInNewContext(script,{URL,location:{href},document});
    return document.documentElement.dataset.fieldStudy;
  };
  for (const study of ['tag-cloud','tag-index','tag-stars','tag-pages','tag-ribbon-art']) {
    assert.equal(classify(`https://staging.batikanor.com/?fields=${study}`),study);
    assert.equal(classify(`http://localhost:5173/?fields=${study}`),study);
    assert.equal(classify(`https://batikanor.com/?fields=${study}`),undefined);
  }
  assert.equal(classify('https://staging.batikanor.com.evil.example/?fields=tag-cloud'),undefined);
});
