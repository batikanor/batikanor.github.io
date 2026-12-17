import test from 'node:test';
import {portfolioUrl} from '../src/portfolioRoute.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {shouldShowIntro} from '../src/introGate.js';

test('only the plain homepage waits for an explicit Enter', () => {
  for (const href of [
    'https://batikanor.com/',
    'https://batikanor.com/index.html',
    'https://staging.batikanor.com/?intro=1',
    'https://staging.batikanor.com/?intro=2',
    'https://batikanor.com/?utm_source=friend'
  ]) assert.equal(shouldShowIntro(href), true, href);

  for (const href of [
    'https://batikanor.com/?event=decarbon-days-climathon-2025',
    'https://batikanor.com/?event=unknown',
    'https://batikanor.com/?view=world',
    'https://batikanor.com/?view=list',
    'https://batikanor.com/?view=cv&download=cv',
    'https://batikanor.com/#tesla-gigathon-2026',
    'https://batikanor.com/cv/',
    'https://batikanor.com/projects/#some-project'
  ]) assert.equal(shouldShowIntro(href), false, href);
});

test('the introduction preserves the facts and offers achievements and live projects', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const intro = html.split('<section id="intro-screen"')[1].split('<div id="app">')[0];
  for (const removed of ['PREVIEW LAYOUT', 'Editorial', 'data-intro-variant',
    'intro-brand-dot', 'PORTFOLIO</span>', 'INTRODUCTION</span>', 'ABOUT MY WORK',
    'intro-fact-index', 'Explore the achievements on the map.']) {
    assert.ok(!intro.includes(removed), `${removed} should not appear in the introduction`);
  }
  for (const required of ['competitions where', 'I’ve won prizes', 'served on a jury', 'mentored teams', 'Software', 'Tooling',
    'Space tech', 'Biotech', 'Energy', 'Finance', 'AI', 'Full-stack developer',
    'German M&amp;A boutique where we handle', '€30M–€300M',
    'https://pava.eu/en/pava-partners-takes-off/', 'entrepreneur', 'data-role-summary', '100<span>+</span>']) {
    assert.ok(intro.includes(required), `${required} should appear in the introduction`);
  }
  assert.match(intro, /<ul class="intro-facts-list">/);
  assert.match(intro, /<ul class="intro-sector-list">/);
  assert.match(intro, /<span class="intro-enter-label">Explore achievements<\/span>/);
  assert.match(intro, /id="intro-achievements-map"[^>]*role="region"[^>]*aria-label="[^"]+"/);
  assert.ok(intro.indexOf('id="intro-achievements-map"')<intro.indexOf('id="intro-enter"'),
    'the achievement globe sits immediately above the exploration controls');
  assert.match(intro, /id="intro-live-projects"[^>]*href="\/\?view=live-projects"/);
  assert.ok(intro.includes('Explore live projects'));
  assert.match(intro, /id="intro-fallback-link"[^>]*href="\/projects\/"/);
  assert.ok(!intro.includes('view=list'), 'recovery uses the existing authored projects page');
});

test('the homepage groups all three product descriptions between decorative braces before the fields', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const field = html.split('<li class="intro-fact-fields"')[1].split('<ul class="intro-sector-list">')[0];
  assert.ok(field.includes('I’ve built') && field.includes('products and services in:'));
  assert.equal(field.match(/<svg aria-hidden="true" class="phrase-brace"/g)?.length, 2);
  const claims = [...field.matchAll(/<strong class="claim [^"]+">(.+?)<\/strong>/g)];
  assert.deepEqual(claims.map(match => match[1].replace(/<[^>]+>/g, '')), [
    'customer facing', 'competition winning', 'third-party validated',
  ]);
});

test('cold entry cannot accept a click before its bootstrap handler is ready', async () => {
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/<button\b[^>]*id="intro-enter"[^>]*\bdisabled(?:\s|>)/);
  const listeners=new Map(),label={textContent:'Enter'};
  const enter={disabled:true,hidden:false,querySelector:()=>label,focus(){},
    addEventListener:(name,handler)=>listeners.set(name,handler)};
  const nodes={'intro-enter':enter,'intro-screen':{},app:{},'intro-fallback-link':{},
    'intro-load-status':{textContent:'',classList:{remove(){}}}};
  const history={state:null,replaceState(state){this.state=state;},pushState(state,title,url){this.state=state;this.url=url;}};
  const context={portfolioUrl,document:{getElementById:id=>nodes[id],documentElement:{classList:{add(){}}}},
    history,location:{href:'https://staging.batikanor.com/'},requestAnimationFrame:callback=>callback()};
  const source=readFileSync(new URL('../src/intro.js',import.meta.url),'utf8')
    .replace(/^import[^\n]+\n/gm,'').replace(/^export /gm,'');
  runInNewContext(source,context);
  const entered=context.waitForIntroEntry();
  assert.equal(enter.disabled,false);
  assert.equal(typeof listeners.get('click'),'function');
  assert.equal(nodes.app.inert,true);
  assert.equal(history.state.earthIntroVisible,true);
  listeners.get('click')();
  assert.equal(JSON.stringify(await entered),'{}','ordinary entry makes no project selection');
  assert.equal(enter.disabled,true);
  assert.equal(label.textContent,'Opening…');
  assert.equal(history.state.earthIntroVisible,false);
  // Activation requests entry; only a useful map frame finishes the intro.
  assert.equal(nodes['intro-screen'].hidden,false);
});

test('a map selection shares the explicit entry gate and cannot replace an already chosen project',async()=>{
  const listeners=new Map(),label={textContent:'Explore achievements'};
  const enter={disabled:true,hidden:false,querySelector:()=>label,focus(){},
    addEventListener:(name,handler)=>listeners.set(name,handler)};
  const nodes={'intro-enter':enter,'intro-screen':{},app:{},'intro-fallback-link':{},
    'intro-load-status':{textContent:'',classList:{remove(){}}}};
  const history={state:{utm_source:'friend'},replaceState(state){this.state=state;},pushState(state,title,url){this.state=state;this.url=url;}};
  const context={portfolioUrl,document:{getElementById:id=>nodes[id],documentElement:{classList:{add(){}}}},
    history,location:{href:'https://staging.batikanor.com/'},requestAnimationFrame:callback=>callback()};
  const source=readFileSync(new URL('../src/intro.js',import.meta.url),'utf8')
    .replace(/^import[^\n]+\n/gm,'').replace(/^export /gm,'');
  runInNewContext(source,context);
  assert.equal(context.requestIntroEntry({eventSlug:'tesla-gigathon-2026'}),false,
    'a marker cannot activate before the introduction gate exists');
  const entered=context.waitForIntroEntry({destination:'gallery'});
  assert.equal(context.requestIntroEntry({eventSlug:'tesla-gigathon-2026'}),true);
  assert.equal(JSON.stringify(await entered),'{"eventSlug":"tesla-gigathon-2026"}');
  assert.equal(context.requestIntroEntry({eventSlug:'decarbon-days-climathon-2026'}),false);
  listeners.get('click')();
  assert.equal(enter.disabled,true);assert.equal(label.textContent,'Opening…');
  assert.equal(nodes['intro-load-status'].textContent,'Opening the gallery…');
  assert.equal(history.state.earthIntroVisible,false);assert.equal(history.state.utm_source,'friend');
  assert.equal(nodes['intro-screen'].hidden,false,'the selected room still owns the readiness gate');
});

test('degree logos link to the corresponding graduation and thesis achievements', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const header = html.split('<div class="intro-identity">')[1].split('<div class="pf-role">')[0];
  assert.ok(header.includes('id="intro-name"'));
  assert.ok(!header.includes('intro-degrees'));
  const panelEnd = html.split('</footer>')[1].split('<aside class="award-prints"')[0];
  const degrees = panelEnd.split('<div class="intro-degrees"')[1].split('</div>')[0];
  assert.equal(html.match(/class="intro-degrees"/g)?.length, 1);
  const mark = school => readFileSync(new URL(`../src/education/${school}.svg`, import.meta.url), 'utf8');
  assert.match(mark('tdu'), /#53565A/);
  assert.match(mark('tdu'), /#0096B4/);
  assert.match(mark('tum'), /#3070B3/);
  const links = [...degrees.matchAll(/<a href="([^"]+)" aria-label="([^"]+)"[^>]*>\s*(\w+)\s*<img [^>]*alt="([^"]+)"/g)];
  assert.deepEqual(links.map(([, href, , degree, logo]) => [href, degree, logo]), [
    ['/?event=tgu-perfect-gpa', 'BSc', 'TDU'],
    ['/?event=masters-thesis', 'MSc', 'TUM'],
  ]);
  assert.match(links[0][2], /Computer Engineering at Turkish-German University/);
  assert.match(links[1][2], /Informatics at the Technical University of Munich/);
});

test('the numbers intro leads to the newest of four distinct roles and seven linked prints', async () => {
  const {roleAppearances} = await import('../src/galleryRoomRoles.js');
  const roles = roleAppearances();
  assert.equal(roles.length, 4);
  assert.equal(roles[0].slug, 'nasa-space-apps-cottbus-2026');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /data-role-summary href="\/\?event=nasa-space-apps-cottbus-2026"/);
  assert.ok(html.includes('<strong>Currently:</strong> I orchestrate agents'));
  assert.ok(html.includes('aria-controls="intro-full-name" aria-expanded="false"'));
  assert.ok(html.includes('<span id="intro-full-name">Batıkan Bora Ormancı</span>'));
  const eventsLink = html.split('data-events-summary')[1].split('</a>')[0];
  assert.ok(eventsLink.includes('href="/?event=nasa-space-apps-cottbus-2026"'));
  assert.ok(eventsLink.includes('participants at various') && eventsLink.includes('events I’ve organised'));
  assert.doesNotMatch(eventsLink, /participants at NASA/);
  const aside = html.split('<aside class="award-prints"')[1].split('</aside>')[0];
  const events = [...aside.matchAll(/<a href="\/\?event=([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(events, ['salzburg-tourism-2024','ethmunich-2023','tesla-gigathon-2026','music-ai-osaka-2025',
    'nasa-space-apps-cottbus-2026','zurich-climathon-2024&amp;panel=media-2','tgu-perfect-gpa']);
  assert.ok(aside.includes('Awarded CHF 7,000 <br>by the City of Zurich') && aside.includes('First graduate with a perfect CGPA'));
  assert.ok(aside.includes('/photos/space-apps-cottbus-2026/group.jpg'));
  assert.equal(aside.match(/1st place<\/b>/g).length, 3);
  const munich = aside.split('href="/?event=ethmunich-2023"')[1].split('</a>')[0];
  const context = 'Munich’s first major Ethereum hackathon';
  assert.ok(munich.includes('aria-label="ETHMunich 2023 · 1st place · ' + context + ' · Read the story"'));
  assert.ok(munich.replace(/\s+/g, ' ').includes('<span>ETHMunich</span> <b>1st place</b> <small>' + context + '</small>'));
  assert.match(aside, /<span>Tourism Technology Festival<\/span>\s*<b>1st place<\/b>/);
  assert.match(aside, /<span>Turkish-German University<\/span>/);
  assert.ok(aside.includes('public university founded by Türkiye and Germany'));
  const locations = [...aside.matchAll(/<button class="award-city" type="button" aria-controls="intro-achievements-map"[^>]*>([^<]+)<\/button>/g)];
  assert.deepEqual(locations.map(m => m[1]), ['Salzburg', 'Munich', 'Berlin', 'Nara', 'Cottbus', 'Zurich', 'Istanbul']);
  const stories = [...aside.matchAll(/<a href="\/\?event=([^"&]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(stories.length, events.length);
  for (const [,slug,body] of stories) {
    const year = slug === 'tgu-perfect-gpa' ? '2022' : slug.slice(-4);
    assert.ok(body.trimStart().startsWith(`<time datetime="${year}">${year}</time>`));
    assert.doesNotMatch(body, /<button/, 'The map button must be separate from the achievement link');
    assert.doesNotMatch(body, /[’']\d{2}/);
    assert.equal(body.match(/class="award-face face-[a-z-]+" aria-hidden="true"/g)?.length, 1,
      'Each new award print needs a hover arc positioned for its photo');
  }
  const osaka = aside.split('<div class="award-osaka">')[1].split('</div>')[0];
  const [story, song] = osaka.split('</a>');
  assert.ok(story.includes('href="/?event=music-ai-osaka-2025"'));
  assert.ok(song.includes('href="https://www.youtube.com/watch?v=miomuSGoPzI"'));
  assert.ok(song.includes('Takeo Ischi') && song.includes('Chicken Attack'));
  assert.ok(aside.includes('Winner (Open Source)') && aside.includes('Host &amp; Local Lead'));
});
