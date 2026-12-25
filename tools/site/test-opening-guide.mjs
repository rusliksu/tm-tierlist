import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/opening-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'opening-guide.html'), 'utf8'), guide, 'published opening-guide.html must match source');
assert.ok(guide.includes('data-opening-guide="v1"'), 'opening guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'opening guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'opening guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'opening guide must use the shared site font stack');
const sectionIds = ['start-options', 'opening-rules', 'opening-scale', 'opening-glossary'];
let previous = -1;
for (const id of sectionIds) {
  const index = guide.indexOf('id="' + id + '"');
  assert.ok(index > previous, 'beginner section order is broken at ' + id);
  previous = index;
}
const devStart = guide.indexOf('<details id="developer-reference"');
assert.ok(devStart > previous, 'detailed calculations must follow beginner sections');
const beginner = guide.slice(0, devStart);
const details = guide.slice(devStart);
assert.ok(!beginner.includes('<table'), 'detailed tables must be hidden inside developer details');
for (const option of ['corporation', 'starting-hand', 'preludes', 'first-turn']) {
  assert.ok(beginner.includes('data-start-option="' + option + '"'), 'start option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'opening guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: таблицы и точные примеры</summary>'), 'developer details summary missing');
assert.ok(details.includes('data-table="opening-budget"'), 'budget table must live in developer details');
for (const fact of ['CrediCor', '57 M€', 'PhoboLog', '23 M€', '10 титана', 'Point Luna', '38 M€', 'Project Eden']) {
  assert.ok(guide.includes(fact), 'opening example fact missing: ' + fact);
}
console.log('Opening guide checks: OK');