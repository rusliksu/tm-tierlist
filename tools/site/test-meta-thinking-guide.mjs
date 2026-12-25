import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/meta-thinking-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'meta-thinking-guide.html'), 'utf8'), guide, 'published meta-thinking-guide.html must match source');
assert.ok(guide.includes('data-meta-thinking-guide="v1"'), 'meta-thinking guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'meta-thinking guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'meta-thinking guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'meta-thinking guide must use the shared site font stack');
const sections = ['thinking-questions', 'meta-rules', 'meta-scale', 'meta-glossary'];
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
assert.ok(!beginner.includes('<table'), 'reference tables must be hidden inside developer details');
for (const option of ['now', 'future', 'opponent', 'ending', 'opportunity']) {
  assert.ok(beginner.includes('data-meta-option="' + option + '"'), 'meta option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'meta-thinking guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: таблицы, чек-лист и полный PDF</summary>'), 'developer details summary missing');
for (const table of ['action-costs', 'tag-synergy', 'traps', 'questions']) {
  assert.ok(details.includes('data-table="' + table + '"'), 'reference table missing from details: ' + table);
}
for (const id of ['model', 'minimum', 'formula', 'draft', 'synergy', 'winning', 'traps', 'checklist', 'questions', 'short', 'full']) {
  assert.ok(guide.includes('id="' + id + '"'), 'legacy anchor must be preserved: ' + id);
}
assert.ok(guide.includes('reports/tm_meta_vk_doc_our_setups_2026-06-01.pdf'), 'full PDF link missing');
for (const fact of ['8 M€', '5 очков', '3 M€', '14 M€', '17 M€', '18 M€', '23 M€', '25 M€', 'Пойнт Луна', 'Офис на Земле', 'Марсианского университета', 'Птиц']) {
  assert.ok(guide.includes(fact), 'meta-thinking fact missing: ' + fact);
}
console.log('Meta-thinking guide checks: OK');