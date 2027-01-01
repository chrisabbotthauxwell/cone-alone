// Keyboard, mouse camera, gamepad and touch, merged into one snapshot per frame.
import { LOOK } from './render/look.js';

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
      // Some browsers also deliver the Escape that freed the mouse: do not unpause with it.
      const echo = e.code === 'Escape' && performance.now() - this.lockLost < 300;
      if (!e.repeat && !echo && (e.code === 'Escape' || e.code === 'KeyP')) onPause();
      if (!e.repeat && e.code === 'KeyM') onMute();
      if (!e.repeat && e.code === 'KeyT') onTune();
      this.keys.add(e.code);
      if (!e.repeat) this.tapped.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    this.surface = surface;
    this.looking = false; // true while moving the mouse should turn the camera
    this.wantLock = false;
    this.releasing = false;
    this.lockLost = 0;

    // The mouse turns the camera with no button held. Pointer lock, where the page
    // allows it, keeps the cursor from running into the edge of the screen.
    let drag = null;
    const turn = (dx, dy, kx, ky) => { this.look.x += dx * kx; this.look.y += dy * ky; };
    const cap = (v) => Math.max(-200, Math.min(200, v || 0)); // some browsers jump on locking
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        if (this.looking || drag) turn(cap(e.movementX), cap(e.movementY), 0.0026 * LOOK.mouse, 0.002 * LOOK.mouse);
      } else if (drag && drag.id === e.pointerId) {
        turn(e.clientX - drag.x, e.clientY - drag.y, 0.006, 0.004);
        drag = { id: drag.id, x: e.clientX, y: e.clientY };
      }
    });
    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && this.looking) { this.lock(); return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      surface.setPointerCapture(e.pointerId);
    });
    for (const type of ['pointerup', 'pointercancel']) surface.addEventListener(type, () => { drag = null; });
    // Escape frees a locked mouse without telling the page, so treat that as pause.
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === surface) {
        // Granted late, after a menu had already opened: hand the cursor straight back.
        if (!this.wantLock) this.unlock();
        return;
      }
      if (!this.releasing) { this.lockLost = performance.now(); onPause(true); }
      this.releasing = false;
    });
    this.bindTouch();
  }

  /** Needs a click or key press behind it; refusals are fine, the mouse still turns the camera. */
  lock() {
    if (document.body.classList.contains('touch')) return;
    this.wantLock = true;
    if (document.pointerLockElement === this.surface) return;
    try { this.surface.requestPointerLock?.()?.catch?.(() => {}); } catch { /* sandboxed frame */ }
  }

  unlock() {
    this.wantLock = false;
    if (document.pointerLockElement !== this.surface) return;
    this.releasing = true;
    document.exitPointerLock();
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
