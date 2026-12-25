import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/colonies-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'colonies-guide.html'), 'utf8'), guide, 'published colonies-guide.html must match source');
assert.ok(guide.includes('data-colonies-guide="v1"'), 'colonies guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'colonies guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'colonies guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'colonies guide must use the shared site font stack');
const sectionIds = ['colony-options', 'colonies-rules', 'colonies-scale', 'colonies-glossary'];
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
assert.ok(!beginner.includes('<table'), 'detailed tables must be hidden inside developer details');
for (const option of ['build-colony', 'trade', 'owner-bonus', 'fleet']) {
  assert.ok(beginner.includes('data-colony-option="' + option + '"'), 'colony option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'colonies guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: таблица колоний и разборы</summary>'), 'developer details summary missing');
assert.ok(details.includes('data-table="colonies-reference"'), 'colonies reference table must live in developer details');
assert.equal((details.match(/data-colony="/g) || []).length, 11, 'colonies reference table must list eleven colonies');
for (const id of ['colonies', 'trade', 'turmoil']) {
  assert.ok(guide.includes('id="' + id + '"'), 'inbound anchor must be preserved: ' + id);
}
for (const fact of ['17 M€', '9 M€', '3 энергии', '3 титана', 'Луна', 'Плутон', 'Ганимед', 'Тритон', 'Церера', 'Каллисто', 'Ио', 'Европа', 'Миранда', 'Энцелад', 'Титан', '«Poseidon»', '«Aridor»', '«Polyphemos»', '«PhoboLog»', '«Единства»']) {
  assert.ok(guide.includes(fact), 'colonies fact missing: ' + fact);
}
console.log('Colonies guide checks: OK');