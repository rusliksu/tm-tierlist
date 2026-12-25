import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/prelude-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'prelude-guide.html'), 'utf8'), guide, 'published prelude-guide.html must match source');
assert.ok(guide.includes('data-prelude-guide="v1"'), 'prelude guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'prelude guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'prelude guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'prelude guide must use the shared site font stack');
const sectionIds = ['prelude-options', 'prelude-rules', 'prelude-scale', 'prelude-glossary'];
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
assert.ok(!beginner.includes('<table') && !beginner.includes('data-ratings='), 'rating table must be hidden inside developer details');
for (const option of ['money', 'production', 'resources', 'board']) {
  assert.ok(beginner.includes('data-prelude-option="' + option + '"'), 'prelude option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'prelude guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: рейтинг прелюдий и разборы</summary>'), 'developer details summary missing');
assert.ok(details.includes('data-ratings="preludes"'), 'ratings table must live in developer details');
const preludeCount = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/tm-site/tierlist-ratings-manifest.json'), 'utf8')).categories.preludes.count;
assert.equal((details.match(/<tr data-card=/g) || []).length, preludeCount, 'ratings table must keep all prelude rows');
assert.ok(details.includes('guide-ratings.js'), 'ratings updater script must stay connected');
for (const id of ['mechanics', 'tierlist', 'synergies', 'draft', 'mistakes']) {
  assert.ok(guide.includes('id="' + id + '"'), 'legacy anchor must be preserved: ' + id);
}
for (const fact of ['21 M€', '30 M€', '42 M€', 'Проект Эдем', 'Биолаборатория', 'Пойнт Луна', 'Подконтрольный банк', 'ФобоЛог', 'Поставка снабжения', 'ЭкоЛайн', 'Экспериментальный лес', 'Посейдон', 'Ранняя колонизация']) {
  assert.ok(guide.includes(fact), 'prelude guide fact missing: ' + fact);
}
console.log('Prelude guide checks: OK (' + preludeCount + ' preludes)');