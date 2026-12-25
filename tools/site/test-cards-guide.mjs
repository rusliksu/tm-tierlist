import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/cards-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'cards-guide.html'), 'utf8'), guide, 'published cards-guide.html must match source');
assert.ok(guide.includes('data-cards-guide="v1"'), 'cards guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'cards guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'cards guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'cards guide must use the shared site font stack');
const sections = ['cards-options', 'cards-rules', 'cards-scale', 'cards-glossary'];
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
for (const option of ['immediate', 'production', 'discount', 'storage', 'requirements']) {
  assert.ok(beginner.includes('data-cards-option="' + option + '"'), 'card option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'cards guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: примеры карт и таблица</summary>'), 'developer details summary missing');
assert.ok(details.includes('data-table="card-examples"'), 'card examples table must live in details');
assert.equal((details.match(/data-card-example="/g) || []).length, 10, 'examples table must list ten card examples');
for (const fact of ['Спонсоры', '6 M€', '9 M€', 'Офис на Земле', '1 M€', '3 M€', '4 M€', 'Птицы', '10 M€', '13% кислорода', 'Катапульта на Земле', '23 M€', '26 M€', 'Теплицы', 'Экологическая зона', 'Грибок для сверхнизких температур', 'Поедатели реголита', 'Марсианский университет', 'Конференция на Олимпе', 'Медиа-холдинг', 'Аэроторможение']) {
  assert.ok(guide.includes(fact), 'cards fact missing: ' + fact);
}
assert.ok(guide.includes('output/tierlist_projects_ru.html'), 'projects tier list link missing');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/tm-site/site-manifest.json'), 'utf8'));
assert.ok(manifest.root_files.includes('cards-guide.html'), 'cards guide must be in site manifest');
const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
assert.ok(sitemap.includes('https://tm.knightbyte.win/tierlist/cards-guide.html'), 'cards guide must be in sitemap');
const wiki = fs.readFileSync(path.join(ROOT, 'apps/tm-site/src/wiki/index.html'), 'utf8');
assert.ok(wiki.includes('href="../cards-guide.html"'), 'wiki must link cards guide');
console.log('Cards guide checks: OK');