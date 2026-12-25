import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/strategy-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'strategy-guide.html'), 'utf8'), guide, 'published strategy-guide.html must match source');
assert.ok(guide.includes('data-strategy-guide="v1"'), 'strategy guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'strategy guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'strategy guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'strategy guide must use the shared site font stack');
const sectionIds = ['strategy-options', 'strategy-rules', 'strategy-scale', 'strategy-glossary'];
let previous = -1;
for (const id of sectionIds) {
  const index = guide.indexOf('id="' + id + '"');
  assert.ok(index > previous, 'beginner section order is broken at ' + id);
  previous = index;
}
const devStart = guide.indexOf('<details id="developer-reference"');
assert.ok(devStart > previous, 'detailed reference must follow beginner sections');
const beginner = guide.slice(0, devStart);
const details = guide.slice(devStart);
assert.ok(!beginner.includes('<table'), 'reference tables must be hidden inside developer details');
for (const option of ['engine', 'cards', 'board', 'points', 'colonies']) {
  assert.ok(beginner.includes('data-strategy-option="' + option + '"'), 'strategy option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'strategy guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: таблицы и старые разборы</summary>'), 'developer details summary missing');
assert.ok(details.includes('data-table="production"') && details.includes('data-table="standard-projects"'), 'reference tables must live in developer details');
assert.equal((details.match(/data-table="production"[^]*?<\/table>/)?.[0].match(/<tr>/g) || []).length >= 7, true);
for (const id of ['draft', 'milestones', 'standard', 'engine', 'cards', 'scoring', 'multipliers', 'combos', 'gamelength', 'mistakes', 'colonies', 'tiles']) {
  assert.ok(guide.includes('id="' + id + '"'), 'legacy anchor must be preserved: ' + id);
}
for (const fact of ['Спонсоры', '6 M€', 'Офис на Земле', '3 M€', 'Садовод', '8 M€', '23 M€', '31 M€', 'девять океанов', '14% кислорода']) {
  assert.ok(guide.includes(fact), 'strategy guide fact missing: ' + fact);
}
console.log('Strategy guide checks: OK');