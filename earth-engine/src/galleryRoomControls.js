// The stick and jump button own separate pointers so a walk, jump and look
// can all happen at once. The room still owns motion, physics and bounds.
export function createGalleryRoomControls({el, signal, onWalk, onJump, focusStage}) {
  const panel = el('div', 'gallery-room-controls');
  panel.hidden = true;
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Room movement');

  const keyboard = el('div', 'gallery-room-keyboard');
  const directions = el('div', 'gallery-room-directions');
  const actions = el('div', 'gallery-room-actions');
  const look = el('span', 'gallery-room-look');
  look.innerHTML = '<svg aria-hidden="true" viewBox="0 0 32 22"><rect x="10" y="1" width="12" height="20" rx="6"/><path d="M16 5v4M5 8l-3 3 3 3m22-6 3 3-3 3"/></svg>Drag to look';
  actions.append(look);
  keyboard.append(directions, actions);

  const stick = el('div', 'gallery-room-stick');
  stick.setAttribute('role', 'group');
  stick.setAttribute('aria-label', 'Drag to walk');
  const thumb = el('span', 'gallery-room-thumb');
  const axes = {x: 0, z: 0};
  const held = new Set(), physical = new Set(), buttons = new Map(), pointers = new Map();
  const jumpIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11 12 4l7 7M12 5v11M5 20h14"/></svg>';

  function paint(key) {
    for (const button of buttons.get(key) ?? []) {
      button.classList.toggle('is-pressed', physical.has(key) || held.has(key));
    }
  }
  function capture(node, start, stop, move) {
    node.addEventListener('pointerdown', event => {
      if (panel.hidden || event.button !== 0 || pointers.has(node)) return;
      event.preventDefault();
      focusStage();
      pointers.set(node, event.pointerId);
      node.setPointerCapture(event.pointerId);
      start(event);
    }, {signal});
    if (move) node.addEventListener('pointermove', event => {
      if (pointers.get(node) === event.pointerId) move(event);
    }, {signal});
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      node.addEventListener(type, event => {
        if (pointers.get(node) !== event.pointerId) return;
        pointers.delete(node);
        stop();
      }, {signal});
    }
  }
  function keyButton(key, label, parent) {
    const button = el('button', 'gallery-room-key', key === 'space' ? 'Space' : key.toUpperCase());
    button.type = 'button';
    button.dataset.key = key;
    button.setAttribute('aria-label', label);
    button.title = label;
    if (key === 'space') button.innerHTML = jumpIcon + 'Space';
    parent.append(button);
    return button;
  }
  function bindButton(button, key) {
    const trigger = () => key === 'space' ? onJump() : onWalk(key);
    buttons.set(key, [...(buttons.get(key) ?? []), button]);
    capture(button, () => {
      held.add(key);
      paint(key);
      trigger();
    }, () => {
      held.delete(key);
      paint(key);
    });
    // Keyboard and assistive activation have no preceding pointerdown.
    button.addEventListener('click', event => {
      if (!panel.hidden && event.detail === 0) trigger();
    }, {signal});
  }
  for (const [key,label] of [['w','Walk forward'],['a','Move left'],['s','Walk backward'],['d','Move right']]) {
    bindButton(keyButton(key, label, directions), key);
    const arrow = el('button', 'gallery-room-stick-arrow');
    arrow.type = 'button';
    arrow.dataset.key = key;
    arrow.setAttribute('aria-label', label);
    arrow.addEventListener('click', event => {
      if (!panel.hidden && event.detail === 0) onWalk(key);
    }, {signal});
    stick.append(arrow);
  }
  bindButton(keyButton('space', 'Jump', actions), 'space');
  const jump = el('button', 'gallery-room-jump');
  jump.type = 'button';
  jump.setAttribute('aria-label', 'Jump');
  jump.innerHTML = jumpIcon + 'Jump';
  bindButton(jump, 'space');

  function centreStick() {
    axes.x = axes.z = 0;
    thumb.style.transform = '';
    stick.classList.remove('is-pressed');
  }
  function steer(event) {
    const box = stick.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const z = event.clientY - box.top - box.height / 2;
    const distance = Math.hypot(x, z);
    const radius = box.width * .3;
    const scale = Math.min(1, radius / (distance || 1));
    thumb.style.transform = 'translate(' + x * scale + 'px,' + z * scale + 'px)';
    // Remove a small central dead zone, then ramp up to full walking speed.
    const strength = Math.min(1, Math.max(0, (distance / radius - .13) / .87));
    if (strength && !axes.x && !axes.z) onWalk();
    axes.x = strength * x / (distance || 1);
    axes.z = strength * z / (distance || 1);
  }
  capture(stick, event => { stick.classList.add('is-pressed'); steer(event); }, centreStick, steer);
  stick.append(thumb);
  panel.append(keyboard, stick, jump);
  panel.addEventListener('contextmenu', event => event.preventDefault(), {signal});

  function clear() {
    for (const [node, id] of pointers) {
      if (node.hasPointerCapture(id)) node.releasePointerCapture(id);
    }
    pointers.clear();
    held.clear();
    physical.clear();
    centreStick();
    for (const key of buttons.keys()) paint(key);
  }
  return {
    panel, axes, held, clear,
    get walking() { return !!(axes.x || axes.z || held.has('w') || held.has('a') || held.has('s') || held.has('d')); },
    get touching() { return pointers.size > 0; },
    setKey(key, down) {
      if (!buttons.has(key)) return;
      if (down) physical.add(key);
      else physical.delete(key);
      paint(key);
    }
  };
}
