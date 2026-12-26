import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/delta-project-guide.html');
const MIRROR = path.join(ROOT, 'delta-project-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');

assert.equal(fs.readFileSync(MIRROR, 'utf8'), guide, 'published delta-project-guide.html must match source');
assert.ok(guide.includes('data-delta-project-guide="v1"'), 'delta-project guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) ?? []).length, 1, 'delta-project guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'delta-project guide must load field-guide.css');
assert.ok(guide.includes('src="guide-zoom.js"'), 'delta-project guide must load guide-zoom.js');
assert.ok(guide.includes('src="sentry-client.js"'), 'delta-project guide must keep sentry-client.js');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'delta-project guide must use the shared site font stack');
assert.match(guide, /Покорение Марса · 15 \/ 15/, 'chapter number is stale');
assert.doesNotMatch(guide, /Покорение Марса · 12 \/ 12/, 'old chapter number is still present');

const sections = ['delta-options', 'delta-rules', 'delta-scale', 'delta-glossary'];
let previous = -1;
for (const id of sections) {
  const index = guide.indexOf('id="' + id + '"');
  assert.ok(index > previous, 'beginner section order is broken at ' + id);
  previous = index;
}

const devStart = guide.indexOf('<details id="developer-reference"');
assert.ok(devStart > previous, 'detailed reference must follow beginner sections');
const devEnd = guide.indexOf('</details>', devStart);
assert.ok(devEnd > devStart, 'developer reference must be closed');
const beginner = guide.slice(0, devStart);
const details = guide.slice(devStart, devEnd + '</details>'.length);

assert.ok(!beginner.includes('<table'), 'track table must be hidden inside developer details');
assert.ok(details.includes('<table>') && details.includes('<th>Требуемая метка</th>'), 'track table must be in developer details');
assert.deepEqual(
  [...beginner.matchAll(/data-delta-option="([^"]+)"/g)].map(match => match[1]),
  ['movement', 'requirements', 'stops', 'timing', 'endgame'],
  'delta guide must keep all five decision cards in order',
);
for (const [level, label] of [['weak', 'Слабо'], ['normal', 'Нормально'], ['strong', 'Сильно']]) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
const glossary = beginner.slice(beginner.indexOf('<dl class="glossary"'), beginner.indexOf('</dl>', beginner.indexOf('<dl class="glossary"')) + '</dl>'.length);
assert.deepEqual(
  [...glossary.matchAll(/<dt>([^<]+)<\/dt>/g)].map(match => match[1]),
  ['Дельта', 'Маркер', 'Шкала «Дельта»', 'Метка (tag)', 'Универсальная метка', 'Энергия', 'Производство', 'Клетка (остановка)', 'Повтор действия', 'Метка растения', 'Животное', 'Очки в конце партии'],
  'glossary must keep all twelve terms in order',
);
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: шкала, остановки, памятка и правила «Дельты»</summary>'), 'developer details summary missing');

const rules = [...beginner.matchAll(/<li class="rule-card" data-rule="(\d+)">[\s\S]*?<\/li>/g)];
assert.deepEqual(rules.map(match => Number(match[1])), [1, 2, 3, 4, 5, 6, 7], 'delta guide must contain seven numbered rules');
for (const [index, rule] of rules.entries()) {
  assert.match(rule[0], /class="rule-example"/, 'rule ' + (index + 1) + ' must have an example');
}
assert.equal((beginner.match(/class="rule-example"/g) ?? []).length, 7, 'delta guide must contain seven examples');

for (const id of ['overview', 'visual', 'rules', 'track', 'meta', 'timing', 'synergy', 'sources']) {
  assert.ok(details.includes('id="' + id + '"'), 'legacy anchor must be inside developer details: ' + id);
  assert.ok(!beginner.includes('id="' + id + '"'), 'legacy anchor leaked into beginner part: ' + id);
}
assert.ok(guide.includes('id="next"'), 'closing advice section missing');

const expectedRows = [
  [0, 'Нет', 'Старт'],
  [1, 'Строительство', '2 стали или 2 растения'],
  [2, 'Энергия', 'Увеличьте производство энергии или тепла на 1'],
  [3, 'Земля', 'Увеличьте денежное производство на 2'],
  [4, 'Космос', 'Увеличьте производство титана на 1'],
  [5, 'Наука', 'Посмотрите четыре карты и оставьте до двух, остальные сбросьте'],
  [6, 'Растение', 'Получите по растению за каждую свою метку растения'],
  [7, 'Микроб', 'Повторите уже использованное в этом поколении действие карты, если можете выполнить его снова'],
  [8, 'Юпитер', 'Получите постоянную метку Юпитера'],
  [9, 'Животное', 'Добавьте двух животных на подходящую карту'],
  [10, 'Нет', '2 очка в конце партии, если маркер остался здесь'],
  [11, 'Нет', '5 очков в конце партии'],
];
const rows = [...details.matchAll(/<tr><td>(\d+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)]
  .map(match => [Number(match[1]), match[2], match[3]]);
assert.deepEqual(rows, expectedRows, 'track table rows, tags or rewards do not match the rules');

assert.equal((beginner.match(/class="position"/g) ?? []).length, 1, 'game situation example missing');
const positionStart = beginner.indexOf('<aside class="position"');
const positionEnd = beginner.indexOf('</aside>', positionStart);
assert.ok(positionStart >= 0 && positionEnd > positionStart, 'game situation must be closed');
const position = beginner.slice(positionStart, positionEnd + '</aside>'.length);
assert.equal((position.match(/<dd>/g) ?? []).length, 3, 'game situation must show three values');
assert.ok(position.includes('<details><summary>Разобрать ход</summary>'), 'game situation explanation must be collapsible');
assert.ok(position.includes('images/guides/delta.png'), 'game situation illustration missing');
assert.ok(position.includes('width="928" height="296"'), 'game situation image dimensions changed');
assert.ok(position.includes('<figcaption>'), 'game situation illustration must have a caption');
assert.match(guide, /<nav class="chapter-nav"[\s\S]*?href="pathfinders-guide\.html"[\s\S]*?href="opening-guide\.html"[\s\S]*?<\/nav>/, 'chapter navigation is incomplete');

const beginnerImages = [...beginner.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(match => match[1]);
const detailImages = [...details.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(beginnerImages, ['images/guides/delta.png']);
assert.deepEqual(detailImages, [
  'images/delta-project/delta-project-explainer.png',
  'images/delta-project/delta-project-board-live.png',
]);
for (const asset of [...beginnerImages, ...detailImages]) {
  assert.ok(fs.existsSync(path.join(ROOT, asset)), 'missing image asset: ' + asset);
}
assert.ok(guide.includes('href="https://terraformingmars.nl/delta-project/"'), 'original rules source link missing');
assert.ok(guide.includes('href="https://github.com/terraforming-mars/terraforming-mars/wiki/Delta-Project"'), 'network rules source link missing');
assert.ok(guide.includes('href="colonies-guide.html#trade"'), 'trade advice link missing');
assert.ok(guide.includes('href="wiki/index.html#guides"'), 'all-guides link missing');

const plain = beginner
  .replace(/<style[\s\S]*?<\/style>/gi, '')
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/\s+/g, ' ');
const allPlain = guide
  .replace(/<style[\s\S]*?<\/style>/gi, '')
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/\s+/g, ' ');

assert.match(allPlain, /открытому чемпионату Нидерландов 2026 года/);
assert.match(plain, /Каждая универсальная метка заменяет одну недостающую/);
assert.doesNotMatch(allPlain, /недостающую планетарную метку/);
assert.doesNotMatch(plain, /На каждой клетке указана метка/);
assert.match(plain, /Обычно раз в поколение вы можете выполнить действие Delta Project/);
assert.match(plain, /Каждый шаг вперёд стоит одну энергию/);
assert.match(plain, /прыжке через несколько клеток/);
assert.match(allPlain, /На общей шкале у каждого свой маркер|общей шкалой и личными маркерами игроков/);
assert.match(plain, /Значки на шкале — требования, а не награды/);
assert.match(plain, /На каждой из клеток 10 и 11 есть одно место/);
assert.match(plain, /Если 10 занята, с 9 можно пройти на свободную 11 за две энергии/);
assert.match(plain, /итог меняется с двух очков на пять/);
assert.match(plain, /после первого использования действия за 2 энергии оставьте ещё 3.*повтор/s);
assert.match(plain, /5 растений и две метки растений.*3 растения.*8/s);
assert.match(plain, /в последнем поколении.*действий уже не останется/s);
assert.match(plain, /в начале партии.*В следующем поколении будет чем оплатить шаг/s);
assert.match(plain, /карту Delta Project/);
assert.match(plain, /«Дельта» — любительское дополнение/);
assert.match(allPlain, /Epsilon Dample/);
assert.match(allPlain, /Delta Works/);
assert.match(allPlain, /«Power Plant»/);
assert.match(allPlain, /Ганимед/);
assert.match(allPlain, /Порядок меток и наград/);
assert.match(allPlain, /Сверху указаны метки, в центре стоят маркеры игроков/);

assert.doesNotMatch(guide, /<\/strong>[^\s<]/, 'text after </strong> must start with a space');

console.log('Delta-project guide checks: OK');