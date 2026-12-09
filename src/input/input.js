// Entrada dual: teclat + ratolí (escriptori) i joystick virtual + tocs (mòbil).
// Tot es tradueix a dues coses: moviment {throttle, steer} i accions amb nom.

const KEY_ACTIONS = {
  KeyF: 'fish',
  KeyE: 'port',
  Enter: 'port',
  KeyB: 'cargo',
  Tab: 'cargo',
  KeyH: 'help',
  F1: 'help',
  Escape: 'back',
  KeyR: 'rotate',
  KeyM: 'chart',
  KeyC: 'encyclopedia',
  KeyN: 'sonar',
  KeyQ: 'logbook',
};

export function createInput({ canvas, joystick: joyEls }) {
  const keys = new Set();
  const listeners = new Set();
  let moveEnabled = true;
  const look = { dx: 0, dy: 0, zoom: 0, active: false, lastInteraction: -1e9 };
  const joy = { x: 0, y: 0, id: null };

  const emit = (name, e) => listeners.forEach((fn) => fn(name, e));

  // ---------- Teclat ----------
  window.addEventListener('keydown', (e) => {
    // Dins d'un desplegable del Quadern només escoltem Esc (per tornar)
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.code !== 'Escape') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'F1'].includes(e.code)) e.preventDefault();
    // Al menú i a les pantalles, Espai i Enter fan clic al botó amb el focus: no ho interceptem
    if (e.code === 'Space' && moveEnabled) e.preventDefault();
    keys.add(e.code);
    const action = KEY_ACTIONS[e.code];
    if (action && !e.repeat) emit(action, e);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // ---------- Ratolí i tocs sobre el canvas: càmera ----------
  const pointers = new Map();
  let pinchStart = 0;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
    look.active = true;
    look.lastInteraction = performance.now();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (pointers.size === 1) {
      look.dx += e.clientX - p.x;
      look.dy += e.clientY - p.y;
    } else if (pointers.size === 2) {
      p.x = e.clientX;
      p.y = e.clientY;
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchStart > 0) look.zoom += (pinchStart - d) * 0.05;
      pinchStart = d;
    }
    p.x = e.clientX;
    p.y = e.clientY;
    look.lastInteraction = performance.now();
  });
  const endPointer = (e) => {
    const p = pointers.get(e.pointerId);
    // Un clic curt (sense arrossegar) sobre l'escena: acció «tap» (p. ex. escanejar sota l'aigua)
    if (p && e.type === 'pointerup' && pointers.size === 1 && e.button === 0 &&
      Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 8 && performance.now() - p.t0 < 350) emit('tap', e);
    pointers.delete(e.pointerId);
    if (pointers.size === 0) look.active = false;
    pinchStart = 0;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      look.zoom += Math.sign(e.deltaY) * 1.6;
      look.lastInteraction = performance.now();
    },
    { passive: false },
  );

  // ---------- Joystick virtual (n'hi pot haver més d'un: a la barca i sota l'aigua) ----------
  for (const joystick of [].concat(joyEls || [])) {
    const knob = joystick.querySelector('.joy-knob');
    const setKnob = () => {
      const r = joystick.clientWidth * 0.32;
      knob.style.transform = `translate(calc(-50% + ${joy.x * r}px), calc(-50% + ${joy.y * r}px))`;
    };
    const updateFrom = (e) => {
      const rect = joystick.getBoundingClientRect();
      const r = rect.width * 0.32;
      let x = (e.clientX - (rect.left + rect.width / 2)) / r;
      let y = (e.clientY - (rect.top + rect.height / 2)) / r;
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      joy.x = x;
      joy.y = y;
      setKnob();
    };
    joystick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      joystick.setPointerCapture(e.pointerId);
      joy.id = e.pointerId;
      joystick.classList.add('active');
      updateFrom(e);
    });
    joystick.addEventListener('pointermove', (e) => {
      if (e.pointerId === joy.id) updateFrom(e);
    });
    const release = (e) => {
      if (e.pointerId !== joy.id) return;
      joy.id = null;
      joy.x = 0;
      joy.y = 0;
      joystick.classList.remove('active');
      setKnob();
    };
    joystick.addEventListener('pointerup', release);
    joystick.addEventListener('pointercancel', release);
  }

  // ---------- Botons que es mantenen premuts (Pujar / Baixar sota l'aigua) ----------
  const holds = new Set();
  function bindHold(el, name) {
    const on = (e) => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); holds.add(name); el.classList.add('held'); };
    const off = () => { holds.delete(name); el.classList.remove('held'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  return {
    bindHold,
    /** Vertical sota l'aigua: +1 puja (Espai / botó Pujar), −1 baixa (Shift / botó Baixar). */
    getVertical() {
      if (!moveEnabled) return 0;
      let v = 0;
      if (keys.has('Space') || holds.has('up')) v += 1;
      if (keys.has('ShiftLeft') || keys.has('ShiftRight') || holds.has('down')) v -= 1;
      return v;
    },
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    emit,
    set enabled(v) {
      moveEnabled = v;
      if (!v) { keys.clear(); holds.clear(); }
    },
    get enabled() {
      return moveEnabled;
    },
    /** Moviment combinat de teclat i joystick (zona morta suau al joystick). */
    getMove() {
      if (!moveEnabled) return { throttle: 0, steer: 0 };
      let throttle = 0;
      let steer = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) throttle += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) throttle -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
      const dz = (v) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
      throttle += dz(-joy.y);
      steer += dz(joy.x);
      return { throttle: Math.max(-1, Math.min(1, throttle)), steer: Math.max(-1, Math.min(1, steer)) };
    },
    /** Desplaçament de càmera acumulat des de l'últim fotograma. */
    consumeLook() {
      const out = { dx: look.dx, dy: look.dy, zoom: look.zoom, active: look.active, idleMs: performance.now() - look.lastInteraction };
      look.dx = 0;
      look.dy = 0;
      look.zoom = 0;
      return out;
    },
  };
}
