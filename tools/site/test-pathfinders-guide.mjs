import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/pathfinders-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'pathfinders-guide.html'), 'utf8'), guide, 'published pathfinders-guide.html must match source');
assert.ok(guide.includes('data-pathfinders-guide="v1"'), 'pathfinders guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'pathfinders guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'pathfinders guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'pathfinders guide must use the shared site font stack');
const sections = ['pathfinders-options', 'pathfinders-rules', 'pathfinders-scale', 'pathfinders-glossary'];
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
assert.ok(!beginner.includes('<table'), 'reward tables must be hidden inside developer details');
assert.ok(details.includes('<table>') && details.includes('<th>Шкала</th>'), 'reward table must be in developer details');
assert.equal((details.match(/<tr><td>/g) || []).length, 31, 'reward table must contain all 31 rows');
for (const option of ['planet-tracks', 'shared-payouts', 'corps', 'preludes-tags', 'endgame']) {
  assert.ok(beginner.includes('data-pathfinders-option="' + option + '"'), 'pathfinders option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'pathfinders guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: все шкалы, награды, корпорации, прелюдии и данные</summary>'), 'developer details summary missing');
for (const id of ['tracks', 'priorities', 'corps', 'preludes', 'tags', 'data', 'wgt', 'mistakes']) {
  assert.ok(guide.includes('id="' + id + '"'), 'legacy anchor must be preserved: ' + id);
}
for (const fact of ['Земля', 'Марс', 'Юпитер', 'Венера', 'Луна', '40 M€', 'шаг 3', 'Растение', 'Лес', '3 M€', '6 M€', 'Марс Мэтс', 'Марс Директ', 'Хабитат Марте', 'Стиларис', 'Полярис', 'Мобильная база Гагарин', 'Рингком', 'Эмбиент', 'Робин Хаулингс', 'Био-Сол', 'Одиссей', 'Подготовка экипажа', 'Венера вперёд!', 'Опытные марсиане', 'Дизайн-компания', 'Обзорная миссия', 'Аурорай', 'СолБанк', 'Коллегиум Коперник', '16 M€', 'Лунная дорога', 'Лунная шахта', 'Универсальная метка', 'Лидер по меткам']) {
  assert.ok(guide.includes(fact), 'pathfinders fact missing: ' + fact);
}
console.log('Pathfinders guide checks: OK');