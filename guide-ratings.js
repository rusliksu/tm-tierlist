// The wiki and the catalogs share a single ratings snapshot.
async function showGuideRatings(table) {
    const body = table.tBodies[0];
    const response = await fetch('wiki/wiki-data.json');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const {cards} = await response.json();
    const rows = [...body.rows];
    for (const row of rows) {
        const card = cards[row.dataset.card];
        if (card) row.cells[1].textContent = card.tier + ' · ' + card.score;
    }
    const score = row => cards[row.dataset.card]?.score ?? -1;
    body.append(...rows.sort((a, b) => score(b) - score(a)));
}

for (const table of document.querySelectorAll('table[data-ratings]')) {
    showGuideRatings(table).catch(() => {
        table.createCaption().textContent = 'Не удалось загрузить оценки. Откройте карту по ссылке в таблице.';
    });
}
