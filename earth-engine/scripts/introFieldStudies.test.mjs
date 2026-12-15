import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { contestsAndActivities } from '../src/data/contestsAndActivities.js';
import { getAchievementTags, mountAchievementTags } from '../src/introFieldTags.js';

test('achievement tags reflect the actual project data without omissions or invented labels', () => {
  assert.equal(contestsAndActivities.length, 33);
  const actual = getAchievementTags(contestsAndActivities);
  const sourceLabels = new Set(contestsAndActivities.flatMap(project => project.technologies || []));
  assert.equal(sourceLabels.size, 94);
  assert.equal(actual.length, sourceLabels.size);
  assert.deepEqual(new Set(actual.map(tag => tag.label)), sourceLabels);
  for (const tag of actual) {
    const projectsWithTag = contestsAndActivities.filter(project => (project.technologies || []).includes(tag.label));
    assert.equal(tag.count, projectsWithTag.length, tag.label);
  }
  assert.deepEqual(actual.slice(0, 4), [
    { label: 'AI', count: 13 },
    { label: 'Python', count: 9 },
    { label: 'ReactJS', count: 7 },
    { label: 'Python Flask', count: 5 },
  ]);
});

test('a repeated tag within one project counts once', () => {
  const actual = getAchievementTags([
    { technologies: ['AI', 'AI', 'Python'] },
    { technologies: ['AI'] },
  ]);
  assert.deepEqual(actual.find(tag => tag.label === 'AI'), { label: 'AI', count: 2 });
  assert.deepEqual(actual.find(tag => tag.label === 'Python'), { label: 'Python', count: 1 });
});

function fixture(study = 'tags') {
  const element = tagName => ({
    tagName: tagName.toUpperCase(), children: [], childNodes: [], attributes: {},
    className: '', hidden: false, textContent: '',
    append(...nodes) { this.children.push(...nodes); this.childNodes.push(...nodes); },
    setAttribute(name, value) { this.attributes[name] = value; },
    querySelector(selector) {
      if (!selector.startsWith('.')) return null;
      const name = selector.slice(1);
      const search = node => {
        for (const child of node.children || []) {
          if ((child.className || '').split(/\s+/).includes(name)) return child;
          const found = search(child);
          if (found) return found;
        }
        return null;
      };
      return search(this);
    },
  });
  const field = element('li');
  const original = element('ul');
  original.className = 'intro-sector-list';
  const label = { nodeType: 3, nodeValue: "I've built in:" };
  field.childNodes.push(label);
  field.append(original);
  const doc = {
    documentElement: { dataset: study ? { fieldStudy: study } : {} },
    createElement: element,
    querySelector(selector) { return selector === '.intro-fact-fields' ? field : null; },
  };
  return { doc, field, original, label };
}

test('tag study exposes the real tags in a native expandable list', () => {
  const { doc, field, original, label } = fixture();
  assert.deepEqual(mountAchievementTags({ document: doc, projects: contestsAndActivities }), { count: 94 });
  assert.equal(original.hidden, true);
  assert.equal(label.nodeValue, 'From my achievements:');
  const wrapper = field.querySelector('.intro-field-tags');
  const featured = wrapper.querySelector('.intro-field-tags-featured');
  const details = wrapper.querySelector('.intro-field-tags-all');
  const all = wrapper.querySelector('.intro-field-tags-list');
  assert.equal(featured.tagName, 'UL');
  assert.equal(featured.attributes['aria-label'], 'Common achievement tags');
  assert.equal(featured.children.length, 8);
  assert.deepEqual(featured.children.map(item => item.textContent), getAchievementTags(contestsAndActivities).slice(0, 8).map(tag => tag.label));
  assert.equal(details.tagName, 'DETAILS');
  assert.equal(details.children[0].tagName, 'SUMMARY');
  assert.equal(details.children[0].textContent, 'All 94 achievement tags');
  assert.equal(all.tagName, 'UL');
  assert.equal(all.attributes['aria-label'], 'All achievement tags');
  assert.equal(all.children.length, 94);
  assert.deepEqual(new Set(all.children.map(item => item.textContent)), new Set(contestsAndActivities.flatMap(project => project.technologies || [])));
  assert.equal(mountAchievementTags({ document: doc, projects: contestsAndActivities }), null, 'a second mount does not duplicate the study');
});

test('baseline and unavailable data retain the original list and text', () => {
  for (const study of [null, 'cloud', 'chips', 'index', 'ribbon']) {
    const { doc, field, original, label } = fixture(study);
    assert.equal(mountAchievementTags({ document: doc, projects: contestsAndActivities }), null);
    assert.equal(original.hidden, false);
    assert.equal(label.nodeValue, "I've built in:");
    assert.equal(field.querySelector('.intro-field-tags'), null);
  }
  for (const projects of [undefined, [], [{ technologies: [] }]]) {
    const { doc, field, original, label } = fixture();
    assert.equal(mountAchievementTags({ document: doc, projects }), null);
    assert.equal(original.hidden, false);
    assert.equal(label.nodeValue, "I've built in:");
    assert.equal(field.querySelector('.intro-field-tags'), null);
  }
});

test('the live entry classifier permits studies only on staging or local hosts', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  const classify = href => {
    const document = { documentElement: { dataset: {}, classList: { add() {} } } };
    runInNewContext(script, { URL, location: { href }, document });
    return document.documentElement.dataset.fieldStudy;
  };
  for (const study of ['cloud', 'chips', 'index', 'ribbon', 'tags']) {
    assert.equal(classify(`https://staging.batikanor.com/?fields=${study}`), study);
    assert.equal(classify(`http://localhost:5173/?fields=${study}`), study);
    assert.equal(classify(`https://batikanor.com/?fields=${study}`), undefined);
  }
  for (const href of ['https://staging.batikanor.com/', 'https://staging.batikanor.com/?fields=unknown',
    'https://staging.batikanor.com.evil.example/?fields=tags', 'https://www.batikanor.com/?fields=tags']) {
    assert.equal(classify(href), undefined, href);
  }
});
