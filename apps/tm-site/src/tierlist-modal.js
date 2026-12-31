// All tier lists navigate through the current filtered order, including deep links.
function setupTierlistNavigation(getVisibleNames, openCard) {
    const overlay = document.getElementById('modalOverlay');
    const content = document.getElementById('modalContent');
    const prev = document.getElementById('modalPrev');
    const next = document.getElementById('modalNext');
    let currentName = null;

    function move(step) {
        const visible = getVisibleNames();
        const index = visible.indexOf(currentName);
        if (index >= 0 && visible[index + step]) openCard(visible[index + step]);
    }

    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    document.addEventListener('keydown', (event) => {
        if (!overlay.classList.contains('active') || event.defaultPrevented ||
            event.altKey || event.ctrlKey || event.metaKey ||
            event.target.closest?.('input, textarea, select, [contenteditable]')) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
    });

    // Handle a swipe once, inside the card only. A drag on the rating slider
    // must not change cards. Ignore multi-touch, cancellation and vertical scroll.
    let start = null;
    content.addEventListener('touchstart', event => {
        start = null;
        if (event.touches.length !== 1 || event.target.closest('input, textarea, select, button, a, [contenteditable]')) return;
        const touch = event.touches[0];
        start = {id: touch.identifier, x: touch.clientX, y: touch.clientY};
    }, {passive: true});
    content.addEventListener('touchcancel', () => { start = null; }, {passive: true});
    content.addEventListener('touchend', event => {
        const origin = start;
        start = null;
        if (!origin || event.touches.length || !overlay.classList.contains('active')) return;
        const touch = event.changedTouches[0];
        if (!touch || origin.id !== touch.identifier) return;
        const dx = touch.clientX - origin.x;
        const dy = touch.clientY - origin.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx > 0 ? -1 : 1);
    }, {passive: true});

    return function show(name, resetScroll = true) {
        currentName = name;
        const visible = getVisibleNames();
        const index = visible.indexOf(name);
        prev.disabled = index <= 0;
        next.disabled = index < 0 || index === visible.length - 1;
        start = null;
        if (resetScroll) content.scrollTop = 0;
    };
}
