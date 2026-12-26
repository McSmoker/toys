// The play buttons at your seat, as things on the felt: Fold, Call, Raise and the rest lie in front
// of you, under your cards, and you press them by aiming and clicking (or E, or their number key).
// They mirror the 2D table screen's own action bar (#actions, built by ui-poker.js and ui-dice.js),
// which stays in the page out of sight: a press here clicks the button there, so every game's moves,
// labels and amounts come from one place.
import * as THREE from 'three';
import { canvasTex } from './fps-tex.js';

const PX = 0.0036; // metres per canvas pixel
const MAIN_H = 22;
const SMALL_H = 16;
const TILT = 1.0; // leaning back towards you, so they read from the seat
const LOOK = {
	fold: ['#5a1c1c', '#ff9a8a'],
	call: ['#1d3550', '#a6c8ff'],
	'raise-go': ['#6a4a10', '#ffd84a'],
	cheat: ['#4a1040', '#ff9ae0'],
	small: ['#2a2218', '#e8dcc0'],
	other: ['#2a2218', '#f3ece0'],
};

// What the 2D action bar offers right now: [{ el, label, look, small, hk }]. The raise amount, which
// a slider sets there, gets − and + here.
export function readActions() {
	const box = document.getElementById('actions');
	if (!box) return [];
	const usable = (b) => !b.disabled && !b.closest('[hidden]');
	const out = [];
	for (const b of box.querySelectorAll('button')) {
		if (!usable(b)) continue;
		const small = !!b.closest('.presets') || b.classList.contains('small');
		const look = ['cheat', 'fold', 'raise-go', 'call'].find((c) => b.classList.contains(c)) || (small ? 'small' : 'other');
		out.push({ el: b, label: b.textContent.trim(), look, small, hk: b.dataset.hk || '' });
	}
	const num = box.querySelector('input.num');
	if (num && !num.disabled) {
		const min = Number(num.min);
		const max = Number(num.max);
		const step = niceStep((max - min) / 20);
		const nudge = (d) => () => {
			const x = Number(num.value) || min;
			num.value = Math.max(min, Math.min(max, d < 0 ? Math.ceil(x / step) * step - step : Math.floor(x / step) * step + step));
			num.dispatchEvent(new Event('change'));
		};
		out.push({ el: null, press: nudge(-1), label: `− ${step}`, look: 'small', small: true, hk: '', id: 'minus' });
		out.push({ el: null, press: nudge(1), label: `+ ${step}`, look: 'small', small: true, hk: '', id: 'plus' });
	}
	return out;
}

function niceStep(x) {
	if (!(x > 1)) return 1;
	const p = 10 ** Math.floor(Math.log10(x));
	return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= x * 0.7) || 10 * p;
}

// One button on the felt: a flat plaque with its label, its number key in the corner.
class Plaque {
	constructor() {
		this.w = 0;
		this.key = '';
		this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.3, fog: false }));
		this.mesh.renderOrder = 4;
		this.mesh.userData.plaque = this;
		this.tex = null;
		this.press = 0; // the push-down when pressed, counting down
		this.hover = false;
		this.base = new THREE.Vector3();
		this.normal = new THREE.Vector3();
	}

	draw(item) {
		const key = JSON.stringify([item.label, item.look, item.small, item.hk]);
		if (key === this.key) return;
		this.key = key;
		const h = item.small ? SMALL_H : MAIN_H;
		const font = item.small ? 9 : 11;
		const m = document.createElement('canvas').getContext('2d');
		m.font = `bold ${font}px monospace`;
		const badge = item.hk ? 9 : 0; // room for the number key in the corner
		const w = Math.max(item.small ? 30 : 56, Math.ceil(m.measureText(item.label).width) + (item.small ? 10 : 18) + badge * 2);
		const [bg, ink] = LOOK[item.look] || LOOK.other;
		const paint = (g) => {
			// A pixel bevel: light top-left, dark bottom-right, the colour inside.
			g.fillStyle = '#000';
			g.fillRect(1, 0, w - 2, h);
			g.fillRect(0, 1, w, h - 2);
			g.fillStyle = ink;
			g.fillRect(1, 1, w - 2, h - 2);
			g.fillStyle = bg;
			g.fillRect(2, 2, w - 4, h - 4);
			g.fillStyle = '#0006';
			g.fillRect(2, h - 4, w - 4, 2);
			g.font = `bold ${font}px monospace`;
			g.textAlign = 'center';
			g.textBaseline = 'middle';
			g.fillStyle = ink;
			g.fillText(item.label, w / 2, h / 2);
			if (item.hk) {
				g.fillStyle = '#f3ece0';
				g.fillRect(w - 9, 0, 9, 9);
				g.fillStyle = '#241a08';
				g.font = 'bold 8px monospace';
				g.fillText(item.hk, w - 4.5, 5);
			}
		};
		if (this.tex) this.tex.dispose();
		this.tex = canvasTex(w, h, paint, { sharp: true });
		this.mesh.material.map = this.tex;
		this.mesh.material.needsUpdate = true;
		this.w = w * PX;
		this.h = h * PX;
		this.mesh.scale.set(this.w, this.h, 1);
	}
}

export class TableButtons {
	constructor(scene) {
		this.group = new THREE.Group();
		scene.add(this.group);
		this.plaques = [];
		this.items = [];
	}

	// Lay the action bar's buttons out on the felt in front of `viewer`, under your cards: the small
	// ones (amounts) in a row nearer the cards, the moves in a row nearer you. place(a, r) is a point on
	// the felt `r` of the way from the middle towards angle `a` (your seat's).
	sync(items, place, a, viewer) {
		this.items = items;
		while (this.plaques.length < items.length) {
			const p = new Plaque();
			this.plaques.push(p);
			this.group.add(p.mesh);
		}
		this.plaques.forEach((p, k) => {
			p.mesh.visible = k < items.length;
			p.item = items[k] || null;
		});
		if (!items.length || place == null) {
			this.plaques.forEach((p) => (p.mesh.visible = false));
			return;
		}
		const rows = [items.filter((i) => i.small), items.filter((i) => !i.small)];
		const radius = [0.78, 0.92];
		const gap = [0.008, 0.014];
		const order = [...rows[0], ...rows[1]];
		order.forEach((item) => this.plaques[items.indexOf(item)].draw(item));
		rows.forEach((row, r) => {
			if (!row.length) return;
			const mid = place(a, radius[r]);
			const u = mid.clone().sub(viewer).setY(0).normalize();
			const side = new THREE.Vector3(-u.z, 0, u.x);
			const ps = row.map((item) => this.plaques[items.indexOf(item)]);
			const total = ps.reduce((t, p) => t + p.w, 0) + gap[r] * (ps.length - 1);
			let x = -total / 2;
			const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + TILT, Math.atan2(-u.x, -u.z), 0, 'YXZ'));
			for (const p of ps) {
				p.base.copy(mid).addScaledVector(side, x + p.w / 2);
				p.base.y += Math.sin(TILT) * p.h * 0.5 + 0.004;
				p.mesh.quaternion.copy(q);
				p.normal.set(0, 0, 1).applyQuaternion(q);
				x += p.w + gap[r];
			}
		});
	}

	// Which plaque the ray hits, or null.
	hit(ray) {
		const live = this.plaques.filter((p) => p.mesh.visible && p.item);
		const h = ray.intersectObjects(live.map((p) => p.mesh), false)[0];
		return h ? h.object.userData.plaque : null;
	}

	hovered(p) {
		for (const q of this.plaques) q.hover = q === p;
	}

	// Press a plaque, or the plaque of a 2D button pressed with its number key.
	press(p) {
		if (!p || !p.item) return null;
		p.press = 0.15;
		const item = p.item;
		if (item.el) item.el.click();
		else if (item.press) item.press();
		return item;
	}
	flash(el) {
		const p = this.plaques.find((q) => q.item && q.item.el === el);
		if (p) p.press = 0.15;
	}

	update(dt) {
		for (const p of this.plaques) {
			if (!p.mesh.visible) continue;
			p.press = Math.max(0, p.press - dt);
			const down = p.press > 0 ? -0.006 : p.hover ? 0.01 : 0;
			p.mesh.position.copy(p.base).addScaledVector(p.normal, down);
			p.mesh.material.color.setScalar(p.press > 0 ? 0.75 : p.hover ? 1.25 : 1);
		}
	}
}
