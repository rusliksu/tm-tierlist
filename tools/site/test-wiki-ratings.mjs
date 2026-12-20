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
  assert.equal(await details.locator('a').count(), 0);
  for (const name of [withoutReports, withReports]) {
    if (name === withReports) {
      await page.fill('#cardEvidenceSearch', name);
      await page.click('#cardEvidenceOpen');
    }
    assert.equal(await title.textContent(), name);
    assert.deepEqual(await details.locator('.badge').allTextContents(),
      ['Score ' + wiki.cards[name].score, 'Tier ' + wiki.cards[name].tier]);
  }
  assert.deepEqual(errors, []);
  console.log('Wiki search, ratings and deep links passed');
} finally {
  await browser.close();
}
