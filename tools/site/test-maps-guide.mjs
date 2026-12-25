import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/maps-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'maps-guide.html'), 'utf8'), guide, 'published maps-guide.html must match source');
assert.ok(guide.includes('data-maps-guide="v1"'), 'maps guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'maps guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'maps guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'maps guide must use the shared site font stack');
const sections = ['map-options', 'map-rules', 'map-scale', 'map-glossary'];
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
for (const option of ['tharsis', 'hellas', 'elysium', 'placement']) {
  assert.ok(beginner.includes('data-map-option="' + option + '"'), 'map option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'maps guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: достижения, награды и разборы по полям</summary>'), 'developer details summary missing');
for (const table of ['tharsis-achievements', 'hellas-achievements', 'elysium-achievements']) {
  assert.ok(details.includes('data-table="' + table + '"'), 'field achievements table missing from details: ' + table);
}
for (const id of ['tharsis', 'hellas', 'elysium', 'placement', 'corps']) {
  assert.ok(guide.includes('id="' + id + '"'), 'legacy anchor must be preserved: ' + id);
}
for (const fact of ['Фарсида', 'Эллада', 'Элизий', 'Терраформатор', 'Мэр', 'Садовод', 'Строитель', 'Планировщик', 'Универсал по меткам', 'Тактик', 'Полярник', 'Энергетик', 'Поселенец окраин', 'Универсал', 'Специалист', 'Эколог', 'Магнат', 'Легенда', '8 M€', '6 M€', '2 M€', '4 M€', '25 M€', '3 M€', '1 M€', '9 M€', '5 M€']) {
  assert.ok(guide.includes(fact), 'maps fact missing: ' + fact);
}
console.log('Maps guide checks: OK');