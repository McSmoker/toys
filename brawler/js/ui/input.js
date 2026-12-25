// Keyboard (whole, or split down the middle for two), gamepads and touch, all turned into the same thirteen buttons.
import { B } from '../sim/core.js';
export const ACTIONS = ['left', 'right', 'up', 'down', 'light', 'heavy', 'jump', 'grab', 'dodge', 'special', 'block', 'super', 'start'];
export const ACTNAME = { left: 'Left', right: 'Right', up: 'Up', down: 'Down', light: 'Light', heavy: 'Heavy', jump: 'Jump', grab: 'Grab', dodge: 'Dodge', special: 'Special', block: 'Block', super: 'Super', start: 'Menu' };
const BIT = { left: B.L, right: B.R, up: B.U, down: B.D, light: B.light, heavy: B.heavy, jump: B.jump, grab: B.grab, dodge: B.dodge, special: B.special, block: B.block, super: B.super, start: B.start };
export const DEFAULTS = {
	solo: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyJ', heavy: 'KeyK', jump: 'Space', grab: 'KeyL', dodge: 'ShiftLeft', special: 'KeyI', block: 'KeyU', super: 'KeyO', start: 'Enter' },
	left: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyF', heavy: 'KeyG', jump: 'Space', grab: 'KeyH', dodge: 'ShiftLeft', special: 'KeyR', block: 'KeyE', super: 'KeyT', start: 'Digit1' },
	right: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', light: 'KeyJ', heavy: 'KeyK', jump: 'KeyM', grab: 'KeyL', dodge: 'KeyN', special: 'KeyI', block: 'KeyU', super: 'KeyO', start: 'Enter' },
	pad: { left: 'b14', right: 'b15', up: 'b12', down: 'b13', light: 'b2', heavy: 'b3', jump: 'b0', grab: 'b1', dodge: 'b5', special: 'b7', block: 'b4', super: 'b6', start: 'b9' } };
export const LAYOUT = { solo: 'Keyboard', left: 'Keyboard, left half', right: 'Keyboard, right half', pad: 'Gamepad' };
const PADN = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'LS', 'RS', '↑', '↓', '←', '→'];
const NICE = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'R Shift', ControlLeft: 'Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', Enter: 'Enter', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", Backspace: 'Bksp', Tab: 'Tab' };
const ARROWS = [['ArrowLeft', B.L], ['ArrowRight', B.R], ['ArrowUp', B.U], ['ArrowDown', B.D]];

export class Input {
	constructor(binds) {
		this.binds = structuredClone(DEFAULTS); for (const k in binds || {}) if (this.binds[k]) Object.assign(this.binds[k], binds[k]);
		this.held = new Set(); this.tap = new Map(); this.touch = 0; this.touchTap = 0; this.touchOn = false; this.last = 'solo'; this.map = null; this.on = true; this.capture = null;
		navigator.keyboard?.getLayoutMap?.().then((m) => (this.map = m)).catch(() => {});
		addEventListener('keydown', (e) => {
			if (this.capture) { e.preventDefault(); if (e.repeat) return; const c = this.capture; this.capture = null; c(e.code === 'Escape' ? null : e.code); return; }
			if (!this.on || e.ctrlKey || e.metaKey || e.target.matches?.('input,select,textarea')) return; if (this.used(e.code)) e.preventDefault(); if (e.repeat) return; this.held.add(e.code); this.tap.set(e.code, 2); this.last = 'solo'; });
		addEventListener('keyup', (e) => this.held.delete(e.code)); addEventListener('blur', () => { this.held.clear(); this.touch = 0; });
	}
	used(c) { if (['Tab', 'F5', 'F11', 'F12', 'Escape'].includes(c)) return false; return c.startsWith('Arrow') || ['solo', 'left', 'right'].some((k) => ACTIONS.some((a) => this.binds[k][a] === c)); }
	down(c) { return this.held.has(c) || this.tap.has(c); }
	keys(layout) { let v = 0; const m = this.binds[layout]; for (const a of ACTIONS) if (this.down(m[a])) v |= BIT[a]; if (layout === 'solo') for (const [c, b] of ARROWS) if (this.down(c)) v |= b; return v; }
	pads() { try { return [...navigator.getGamepads()].filter(Boolean); } catch { return []; } }
	pad(n) { const p = this.pads()[n]; if (!p) return 0; const m = this.binds.pad, on = (c) => { const b = p.buttons[+c.slice(1)]; return b && (b.pressed || b.value > 0.4); }; let v = 0; for (const a of ACTIONS) if (on(m[a])) v |= BIT[a]; if (p.axes[0] < -0.4) v |= B.L; if (p.axes[0] > 0.4) v |= B.R; if (p.axes[1] < -0.45) v |= B.U; if (p.axes[1] > 0.45) v |= B.D; if (v) this.last = 'pad'; return v; }
	fingers() { const v = this.touch | this.touchTap; this.touchTap = 0; return v; }
	// dev: all, solo, left, right, pad0..3
	read(dev) { if (!this.on) return 0; if (dev === 'all') return this.keys('solo') | this.pad(0) | this.fingers(); if (dev.startsWith('pad')) return this.pad(+dev.slice(3)); return this.keys(dev); }
	flush() { for (const [k, n] of this.tap) if (n <= 1) this.tap.delete(k); else this.tap.set(k, n - 1); } // once a tick: a tap shorter than a tick still counts
	name(code) { if (/^b\d+$/.test(code)) return PADN[+code.slice(1)] || code; if (NICE[code]) return NICE[code]; const k = this.map?.get(code); return k ? k.toUpperCase() : code.replace(/^(Key|Digit|Numpad)/, ''); }
	label(dev, a) { const l = dev === 'all' ? (this.touchOn ? null : this.last === 'pad' && this.pads().length ? 'pad' : 'solo') : dev.startsWith('pad') ? 'pad' : dev; if (!l) return ACTNAME[a]; return this.name(this.binds[l][a]); }
	waitPad(f) { const p0 = this.pads().map((p) => p.buttons.map((b) => b.pressed)), id = setInterval(() => { for (const [n, p] of this.pads().entries()) for (const [i, b] of p.buttons.entries()) if (b.pressed && !p0[n]?.[i]) { clearInterval(id); return f('b' + i); } }, 30); return () => clearInterval(id); }
}
// Thumb controls: a stick on the left, buttons on the right.
export function touchPad(input, root) {
	const box = document.createElement('div'); box.className = 'touch'; const stick = document.createElement('div'); stick.className = 'stick'; const nub = document.createElement('i'); stick.append(nub); box.append(stick); let dir = 0, btn = 0, sid = null; const sync = () => (input.touch = dir | btn);
	const move = (e) => { const r = stick.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5, d = Math.hypot(x, y), k = d > 0.42 ? 0.42 / d : 1; nub.style.transform = `translate(${x * k * r.width}px,${y * k * r.height}px)`; dir = d < 0.12 ? 0 : (x < -0.13 ? B.L : x > 0.13 ? B.R : 0) | (y < -0.15 ? B.U : y > 0.15 ? B.D : 0); sync(); };
	stick.onpointerdown = (e) => { sid = e.pointerId; try { stick.setPointerCapture(sid); } catch { /* fine without */ } move(e); }; stick.onpointermove = (e) => { if (e.pointerId === sid) move(e); }; stick.onpointerup = stick.onpointercancel = () => { sid = null; dir = 0; nub.style.transform = ''; sync(); };
	for (const a of ['light', 'heavy', 'grab', 'jump', 'dodge', 'special', 'block', 'super', 'start']) { const b = document.createElement('button'); b.className = 'tb tb-' + a; b.textContent = ACTNAME[a]; b.onpointerdown = (e) => { e.preventDefault(); if (a === 'start') { input.onStart?.(); return; } try { b.setPointerCapture(e.pointerId); } catch { /* fine without */ } btn |= BIT[a]; input.touchTap |= BIT[a]; b.classList.add('on'); sync(); }; b.onpointerup = b.onpointercancel = () => { btn &= ~BIT[a]; b.classList.remove('on'); sync(); }; box.append(b); }
	root.append(box); return box;
}
