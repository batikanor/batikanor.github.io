// The real fan continues to own the current project, history, links and counts.
export function previewCards(fan, layout) {
  const cards = [...fan.querySelectorAll('.intro-project-window')];
  const help = document.getElementById('intro-project-fan-help');
  if (layout === 'grid') {
    help.textContent = 'Open a project or visit its website.';
    return;
  }
  help.textContent = 'Swipe or use the arrows to switch projects. Open the logo to explore.';
  const nav = document.createElement('div');
  nav.className = 'project-switch';
  const position = document.createElement('span');
  position.setAttribute('role', 'status');
  const selected = () => cards.findIndex(card => card.dataset.front === 'true');
  function move(delta) {
    cards[(selected() + delta + cards.length) % cards.length].querySelector('.intro-project-surface').click();
  }
  function arrow(label, delta) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label + ' project');
    button.textContent = delta < 0 ? '←' : '→';
    button.onclick = () => move(delta);
    return button;
  }
  nav.append(arrow('Previous', -1), position, arrow('Next', 1));
  fan.append(nav);
  function update() {
    const i = selected();
    position.textContent = (i + 1) + ' / ' + cards.length;
    position.setAttribute('aria-label', cards[i].dataset.projectName + ', ' + (i + 1) + ' of ' + cards.length);
  }
  new MutationObserver(update).observe(fan, {subtree: true, attributeFilter: ['data-front']});
  update();

  // A swipe advances just one slide. Preserve vertical scrolling, pinch and native links.
  let start, dragged = false;
  fan.addEventListener('pointerdown', event => {
    event.stopPropagation();
    dragged = false;
    start = event.isPrimary && event.button === 0 ? {x:event.clientX, y:event.clientY} : null;
  }, true);
  fan.addEventListener('pointercancel', () => { start = null; });
  fan.addEventListener('pointerup', event => {
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    start = null;
    dragged = Math.hypot(dx, dy) > 8;
    if (Math.abs(dx) > Math.max(22, Math.abs(dy) * 1.3)) move(dx > 0 ? -1 : 1);
  });
  fan.addEventListener('click', event => {
    if (dragged && event.detail) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}
