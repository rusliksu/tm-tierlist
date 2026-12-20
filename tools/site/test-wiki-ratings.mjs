import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const wiki = JSON.parse(readFileSync(new URL('../../wiki/wiki-data.json', import.meta.url), 'utf8'));
const names = Object.keys(wiki.cards);
const withoutReports = names.find(name => !wiki.cardEvidence[name]);
const withReports = wiki.cardEvidenceStats.topCards[0].name;
const browser = await chromium.launch({headless: true});
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const url = process.env.SITE_BASE_URL + '/wiki/index.html?card=';
  await page.goto(url + encodeURIComponent(withoutReports.toUpperCase()));
  const title = page.locator('#cardEvidenceTitle');
  const details = page.locator('#cardEvidenceDetails');
  await page.locator('#cardEvidenceOptions option').first().waitFor({state: 'attached'});
  assert.equal(await page.locator('#cardEvidenceOptions option').count(), names.length);
  assert.equal(await details.locator('.published-guide-card').count(), 0);
  for (const name of [withoutReports, withReports]) {
    if (name === withReports) {
      await page.fill('#cardEvidenceSearch', name);
      await page.click('#cardEvidenceOpen');
    }
    const {nameRu, notesRu} = wiki.cards[name];
    assert.equal(await title.textContent(), nameRu && nameRu !== name ? nameRu + ' · ' + name : name);
    assert.deepEqual(await details.locator('.badge').allTextContents(),
      ['Оценка ' + wiki.cards[name].score, 'Тир ' + wiki.cards[name].tier]);
    assert.deepEqual(await details.locator('.card-notes p').allTextContents(),
      [notesRu.economy, notesRu.reasoning, notesRu.when_to_pick]);
    assert.deepEqual(await details.locator('.links a').evaluateAll(nodes => nodes.map(node => node.getAttribute('href'))),
      ['../output/tierlist_all_ru.html#', '../output/tierlist_all.html#'].map(path => path + encodeURIComponent(name)));
  }
  const search = page.locator('#cardEvidenceSearch');
  for (const query of ['AstroDrill', 'астродрилл']) {
    await search.fill(query);
    await search.press('Enter');
    assert.equal(await title.textContent(), 'Астродрилл · Astrodrill');
    assert.equal(new URL(page.url()).searchParams.get('card'), 'Astrodrill');
    assert.deepEqual(await details.locator('.related a').evaluateAll(nodes =>
      nodes.map(node => new URL(node.href).searchParams.get('card'))), wiki.cards.Astrodrill.relatedCards);
  }
  for (const query of ['Дирижабли', 'constructor', '<img src=x>']) {
    await search.fill(query);
    await search.press('Enter');
    assert.equal(await title.textContent(), query);
    assert.equal(await details.locator('.badge').count(), 0);
  }
  await page.goto(url + encodeURIComponent('Астродрилл'));
  await details.locator('.links a').first().click();
  await page.locator('#modalOverlay.active').waitFor();
  assert.equal(new URL(page.url()).hash, '#Astrodrill');
  assert.ok((await page.locator('#modalContent').innerText()).includes(wiki.cards.Astrodrill.notesRu.reasoning));
  assert.equal(await page.locator('#modalContent .wiki-links a').first().getAttribute('href'),
    '../wiki/index.html?card=Astrodrill#card-evidence');
  assert.deepEqual(errors, []);
  console.log('Wiki search, ratings and deep links passed');
} finally {
  await browser.close();
}
