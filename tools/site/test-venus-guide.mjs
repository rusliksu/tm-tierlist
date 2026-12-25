import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.join(ROOT, 'apps/tm-site/src/venus-guide.html');
const guide = fs.readFileSync(SOURCE, 'utf8');
assert.equal(fs.readFileSync(path.join(ROOT, 'venus-guide.html'), 'utf8'), guide, 'published venus-guide.html must match source');
assert.ok(guide.includes('data-venus-guide="v1"'), 'venus guide marker missing');
assert.equal((guide.match(/class="cover-art"/g) || []).length, 1, 'venus guide must keep exactly one cover-art');
assert.ok(guide.includes('href="field-guide.css"'), 'venus guide must load field-guide.css');
assert.ok(guide.includes("font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"), 'venus guide must use the shared site font stack');
const sections = ['venus-options', 'venus-rules', 'venus-scale', 'venus-glossary'];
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
for (const option of ['track', 'floaters', 'corps', 'timing', 'wgt']) {
  assert.ok(beginner.includes('data-venus-option="' + option + '"'), 'venus option missing: ' + option);
}
assert.equal((beginner.match(/data-rule="\d+"/g) || []).length, 7, 'venus guide must contain seven rules');
for (const level of ['weak', 'normal', 'strong']) {
  assert.ok(beginner.includes('data-scale-level="' + level + '"'), 'scale level missing: ' + level);
}
for (const label of ['Слабо', 'Нормально', 'Сильно']) {
  assert.ok(beginner.includes('>' + label + '<'), 'scale label missing: ' + label);
}
assert.ok(beginner.includes('data-glossary'), 'glossary must be in beginner part');
assert.ok(details.includes('<summary>Для разработчиков и подробных расчётов: механика Венеры, карты и корпорации</summary>'), 'developer details summary missing');
for (const id of ['mechanics', 'floaters', 'corps', 'cards', 'strategy', 'wgt', 'trap', 'mistakes']) {
  assert.ok(guide.includes('id="' + id + '"'), 'legacy anchor must be preserved: ' + id);
}
for (const fact of ['8%', '16%', '30%', '15 M€', '14 M€', '12%', '50 M€', '47 M€', '42 M€', '48 M€', '18%', '3 M€', '21 M€', '2 M€', '4 M€', '«Dirigibles»', '«Aerial Mappers»', '«Stratospheric Birds»', '«Morning Star Inc.»', '«Aphrodite»', '«Celestic»', '«Stormcraft Incorporated»', '«Venus Governor»', '«Venus Waystation»', '«Venusian Animals»', '«Air-Scrapping Expedition»', '«Titan Air-scrapping»', '«Rotator Impacts»']) {
  assert.ok(guide.includes(fact), 'venus fact missing: ' + fact);
}
console.log('Venus guide checks: OK');