import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src');
const BASE = 'https://tm.knightbyte.win/tierlist/';
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/tm-site/site-manifest.json'), 'utf8'));
const robots = fs.readFileSync(path.join(SOURCE, 'robots.txt'), 'utf8');
const sitemap = fs.readFileSync(path.join(SOURCE, 'sitemap.xml'), 'utf8');

assert.ok(manifest.root_files.includes('robots.txt'), 'robots.txt must be in site-manifest root_files');
assert.ok(manifest.root_files.includes('sitemap.xml'), 'sitemap.xml must be in site-manifest root_files');
assert.equal(fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8'), robots, 'published robots.txt must match source');
assert.equal(fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8'), sitemap, 'published sitemap.xml must match source');
assert.match(robots, /^User-agent: \*$/m, 'robots.txt must allow crawlers');
assert.match(robots, /^Allow: \/tierlist\/$/m, 'robots.txt must allow /tierlist/');
assert.match(robots, new RegExp('^Sitemap: ' + BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + 'sitemap\\.xml$', 'm'), 'robots.txt must point at tierlist sitemap');
assert.ok(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'));
assert.ok(sitemap.endsWith('</urlset>\n'));
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert.equal(new Set(locs).size, locs.length, 'sitemap URLs must be unique');
const rootPages = manifest.root_files.filter((file) => file.endsWith('.html'));
const outputPages = manifest.output_files.filter((file) => file.endsWith('.html'));
const expectedLocs = new Set([
  ...rootPages.map((file) => file === 'index.html' ? BASE : BASE + file),
  ...outputPages.map((file) => BASE + 'output/' + file)
]);
assert.deepEqual(new Set(locs), expectedLocs, 'sitemap must cover every published HTML page and no phantom page');
for (const loc of locs) {
  assert.ok(loc.startsWith(BASE), 'sitemap URL must stay on the tierlist origin: ' + loc);
  const relative = loc === BASE ? 'index.html' : loc.slice(BASE.length);
  const sourcePath = relative.startsWith('output/')
    ? path.join(SOURCE, 'output', relative.slice('output/'.length))
    : path.join(SOURCE, relative);
  assert.ok(fs.existsSync(sourcePath), 'sitemap page missing from source: ' + relative);
  assert.ok(fs.existsSync(path.join(ROOT, relative)), 'sitemap page missing from publish tree: ' + relative);
}
console.log('Crawl metadata checks: OK (' + locs.length + ' sitemap pages)');