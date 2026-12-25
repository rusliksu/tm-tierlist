import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {chromium} from 'playwright';

const browser = await chromium.launch({headless: true});
const errors = [];
try {
  const page = await browser.newPage({hasTouch: true});
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const base = process.env.SITE_BASE_URL;
  const {cards} = await (await page.request.get(base + '/wiki/wiki-data.json')).json();
  const chapters = readdirSync(new URL('../../apps/tm-site/src/', import.meta.url))
    .filter(name => name.endsWith('-guide.html') || name === 'crisis-rules.html');
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({width, height: 900});
    await page.goto(base + '/wiki/index.html');
    const links = await page.locator('#guides .guide-link').evaluateAll(nodes => nodes.map(n => n.href));
    assert.deepEqual(links.map(link => new URL(link).pathname.slice(1)).sort(), chapters.sort());
    for (const link of links) {
      await page.goto(link);
      assert.equal(await page.locator('.cover-art').count(), 1);
      const example = page.locator('.position');
      assert.equal(await example.locator('dd').count(), 3, link);
      await example.locator('summary').click();
      assert.ok(await example.locator('details p').isVisible(), link);
      const index = links.indexOf(link);
      const neighbours = await page.locator('.chapter-nav a').evaluateAll(nodes => nodes.map(n => n.href));
      assert.deepEqual(neighbours, [links.at(index - 1), links[(index + 1) % links.length]]);
      const broken = await page.locator('a[href^="#"]').evaluateAll(nodes =>
        nodes.filter(a => !document.getElementById(a.hash.slice(1))).map(a => a.hash));
      assert.deepEqual(broken, [], link);
      const text = await page.locator('body').textContent();
      assert.doesNotMatch(text, /за первое выполнение условия|первый выполнивший условие|за первое, второе и третье место|при покупке карты от 20 M€|Действие карты — бесплатный бонус/i, link);
      if (link.endsWith('/turn-scoring-guide.html')) {
        assert.match(text, /отдельное действие и 8 M€/);
        assert.match(text, /Второе место приносит 2 очка только при трёх и более игроках/);
        assert.match(text, /раз за поколение/);
        assert.match(text, /«Media Group» срабатывает сам/);
        assert.equal(await page.locator('#awards tbody tr').count(), 3);
        assert.doesNotMatch(text, /decisionScore|valueMc|demo-media-group/);
      }
      await page.locator('#developer-reference').evaluateAll(nodes => nodes.forEach(n => n.open = true));
      const scene = page.locator('.game-scene, .neighbours');
      assert.equal(await scene.count(), 1, link);
      const screenshots = scene.locator('img');
      const paired = /\/(maps|colonies|corporations|prelude)-guide\.html$/.test(link);
      assert.equal(await screenshots.count(), paired ? 2 : 1, link);
      await screenshots.evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())));
      assert.ok(await screenshots.evaluateAll(nodes => nodes.every(img =>
        img.alt.trim() && img.clientWidth > 0 && img.clientWidth <= img.parentElement.clientWidth &&
        img.naturalWidth === Number(img.getAttribute('width')) &&
        img.naturalHeight === Number(img.getAttribute('height')))), link);
      assert.ok(await scene.locator('figcaption').isVisible(), link);
      for (const [i, shot] of (await screenshots.all()).entries()) {
        const button = shot.locator('..');
        const viewer = page.getByRole('dialog', {name: 'Просмотр скриншота'});
        const full = viewer.locator('img');
        await button.evaluate(node => node.scrollIntoView({block: 'center', behavior: 'instant'}));
        const top = await page.evaluate(() => scrollY);
        if (width === 1280) {
          await button.focus();
          await page.keyboard.press('Enter');
        } else {
          await shot.tap();
        }
        await full.evaluate(img => img.decode());
        assert.equal(await full.getAttribute('src'), await shot.evaluate(img => img.src));
        const fit = await full.boundingBox();
        assert.ok(fit.width > (await shot.boundingBox()).width && fit.x >= 0 &&
          fit.x + fit.width <= width + 1 && fit.y >= 0 && fit.y + fit.height <= 901, link);
        if (width === 1280) await viewer.getByRole('button', {name: 'Увеличить 2×'}).click();
        else await full.tap();
        assert.ok(Math.abs((await full.boundingBox()).width - 2 * fit.width) < 1, link);
        if (width === 1280) {
          await page.keyboard.press('Escape');
          assert.ok(await button.evaluate(node => node === document.activeElement), link);
        } else {
          await viewer.getByRole('button', {name: 'Вписать в экран'}).tap();
          assert.ok(Math.abs((await full.boundingBox()).width - fit.width) < 1);
          if (i === 1) await viewer.tap({position: {x: 2, y: 80}});
          else await viewer.getByRole('button', {name: 'Закрыть ×'}).tap();
        }
        assert.equal(await viewer.count(), 0, link);
        assert.equal(await page.evaluate(() => scrollY), top, link);
      }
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
