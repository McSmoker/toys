// Keyboard (whole, or in halves for two) and gamepads, turned into the simulation's buttons. After ../one-shot-brawler.
import { B } from '../sim/core.js';
const K = { left: B.L, right: B.R, up: B.U, down: B.D, weak: B.W, medium: B.M, heavy: B.H, throw: B.T, super: B.S, jump: B.J, dash: B.A };
export const KEYS = {
	all: { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyJ: 'weak', KeyK: 'medium', KeyL: 'heavy', KeyI: 'throw', KeyO: 'super', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash' },
	left: { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyF: 'weak', KeyG: 'medium', KeyH: 'heavy', KeyR: 'throw', KeyT: 'super', Space: 'jump', ShiftLeft: 'dash' },
	right: { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyJ: 'weak', KeyK: 'medium', KeyL: 'heavy', KeyI: 'throw', KeyO: 'super', KeyM: 'jump', ShiftRight: 'dash' },
};
// X Y B weak medium heavy, A jump, RT throw, RB dash, LT or LB super
const PAD = [[14, B.L], [15, B.R], [12, B.U], [13, B.D], [2, B.W], [3, B.M], [1, B.H], [0, B.J], [7, B.T], [5, B.A], [6, B.S], [4, B.S]];
export class Input {
	constructor() {
		this.held = new Set(); this.tap = new Set(); this.onKey = null;
		addEventListener('keydown', (e) => {
			if (e.target instanceof HTMLInputElement) return; // typing a code
			if (e.ctrlKey || e.metaKey || e.altKey) return; if (this.onKey?.(e)) { e.preventDefault(); return; }
			if (KEYS.all[e.code] || KEYS.left[e.code] || KEYS.right[e.code]) e.preventDefault(); if (e.repeat) return; this.held.add(e.code); this.tap.add(e.code);
		});
		addEventListener('keyup', (e) => this.held.delete(e.code)); addEventListener('blur', () => this.held.clear());
	}
	keys(map) { let v = 0; for (const c in KEYS[map]) if (this.held.has(c) || this.tap.has(c)) v |= K[KEYS[map][c]]; return v; }
	pads() { try { return [...navigator.getGamepads()].filter((p) => p && p.connected); } catch { return []; } }
	pad(n) {
		const p = this.pads()[n]; if (!p) return 0; let v = 0; for (const [b, k] of PAD) if (p.buttons[b] && (p.buttons[b].pressed || p.buttons[b].value > 0.4)) v |= k;
		const [x = 0, y = 0] = p.axes; return v | (x < -0.4 ? B.L : x > 0.4 ? B.R : 0) | (y < -0.5 ? B.U : y > 0.5 ? B.D : 0);
	}
	start() { return this.pads().some((p) => p.buttons[9]?.pressed); }
	// Alone, every device plays. For two: no pad splits the keyboard, one pad is player two, two pads are one each.
	read(two) {
		if (!two) return [this.keys('all') | this.pad(0), 0]; const n = this.pads().length;
		return n > 1 ? [this.pad(0) | this.keys('left'), this.pad(1) | this.keys('right')] : n ? [this.keys('all'), this.pad(0)] : [this.keys('left'), this.keys('right')];
	}
	flush() { this.tap.clear(); } // once a tick, so a tap shorter than a tick still counts
}
