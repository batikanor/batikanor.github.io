import {cp, readFile, readdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Add only to the non-indexable staging tree, after the portfolio overlay.
// The preview is separate from application code, media and the Pages pin.
export async function addDevicePreview(out) {
  const home = await readFile(join(out, 'index.html'), 'utf8');
  if (!home.includes('name="robots" content="noindex,nofollow"') ||
      !home.includes('rel="canonical" href="https://staging.batikanor.com/"')) {
    throw new Error('Review tools require the staging shell');
  }
  const viewer = join(out, 'devices');
  await cp(new URL('./devices/', import.meta.url), viewer, {recursive: true});
  await cp(new URL('./compare.js', import.meta.url), join(viewer, 'compare.js'));
  const shortcut = '<script defer src="/devices/compare.js"></script>';
  async function addToPages(folder) {
    for (const item of await readdir(folder, {withFileTypes: true})) {
      const file = join(folder, item.name);
      if (item.isDirectory() && file !== viewer) await addToPages(file);
      if (!item.isFile() || item.name !== 'index.html') continue;
      const html = await readFile(file, 'utf8');
      if (!html.includes(shortcut)) await writeFile(file, html.replace('</head>', shortcut + '</head>'));
    }
  }
  await addToPages(out);
}
