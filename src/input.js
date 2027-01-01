// Keyboard, mouse camera, gamepad and touch, merged into one snapshot per frame.

export class Input {
  constructor(surface, { onPause, onMute, onTune }) {
    this.keys = new Set();
    this.tapped = new Set(); // keys pressed since the sim last ran, however briefly
    this.look = { x: 0, y: 0 };
    this.touch = { x: 0, y: 0, jump: false, flop: false, ding: false, reset: false };
    this.padWas = {};
    this.onPause = onPause;

    addEventListener('keydown', (e) => {
      if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return;
      if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) onPause();
      if (!e.repeat && e.code === 'KeyM') onMute();
      if (!e.repeat && e.code === 'KeyT') onTune();
      this.keys.add(e.code);
      if (!e.repeat) this.tapped.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    let drag = null;
    surface.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; surface.setPointerCapture(e.pointerId); });
    surface.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      this.look.x += (e.clientX - drag.x) * 0.006;
      this.look.y += (e.clientY - drag.y) * 0.004;
      drag = { id: drag.id, x: e.clientX, y: e.clientY };
    });
    for (const type of ['pointerup', 'pointercancel']) surface.addEventListener(type, () => { drag = null; });
    this.bindTouch();
  }

  bindTouch() {
    const pad = document.getElementById('touch');
    if (!pad) return;
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
    const stick = pad.querySelector('.stick'), knob = stick.querySelector('i');
    let id = null;
    const move = (e) => {
      const r = stick.getBoundingClientRect();
      let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
      const l = Math.max(1, Math.hypot(x, y));
      x /= l; y /= l;
      Object.assign(this.touch, { x, y: -y });
      knob.style.transform = `translate(${x * 36}px, ${y * 36}px)`;
    };
    const end = () => { id = null; this.touch.x = this.touch.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerdown', (e) => { id = e.pointerId; stick.setPointerCapture(id); move(e); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    for (const button of pad.querySelectorAll('[data-k]')) {
      const set = (v) => (e) => { e.preventDefault(); this.touch[button.dataset.k] = v; };
      button.addEventListener('pointerdown', set(true));
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, set(false));
    }
  }

  /** @returns sim input, with movement rotated into world space by the camera yaw. */
  read(yaw) {
    const k = (...codes) => codes.some((c) => this.keys.has(c) || this.tapped.has(c));
    let x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0) + this.touch.x;
    let y = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0) + this.touch.y;
    let jump = k('Space') || this.touch.jump;
    let flop = k('KeyC', 'ShiftLeft', 'ShiftRight') || this.touch.flop;
    let ding = k('KeyE', 'KeyF') || this.touch.ding;
    let reset = k('KeyR') || this.touch.reset;

    let pad;
    // Sandboxed frames can refuse the Gamepad API by throwing.
    try { pad = navigator.getGamepads?.().find((p) => p); } catch { pad = null; }
    if (pad) {
      const dead = (v) => (Math.abs(v) > 0.18 ? v : 0);
      x += dead(pad.axes[0]);
      y -= dead(pad.axes[1]);
      this.look.x += dead(pad.axes[2] ?? 0) * 0.04;
      this.look.y += dead(pad.axes[3] ?? 0) * 0.025;
      jump ||= pad.buttons[0]?.pressed;
      flop ||= pad.buttons[1]?.pressed;
      ding ||= pad.buttons[2]?.pressed;
      reset ||= pad.buttons[3]?.pressed;
      const start = pad.buttons[9]?.pressed;
      if (start && !this.padWas.start) this.onPause();
      this.padWas.start = start;
    }

    const len = Math.max(1, Math.hypot(x, y));
    x /= len; y /= len;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    // side: which way a flop should curve, as seen by the player.
    return { mx: x * c - y * s, mz: -x * s - y * c, side: x < -0.3 ? -1 : 1, jump, flop, ding, reset };
  }

  /** Call once the sim has seen the latest snapshot. */
  consume() { this.tapped.clear(); }

  takeLook() {
    const l = this.look;
    this.look = { x: 0, y: 0 };
    return l;
  }
}
