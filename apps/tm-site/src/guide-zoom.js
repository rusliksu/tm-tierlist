(() => {
    const shots = document.querySelectorAll('.game-scene img, .neighbours img');
    if (!shots.length || !window.HTMLDialogElement?.prototype.showModal) return;

    const viewer = document.createElement('dialog');
    viewer.className = 'shot-viewer';
    viewer.setAttribute('aria-label', 'Просмотр скриншота');
    viewer.innerHTML = `
        <div class="shot-controls">
            <button type="button" class="shot-scale">Увеличить 2×</button>
            <button type="button" class="shot-close" autofocus>Закрыть ×</button>
        </div>
        <div class="shot-window" tabindex="0" aria-label="Область просмотра"><img alt="" draggable="false"></div>`;
    document.body.append(viewer);

    const pane = viewer.querySelector('.shot-window');
    const picture = pane.querySelector('img');
    picture.src = shots[0].src;
    const scale = viewer.querySelector('.shot-scale');
    let enlarged = false;
    let ratio;

    function fit() {
        enlarged = false;
        scale.textContent = 'Увеличить 2×';
        picture.style.width = Math.min(pane.clientWidth, pane.clientHeight * ratio) + 'px';
        picture.classList.remove('enlarged');
        pane.scrollTo(0, 0);
    }

    function zoom(event) {
        if (enlarged) return fit();
        const rect = picture.getBoundingClientRect();
        const x = event.target === picture ? event.clientX - rect.left : rect.width / 2;
        const y = event.target === picture ? event.clientY - rect.top : rect.height / 2;
        enlarged = true;
        scale.textContent = 'Вписать в экран';
        picture.classList.add('enlarged');
        picture.style.width = rect.width * 2 + 'px';
        pane.scrollTo(x * 2 - pane.clientWidth / 2, y * 2 - pane.clientHeight / 2);
    }

    scale.addEventListener('click', zoom);
    picture.addEventListener('click', zoom);
    viewer.addEventListener('click', event => {
        if (event.target === pane || event.target === viewer || event.target.closest('.shot-close')) viewer.close();
    });
    window.addEventListener('resize', () => {
        if (viewer.open) fit();
    });

    for (const shot of shots) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'shot-open';
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-label', 'Увеличить скриншот. ' + shot.alt);
        shot.replaceWith(button);
        button.append(shot);
        button.addEventListener('click', () => {
            picture.src = shot.currentSrc || shot.src;
            picture.alt = shot.alt;
            ratio = Number(shot.getAttribute('width')) / Number(shot.getAttribute('height'));
            viewer.showModal();
            fit();
        });
    }
})();
