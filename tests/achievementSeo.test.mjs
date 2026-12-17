import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {galleryTitleTags} from '../earth-engine/src/galleryRoomRoles.js';
import {
  achievementPages, achievementStyles, escapeHtml, renderAchievementPage, renderNoScriptIndex, renderSitemap, writeAchievementPages
} from '../scripts/achievement-seo.mjs';

test('every achievement has a distinct crawlable production page and sitemap URL', () => {
  const sitemap = renderSitemap();
  assert.equal(achievementPages.length, 33);
  assert.equal(new Set(achievementPages.map(item => item.slug)).size, achievementPages.length);
  assert.equal((sitemap.match(/<loc>/g) || []).length, achievementPages.length + 3);
  assert.match(sitemap, /<loc>https:\/\/batikanor\.com\/cv\/<\/loc>/);
  for (const [index, item] of achievementPages.entries()) {
    const url = `https://batikanor.com/achievements/${item.slug}/`;
    const html = renderAchievementPage(item, index);
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), item.slug);
    assert.ok(html.includes(`<link rel="canonical" href="${url}" />`), item.slug);
    assert.ok(html.includes('name="robots" content="index,follow"'), item.slug);
    assert.ok(html.includes(`/?event=${item.slug}`), item.slug);
    assert.ok(html.includes('application/ld+json'), item.slug);
    assert.ok(html.includes('<h1>'), item.slug);
    assert.ok(html.includes(escapeHtml(item.shortDescription || item.title).slice(0, 35)), item.slug);
    assert.ok(!html.includes('{{gdrive_embed['), item.slug);
    for (const media of item.gdrive_embed ?? []) {
      assert.ok(html.includes(escapeHtml(media.url)), `${item.slug}: missing authored media URL ${media.url}`);
      if (media.abovePhotoCaption) assert.ok(html.includes(escapeHtml(media.abovePhotoCaption)), `${item.slug}: missing authored caption`);
    }
  }
});

test('staging pages stay noindex and never canonicalize to production', () => {
  for (const [index, item] of achievementPages.entries()) {
    const html = renderAchievementPage(item, index, {staging: true});
    assert.ok(html.includes('name="robots" content="noindex,nofollow"'), item.slug);
    assert.ok(html.includes(`href="https://staging.batikanor.com/achievements/${item.slug}/"`), item.slug);
    assert.ok(!html.includes('href="https://batikanor.com/achievements/'), item.slug);
  }
});

test('generated pages use existing media and safe escaped structured data', () => {
  const tesla = achievementPages.find(item => item.slug === 'tesla-gigathon-2026');
  const html = renderAchievementPage(tesla, 0);
  assert.match(html, /src="\/photos\/tesla-gigathon\/tesla-gigathon-2026-first-place-prize\.jpg"/);
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(schema['@type'], 'WebPage');
  assert.equal(schema.name, tesla.title);
  assert.equal(schema.author.name, 'Batıkan Bora Ormancı');
  assert.match(html, /alt="My photo with the 1st place prize"/);
});

test('no-JavaScript map fallback links to every actual achievement without extra copy', () => {
  const fallback = renderNoScriptIndex();
  assert.match(fallback, /<noscript>/);
  assert.match(fallback, /\/cv\//);
  for (const item of achievementPages) {
    assert.ok(fallback.includes(`/achievements/${item.slug}/`), item.slug);
  }
});

test('writes all static pages without needing Next, map JS or external services', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'batikan-achievement-seo-'));
  try {
    await writeAchievementPages(directory, {staging: true});
    const sample = await readFile(join(directory, 'achievements', 'ethrome-2025', 'index.html'), 'utf8');
    const stylesheet = await readFile(join(directory, 'seo', 'achievement.css'), 'utf8');
    assert.match(sample, /noindex,nofollow/);
    assert.match(sample, /3rd Place \(Zama\)/);
    assert.match(stylesheet, /@media\(max-width:650px\)/);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test('standalone reading views include the shared theme and self-hosted font faces', async () => {
  const fonts = await readFile(new URL('../earth-engine/src/portfolioFonts.css', import.meta.url), 'utf8');
  const theme = (await readFile(new URL('../earth-engine/src/portfolioTheme.css', import.meta.url), 'utf8'))
    .replace(/^@import\s+[^;]+;\s*/gm, '');
  const noScript = renderNoScriptIndex();
  for (const stylesheet of [achievementStyles, noScript]) {
    assert.ok(stylesheet.includes(fonts), 'font faces must survive standalone page generation');
    assert.ok(stylesheet.includes(theme), 'reading views must use the shared portfolio theme');
    assert.doesNotMatch(stylesheet, /@import\s/);
    assert.doesNotMatch(stylesheet, /url\(['"]?https?:/);
  }
  for (const [, fontPath] of fonts.matchAll(/url\('([^']+)'\)/g)) {
    assert.ok(fontPath.startsWith('/fonts/'));
    const font = await readFile(new URL(`../earth-engine/public${fontPath}`, import.meta.url));
    assert.ok(font.length > 1000, fontPath);
  }
});

test('the three illustrated achievements include silent, user-started loops on the static reading page', async () => {
  const demos = new Map([['masters-thesis', 'cartpole'], ['draeger-2023', 'monitor'], ['mdsi-bundesliga-2024', 'pass']]);
  for (const [index, item] of achievementPages.entries()) {
    const html = renderAchievementPage(item, index, {staging: true});
    const name = demos.get(item.slug);
    assert.equal((html.match(/<video /g) || []).length, name ? 1 : 0);
    if (!name) continue;
    assert.ok(html.includes('muted controls playsinline loop preload="none"'));
    for (const ext of ['webp','webm','mp4']) {
      const path = '/assets/achievement-motion/' + name + '-v1.' + ext;
      assert.ok(html.includes(path));
      assert.ok((await readFile(new URL('../earth-engine/public' + path, import.meta.url))).length > 1000);
    }
  }
});

test('NASA Space Apps Cottbus links the event, results and first-person account with all ten photos', () => {
  const item = achievementPages.find(page => page.slug === 'nasa-space-apps-cottbus-2026');
  assert.equal(item.importance, 9);
  assert.equal(item.date, '11/14/2026 - 11/15/2026');
  assert.equal(item.mapData.city, 'Cottbus');
  const html = renderAchievementPage(item, achievementPages.indexOf(item), {staging: true});
  assert.match(html, /100\+ registrations and 25\+ teams/);
  assert.ok(html.includes('https://spacecottbus.com/#announcements'));
  assert.ok(html.includes('ugcPost-7528509055158480898-gyrn/'));
  assert.ok(html.includes('Event coverage'));
  for (const url of [
    'https://www.b-tu.de/lausitz-science-park/aktuelles/ansicht/33085-erster-nasa-space-apps-hackathon-in-cottbus-von-studentischen-ideen-zu-unternehmerischen-perspektiven',
    'https://www.b-tu.de/en/lausitz-science-park/news/view/33085-erster-nasa-space-apps-hackathon-in-cottbus-von-studentischen-ideen-zu-unternehmerischen-perspektiven',
    'https://www.linkedin.com/posts/eiz-cottbus_space-apps-nasaspaceapps-activity-7529175235611512832-kwuc',
  ]) {
    assert.equal(item.links.filter(link => link.url === url).length, 1);
    assert.equal(html.split('href="' + url + '"').length, 3, 'story and references both link to ' + url);
  }
  assert.deepEqual(item.gdrive_embed.map(photo => photo.url.split('/').pop()),
    ['stage.jpg', 'concert.jpg', 'watches.jpg', 'group.jpg', 'winners.png', 'awards.jpg', 'auditorium.jpg', 'jury.jpg', 'entrance.jpg', 'watch-modding.png']);
  assert.equal(item.gdrive_embed[3].abovePhotoCaption, 'Organisation team');
  assert.equal(item.gdrive_embed[4].abovePhotoCaption, 'Winning team · JuniorAstroAcademy');
  assert.equal(item.gdrive_embed[5].abovePhotoCaption, 'The jury on stage');
  assert.equal(item.gdrive_embed[9].abovePhotoCaption, 'Modding the prize watches');
  assert.ok(html.includes('I led the organisation'));
  assert.ok(html.includes('14 challenges'));
  assert.ok(!html.includes('our volunteer team'));
  const footage = 'https://www.instagram.com/nasaspaceappscottbus/';
  assert.equal(item.links[0].url, footage);
  for (const url of [footage, '/certificates/space-apps-cottbus-2026/local-lead-acceptance.pdf',
    '/certificates/space-apps-cottbus-2026/stellar-lead.pdf']) {
    assert.equal(html.split('href="' + url + '"').length, 3, 'story and references both link to ' + url);
  }
  for (const photo of item.gdrive_embed) {
    assert.equal(html.split('src="' + photo.url + '"').length, 2, photo.url);
    assert.ok(html.includes(photo.abovePhotoCaption));
  }
});

test('standalone achievement articles link each applicable role to its three events', () => {
  const occasions = {
    Jury: ['nasa-space-apps-cottbus-2026', 'decarbon-days-climathon-2026', 'decarbon-days-climathon-2025'],
    Mentor: ['decarbon-days-climathon-2026', 'nasa-space-apps-zurich-2025', 'decarbon-days-climathon-2025'],
  };
  for (const [index, item] of achievementPages.entries()) {
    const html = renderAchievementPage(item, index);
    for (const [role, slugs] of Object.entries(occasions)) {
      const match = html.match(new RegExp(`<details class="tag-list" name="tag" data-tag="${role}">(.+?)</details>`));
      assert.equal(Boolean(match), slugs.includes(item.slug), item.slug + ' ' + role);
      if (!match) continue;
      assert.ok(match[1].includes(`<summary>${role} <b>3</b></summary>`));
      const links = [...match[1].matchAll(/href="\/achievements\/([^/]+)\/"( aria-current="page")?/g)];
      assert.deepEqual(links.map(link => link[1]), slugs);
      assert.deepEqual(links.filter(link => link[2]).map(link => link[1]), [item.slug]);
      assert.doesNotMatch(html, /<span>(Jury|Mentoring|Mentorship|Mentor)<\/span>/);
    }
  }
});

test('one article tag group links every matching achievement once and omits controls for singletons', () => {
  const tags = achievementPages.map(galleryTitleTags);
  for (const [index, item] of achievementPages.entries()) {
    const page = renderAchievementPage(item, index);
    assert.equal(page.split('<section class="tags" aria-label="Tags">').length - 1, tags[index].length ? 1 : 0);
    assert.doesNotMatch(page, /data-role=|data-topic=|role-list/);
    for (const tag of tags[index]) {
      const label = escapeHtml(tag);
      const expected = achievementPages.filter((_, n) => tags[n].includes(tag)).map(event => event.slug);
      const content = page.split(`data-tag="${label}">`)[1]?.split('</details>')[0];
      if (expected.length === 1) {
        assert.equal(content, undefined);
        assert.ok(page.includes(`<span>${label}</span>`));
        continue;
      }
      assert.ok(content?.includes(`<summary>${label} <b>${expected.length}</b></summary>`), tag);
      const links = [...content.matchAll(/href="\/achievements\/([^/]+)\/"( aria-current="page")?/g)];
      assert.deepEqual(links.map(link => link[1]).sort(), expected.sort(), tag);
      assert.deepEqual(links.filter(link => link[2]).map(link => link[1]), [item.slug]);
    }
  }
});
