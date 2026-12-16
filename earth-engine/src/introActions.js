// The native labels remain the accessible names and the no-SVG fallback.
// A wide invisible stroke follows each caption so the entire arc is tappable.
function mountCurvedActions(panel) {
  if (!panel || !window.ResizeObserver || !window.SVGTextContentElement) return;
  const map = panel.querySelector('#intro-achievements-map');
  const controls = [...panel.querySelectorAll('.intro-enter')];
  const arcs = controls.map(action => {
    const key = 'curve-' + action.id;
    const caption = action.querySelector('span');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'orbit-label');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `
      <path id="${key}" fill="none"/>
      <path class="orbit-track"/>
      <text text-anchor="middle"><textPath href="#${key}"></textPath></text>
      <g><circle class="orbit-dot" r="13"/><path d="M-5 5 L5 -5 M-3 -5 H5 V3" stroke="#253033"
        stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
      <path class="orbit-hit"/>`;
    action.append(svg);
    const [curve, track, text, arrow, hit] = svg.children;
    return {action, caption, curve, track, text, arrow, hit};
  });

  function draw() {
    frame = 0;
    for (const {action, caption, curve, track, text, arrow, hit} of arcs) {
      const width = action.clientWidth;
      if (!width) continue;
      const globe = action.id !== 'intro-live-projects' && map.clientWidth > 0;
      // Use the shallow projects arc when no globe is available.
      const radius = globe ? map.clientWidth * .41 + 34 : width * 1.72;
      const cx = width / 2;
      const cy = globe ? -map.clientWidth / 2 + (document.documentElement.dataset.cards ? 0 : 18) : 43 - radius;
      const half = globe ? Math.min(width * .47, 150) : width * .447;
      const at = (r, d) => [cx + r * Math.sin(d / radius), cy + r * Math.cos(d / radius)];
      const arc = r => 'M' + at(r, -half) + ' A' + r + ',' + r + ' 0 0 0 ' + at(r, half);
      curve.setAttribute('d', arc(radius));
      track.setAttribute('d', arc(radius - 23));
      hit.setAttribute('d', arc(radius - 6));
      const label = text.firstElementChild;
      label.setAttribute('startOffset', half - 18);
      label.textContent = caption.textContent;
      arrow.setAttribute('transform', 'translate(' + at(radius - 6, text.getComputedTextLength() / 2 + 8) + ')');
    }
  }

  let frame = 0;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const sizes = new ResizeObserver(schedule);
  const changes = new MutationObserver(schedule);
  sizes.observe(map);
  for (const {action, caption} of arcs) {
    sizes.observe(action);
    changes.observe(caption, {childList: true});
  }
  panel.classList.add('curved-actions');
  draw();
  document.fonts?.ready.then(schedule);
  // A page restored from the back/forward cache keeps its original controls.
  function dispose(event) {
    if (event.persisted) return;
    sizes.disconnect();
    changes.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('pagehide', dispose);
  }
  window.addEventListener('pagehide', dispose);
}

if (typeof document !== 'undefined') mountCurvedActions(document.querySelector('.intro-exploration[data-curves]'));
