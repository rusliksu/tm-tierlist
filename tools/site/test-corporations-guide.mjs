import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/corporations-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'corporations-guide.html'), 'utf8'), guide, 'published corporations-guide.html must match source');
assert.ok(guide.includes('data-corporations-guide="v1"'), 'corporations guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'corporations guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'corporations guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'corporations guide must use the shared site font stack');
const sections = ['corporation-options', 'corporation-rules', 'corporation-scale', 'corporation-glossary'];
let previous = -1;
for (const id of sections) {
  const index = guide.indexOf('id="' + id + '"');
  assert.ok(index > previous, 'beginner section order is broken at ' + id);
  previous = index;
}
const devStart = guide.indexOf('<details id="developer-reference"');
assert.ok(devStart > previous, 'detailed reference must follow beginner sections');
const beginner = guide.slice(0, devStart);
const details = guide.slice(devStart);
assert.ok(!beginner.includes('<table'), 'examples table must be hidden inside developer details');
for (const option of ['money', 'resources', 'tags', 'colonies', 'production']) {
  assert.ok(beginner.includes('data-corporation-option="' + option + '"'), 'corporation option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'corporations guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: примеры корпораций и таблица</summary>'), 'developer details summary missing');
assert.ok(details.includes('data-table="corporation-examples"'), 'corporation examples table must live in details');
assert.equal((details.match(/data-corp="/g) || []).length, 9, 'examples table must list nine corporations');
for (const fact of ['57 M€', '23 M€', '10 титана', '38 M€', '45 M€', '40 M€', '48 M€', '42 M€', '30 M€', '50 M€', 'КредиКор', 'ФобоЛог', 'Пойнт Луна', 'Посейдон', 'Аридор', 'Торгейт', 'Гелион', 'Гильдия Горняков', 'Полифемос']) {
  assert.ok(guide.includes(fact), 'corporations fact missing: ' + fact);
}
assert.ok(guide.includes('output/tierlist_corporations_ru.html'), 'corporation tier list link missing');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/tm-site/site-manifest.json'), 'utf8'));
assert.ok(manifest.root_files.includes('corporations-guide.html'), 'corporations guide must be in site manifest');
const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
assert.ok(sitemap.includes('https://tm.knightbyte.win/tierlist/corporations-guide.html'), 'corporations guide must be in sitemap');
const wiki = fs.readFileSync(path.join(ROOT, 'apps/tm-site/src/wiki/index.html'), 'utf8');
assert.ok(wiki.includes('href="../corporations-guide.html"'), 'wiki must link corporations guide');
console.log('Corporations guide checks: OK');