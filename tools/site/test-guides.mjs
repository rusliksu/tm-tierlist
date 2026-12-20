import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser = await chromium.launch({headless: true});
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const base = process.env.SITE_BASE_URL;
  const {cards} = await (await page.request.get(base + '/wiki/wiki-data.json')).json();
  for (const width of [1280, 390]) {
    await page.setViewportSize({width, height: 900});
    await page.goto(base + '/wiki/index.html');
    const links = await page.locator('#guides .guide-link').evaluateAll(nodes => nodes.map(n => n.href));
    assert.equal(new Set(links).size, 12);
    for (const link of links) {
      await page.goto(link);
      assert.equal(await page.locator('.cover-art').count(), 1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      assert.equal(overflow, false, link + ' overflows at ' + width);
      const table = page.locator('table[data-ratings]');
      if (!await table.count()) continue;
      await page.waitForFunction(() => document.querySelector('[data-card] td:nth-child(2)').textContent !== '—');
      const rows = await table.locator('tbody tr').evaluateAll(nodes =>
        nodes.map(n => [n.dataset.card, n.cells[1].textContent]));
      const type = (await table.getAttribute('data-ratings')).slice(0, -1);
      const expected = Object.keys(cards).filter(name => cards[name].type === type);
      assert.deepEqual(rows.map(([name]) => name).sort(), expected.sort());
      for (const [name, rating] of rows) {
        assert.equal(rating, cards[name].tier + ' · ' + cards[name].score);
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log('Illustrated guides and live wiki ratings on desktop and mobile passed');
} finally {
  await browser.close();
}
