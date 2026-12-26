// What lies on the felt of the table you sit at or watch, in first person: the cards (dealt from the
// dealer, flipped at the showdown, swept away when folded; your own stay, greyed out), the chip stacks (bets slide into the pot,
// the pot slides to the winner), the dealer button and, at Street Dice, two dice that roll across the
// table. Read from the same view the 2D table screens draw (ui-poker.js, ui-dice.js).
import * as THREE from 'three';
import * as T from './fps-tex.js';
import { SPOTS, WHEEL, SPIN_MS, colourOf } from './bankgames.js';
import { wheelStatus } from './ui-casino.js';

const CARD_W = 0.1;
const CARD_H = (CARD_W * 31) / 23;
const CHIP_W = 0.06;
const CHIP_H = (CHIP_W * 7) / 16;
const CHIP_STEP = (CHIP_W * 3) / 16;
const BOARD = { size: 1.7, gap: 1.85, tilt: 0.95 }; // Hold'em's shared cards and the blackjack dealer's: × a card, and how far they stand up
const SHOWN = { size: 1.35, tilt: 0.8 }; // other players' cards once you may read them
const DIE = 0.05;
const DENOMS = [[1000, 'k'], [500, 'p'], [100, 'b'], [25, 'g'], [5, 'r'], [1, 'w']];
const ease = (t) => t * t * (3 - 2 * t);

// ---------- chips ----------

function breakdown(amount) {
	let left = Math.max(0, Math.floor(amount));
	const out = [];
	for (const [d, c] of DENOMS) {
		const n = Math.floor(left / d);
		left -= n * d;
		if (n) out.push([c, Math.min(n, 10)]);
	}
	return out.slice(0, 5);
}

const chipMats = new Map();
const chipMat = (c, grimy) => {
	const k = c + (grimy ? 'g' : '');
	if (!chipMats.has(k)) chipMats.set(k, new THREE.SpriteMaterial({ map: T.chip(c), alphaTest: 0.5, color: grimy ? 0x9a9a70 : 0xffffff }));
	return chipMats.get(k);
};

// A pile of pixel chips worth `amount`, a column per colour, standing on the felt. New chips drop in.
export class ChipStack {
	constructor() {
		this.group = new THREE.Group();
		this.amount = 0;
		this.counts = {};
		this.drops = [];
		this.grimy = false;
	}

	set(amount, { grimy = false, drop = true } = {}) {
		if (amount === this.amount && grimy === this.grimy) return;
		const old = this.counts;
		this.amount = amount;
		this.grimy = grimy;
		this.counts = {};
		this.group.clear();
		const cols = breakdown(amount);
		cols.forEach(([c, n], k) => {
			const before = drop ? old[c] ?? 0 : n;
			this.counts[c] = n;
			for (let j = 0; j < n; j++) {
				const s = new THREE.Sprite(chipMat(c, grimy));
				s.center.set(0.5, 0);
				s.scale.set(CHIP_W, CHIP_H, 1);
				s.userData.col = k - (cols.length - 1) / 2;
				s.userData.y = j * CHIP_STEP;
				if (j >= before) s.userData.drop = { t: -(j - before) * 0.045 };
				this.group.add(s);
			}
		});
		this.place(this.right || new THREE.Vector3(1, 0, 0));
	}

	// Columns side by side along `right` (the viewer's right, so they don't hide each other).
	place(right) {
		this.right = right;
		for (const s of this.group.children) {
			s.position.set(right.x * s.userData.col * (CHIP_W + 0.006), s.userData.y, right.z * s.userData.col * (CHIP_W + 0.006));
		}
	}

	update(dt) {
		for (const s of this.group.children) {
			const d = s.userData.drop;
			if (!d) continue;
			d.t += dt;
			const t = Math.min(1, Math.max(0, d.t / 0.25));
			s.visible = d.t >= 0;
			s.position.y = s.userData.y + (1 - t * t) * 0.15;
			if (t >= 1) delete s.userData.drop;
		}
	}
}

// ---------- cards ----------

const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H);
const backMat = () => new THREE.MeshLambertMaterial({ map: T.card(null), alphaTest: 0.5 });

class Card {
	constructor(value) {
		this.obj = new THREE.Group();
		this.front = new THREE.Mesh(cardGeo, new THREE.MeshLambertMaterial({ map: T.card(value ?? 0), alphaTest: 0.5 }));
		this.back = new THREE.Mesh(cardGeo, backMat());
		this.back.rotation.y = Math.PI;
		this.inner = new THREE.Group(); // turns over round the card's long side
		this.inner.add(this.front, this.back);
		this.obj.add(this.inner);
		this.value = null;
		this.setValue(value);
		this.tween = null;
		this.flip = null;
	}

	// Your face-down cards (only you see them) and the ones you folded are tinted grey.
	dim(on) {
		this.front.material.color.setHex(on === 'folded' ? 0x4a4c50 : on ? 0x8c8c8c : 0xffffff);
	}

	setValue(c) {
		this.value = c;
		if (c != null) this.front.material.map = T.card(c);
		this.front.material.needsUpdate = true;
	}

	update(dt) {
		const tw = this.tween;
		if (tw) {
			tw.t += dt;
			const t = ease(Math.min(1, Math.max(0, tw.t / tw.dur)));
			this.obj.visible = tw.t >= 0 || tw.showEarly;
			if (tw.t >= 0) {
				this.obj.position.lerpVectors(tw.p0, tw.p1, t);
				this.obj.position.y += Math.sin(Math.PI * t) * tw.arc;
				this.obj.quaternion.slerpQuaternions(tw.q0, tw.q1, t);
			}
			if (tw.t >= tw.dur) {
				this.tween = null;
				if (tw.done) tw.done();
			}
		}
		const f = this.flip;
		if (f) {
			f.t += dt;
			const t = ease(Math.min(1, f.t / 0.35));
			this.inner.rotation.y = f.from + (f.to - f.from) * t;
			this.inner.position.z = Math.sin(Math.PI * t) * 0.06; // lifts off the felt as it turns
			if (t >= 1) this.flip = null;
		}
	}

	moveTo(p, q, { dur = 0.35, arc = 0, delay = 0, done = null } = {}) {
		this.tween = { p0: this.obj.position.clone(), p1: p.clone(), q0: this.obj.quaternion.clone(), q1: q.clone(), t: -delay, dur, arc, done };
	}

	// Face up (0) or face down (π), turned over round the long side.
	face(up, animate) {
		const to = up ? 0 : Math.PI;
		if (!animate) {
			this.flip = null;
			this.inner.rotation.y = to;
			this.inner.position.z = 0;
		} else if (Math.abs(this.inner.rotation.y - to) > 0.01) this.flip = { t: 0, from: this.inner.rotation.y, to };
	}
}

// Lying on the felt with its top edge pointing along `u` (away from whoever reads it), tilted up by `tilt`.
function cardQuat(u, tilt = 0) {
	const yaw = Math.atan2(-u.x, -u.z);
	return new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + tilt, yaw, 0, 'YXZ'));
}

// ---------- dice ----------

// Die faces in BoxGeometry's order (+x −x +y −y +z −z), opposite faces adding to 7, and the way each points.
const FACES = [3, 4, 1, 6, 2, 5];
const NORMALS = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] };
const UP = new THREE.Vector3(0, 1, 0);
function makeDie() {
	const mats = FACES.map((n) => new THREE.MeshLambertMaterial({ map: T.dieFace(n) }));
	return new THREE.Mesh(new THREE.BoxGeometry(DIE, DIE, DIE), mats);
}
function restQuat(n) {
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...NORMALS[n]), UP);
	return new THREE.Quaternion().setFromAxisAngle(UP, Math.random() * Math.PI * 2).multiply(q);
}

// ---------- roulette ----------
// The layout, in metres from the middle of the table (x along it, z across it): the wheel at the west
// end, then the zero, the numbers in twelve columns of three, the dozens and the outside bets.
const CELL = { x0: -0.55, z0: -0.66, w: 0.2, h: 0.24 };
const WHEEL_X = -1.42;
const WHEEL_R = 0.5;
const OUTSIDE = ['low', 'even', 'red', 'black', 'odd', 'high'];
export function spotBox(spot) {
	const { x0, z0, w, h } = CELL;
	const below = z0 + 3 * h;
	if (spot === 'n0') return { x: x0 - 0.2, z: z0, w: 0.2, h: 3 * h };
	if (spot[0] === 'n') {
		const n = Number(spot.slice(1)) - 1;
		return { x: x0 + Math.floor(n / 3) * w, z: z0 + (2 - (n % 3)) * h, w, h };
	}
	if (/^d\d$/.test(spot)) return { x: x0 + (Number(spot[1]) - 1) * 4 * w, z: below, w: 4 * w, h: 0.22 };
	return { x: x0 + OUTSIDE.indexOf(spot) * 2 * w, z: below + 0.22, w: 2 * w, h: 0.24 };
}
// Which spot is under a point (metres from the table's middle), or null.
export function spotUnder(x, z) {
	for (const k of Object.keys(SPOTS)) {
		const b = spotBox(k);
		if (x >= b.x && x < b.x + b.w && z >= b.z && z < b.z + b.h) return k;
	}
	return null;
}
export const rouletteFelt = (wide, deep) =>
	T.canvasTex(Math.round(wide * 160), Math.round(deep * 160), (g, W, H) => {
		g.fillStyle = '#1f6b3a';
		g.fillRect(0, 0, W, H);
		const at = (m) => m * 160;
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.lineWidth = 2;
		for (const [k, S] of Object.entries(SPOTS)) {
			const b = spotBox(k);
			const [x, y, bw, bh] = [W / 2 + at(b.x), H / 2 + at(b.z), at(b.w), at(b.h)];
			const col = k[0] === 'n' ? colourOf(Number(k.slice(1))) : k;
			if (col === 'red' || col === 'black') {
				g.fillStyle = col === 'red' ? '#a82626' : '#1c1a1a';
				g.fillRect(x, y, bw, bh);
			}
			g.strokeStyle = '#e8dcb0';
			g.strokeRect(x, y, bw, bh);
			g.fillStyle = '#f5ead0';
			g.font = `bold ${k[0] === 'n' ? 20 : 18}px monospace`;
			g.fillText(S.title, x + bw / 2, y + bh / 2);
		}
	}, { sharp: true });

// The wheel, sunk into the table's west end, and its ball. `spin(n)` sends the ball round for SPIN_MS
// and into the pocket of n; `rest(n)` puts it there at once.
export class Wheel {
	constructor(scene, at, y) {
		this.group = new THREE.Group();
		this.group.position.set(at.x + WHEEL_X, y, at.z);
		const bowl = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R + 0.06, WHEEL_R + 0.1, 0.08, 32), new THREE.MeshLambertMaterial({ color: 0x5a2f14 }));
		bowl.position.y = 0.03;
		const face = T.canvasTex(256, 256, (g, w) => {
			const r = w / 2;
			const step = (Math.PI * 2) / WHEEL.length;
			WHEEL.forEach((n, k) => {
				g.fillStyle = { green: '#1f7a3f', red: '#a82626', black: '#1c1a1a' }[colourOf(n)];
				g.beginPath();
				g.moveTo(r, r);
				g.arc(r, r, r, (k - 0.5) * step, (k + 0.5) * step);
				g.fill();
				g.save();
				g.translate(r, r);
				g.rotate(k * step + Math.PI / 2);
				g.fillStyle = '#f5ead0';
				g.font = 'bold 13px monospace';
				g.textAlign = 'center';
				g.fillText(String(n), 0, -r + 16);
				g.restore();
			});
			g.fillStyle = '#6b3a1a';
			g.beginPath();
			g.arc(r, r, r * 0.55, 0, Math.PI * 2);
			g.fill();
			g.fillStyle = '#d8a83a';
			g.beginPath();
			g.arc(r, r, r * 0.12, 0, Math.PI * 2);
			g.fill();
		}, { sharp: true });
		this.disc = new THREE.Mesh(new THREE.CircleGeometry(WHEEL_R, 40), new THREE.MeshBasicMaterial({ map: face, transparent: true }));
		this.disc.rotation.x = -Math.PI / 2;
		this.disc.position.y = 0.075;
		this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
		this.group.add(bowl, this.disc, this.ball);
		scene.add(this.group);
		this.turn = 0;
		this.n = 0;
		this.t = null; // when the ball went (performance.now), or null
	}
	spin(n) {
		this.n = n ?? 0;
		this.t = performance.now();
	}
	rest(n) {
		this.n = n ?? this.n;
		this.t = null;
	}
	update(dt) {
		this.turn += dt * (this.t == null ? 0.25 : 0.9);
		this.disc.rotation.z = this.turn;
		let r = WHEEL_R * 0.72;
		let off = 0;
		if (this.t != null) {
			const left = Math.max(0, 1 - (performance.now() - this.t) / SPIN_MS);
			off = left * left * Math.PI * 14; // round and round against the wheel, slower and slower
			r = WHEEL_R * (0.72 + 0.24 * Math.min(1, left * 2.5));
			if (!left) this.t = null;
		}
		// The disc lies on its back, so its own angles run the other way round seen from above.
		const a = this.turn - (WHEEL.indexOf(this.n) * Math.PI * 2) / WHEEL.length + off;
		this.ball.position.set(Math.cos(a) * r, 0.1, -Math.sin(a) * r);
	}
}

// ---------- the felt ----------

export class Felt {
	constructor(scene) {
		this.scene = scene;
		this.root = new THREE.Group();
		scene.add(this.root);
		this.table = null;
		this.cards = new Map(); // key -> Card
		this.leaving = []; // cards sliding back to the dealer
		this.bets = new Map(); // seat -> ChipStack
		this.pot = new ChipStack();
		this.potB = new ChipStack(); // Street Dice: the bets against
		this.ghosts = [];
		this.root.add(this.pot.group, this.potB.group);
		this.button = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), new THREE.MeshLambertMaterial({ map: T.image('img/dealer-button.png'), alphaTest: 0.5 }));
		this.button.rotation.x = -Math.PI / 2;
		this.root.add(this.button);
		this.dice = [makeDie(), makeDie()];
		this.diceRoll = null;
		this.root.add(...this.dice);
		this.labels = {};
		for (const k of ['result', 'for', 'against']) {
			this.labels[k] = T.textSprite({ w: 220, h: k === 'result' ? 52 : 24, px: k === 'result' ? 0.007 : 0.005, border: k === 'result' ? '#e8b64c' : null });
			this.root.add(this.labels[k]);
		}
		this.last = { hand: null, bets: {}, paid: null, roll: '', round: null };
		this.viewer = new THREE.Vector3();
	}

	// The table this felt is on: a TableObj from fps-world.js (centre, shape, slots), or null.
	bind(t) {
		if (t === this.table) return;
		this.table = t;
		this.clear();
	}

	clear() {
		for (const c of this.cards.values()) this.root.remove(c.obj);
		for (const c of this.leaving) this.root.remove(c.obj);
		this.cards.clear();
		this.leaving = [];
		for (const b of this.bets.values()) this.root.remove(b.group);
		this.bets.clear();
		for (const g of this.ghosts) this.root.remove(g.stack.group);
		this.ghosts = [];
		this.pot.set(0, { drop: false });
		this.potB.set(0, { drop: false });
		this.button.visible = false;
		this.dice.forEach((d) => (d.visible = false));
		this.diceRoll = null;
		for (const l of Object.values(this.labels)) l.userData.set([]);
		this.last = { hand: null, bets: {}, paid: null, roll: '', round: null };
	}

	// A point on the felt: `r` of the way from the centre towards slot angle `a`.
	spot(a, r, y = 0) {
		const t = this.table;
		return new THREE.Vector3(t.at.x + Math.cos(a) * t.shape.rx * r, t.feltY + y, t.at.z + Math.sin(a) * t.shape.rz * r);
	}

	dealer(y = 0.03) {
		return this.spot(this.table.dealerA, 0.85, y);
	}

	// How far a hand at `p` (`half`: half its width) must rise for you to see it over the `n` big cards
	// standing in the middle; 0 when they aren't in the way.
	overBoard(p, n, half) {
		if (!n) return 0;
		const eye = this.viewer;
		const mid = this.spot(0, 0);
		const on = new THREE.Vector3(this.right.z, 0, -this.right.x); // from you across the table
		const near = mid.clone().sub(eye).dot(on);
		const far = p.clone().sub(eye).dot(on);
		if (near <= 0 || far <= near) return 0;
		const aside = Math.abs(p.clone().sub(eye).dot(this.right)) * (near / far); // where your line of sight passes the middle
		if (aside > (n / 2) * CARD_W * BOARD.gap + half * (near / far)) return 0;
		const above = Math.max(0.3, eye.y - mid.y);
		const top = 0.02 + Math.sin(BOARD.tilt) * CARD_H * BOARD.size;
		return Math.max(0, above - (above - top) * (far / near));
	}

	// v: the view; slots: seat -> slot; viewer: where you look from (your seat, or the camera).
	// Returns how each seated player moves (seat -> anim), as the 2D screens show them.
	render(v, slots, viewer) {
		const t = this.table;
		if (!t || !v.table) return new Map();
		this.viewer.copy(viewer);
		this.right = new THREE.Vector3(t.at.x - viewer.x, 0, t.at.z - viewer.z).normalize();
		this.right.set(-this.right.z, 0, this.right.x);
		this.pot.place(this.right);
		this.potB.place(this.right);
		const angle = (i) => t.slotAngle(slots.get(i) ?? 0);
		if (v.variant === 'roulette') return this.renderWheel(v, angle);
		return v.game === 'dice' ? this.renderDice(v, angle) : this.renderCards(v, angle);
	}

	// ---- card tables: Stud, Draw, Blackjack (and Hold'em) ----
	renderCards(v, angle) {
		const t = this.table;
		const h = v.hand;
		const done = h && h.phase === 'done';
		const house = v.variant === 'twentyone'; // against the dealer: their cards by the dealer, no pot
		const handNo = v.handNo;
		const winners = new Set();
		const hi = new Set();
		if (done && h.results) {
			for (const r of h.results) for (const w of r.winners) winners.add(w);
			if (h.showdown) for (const w of h.results[0].winners) for (const c of (v.seats[w] && v.seats[w].bestCards) || []) hi.add(c);
		}
		if (house && done) v.seats.forEach((s, i) => s && s.outcome && s.outcome.net > 0 && winners.add(i));
		const newHand = handNo !== this.last.hand;
		const picked = pickedCards();
		const want = new Map();
		let deal = 0;
		v.seats.forEach((s, i) => {
			if (!s || !s.hole || !s.hole.length) return;
			const a = angle(i);
			const mine = i === v.you;
			const n = s.hole.length;
			const folded = !!s.folded && !mine; // folded cards stay in the muck, showdown or not; yours stay by you
			// Blackjack hands, and what players turn over at the end, stand up towards you.
			const stood = !mine && !folded && (house || (done && s.hole.every((c) => c != null)));
			const size = stood ? SHOWN.size : 1;
			const gap = (n > 4 ? 0.07 : 0.105) * size;
			const lift = stood && (house || v.variant === 'holdem') ? this.overBoard(this.spot(a, 0.66), h.board.length, (n * gap) / 2) : 0;
			s.hole.forEach((c, k) => {
				const key = `${handNo}:${i}:${k}`;
				let p;
				let q;
				if (folded) {
					// Folded: face down in the muck by the dealer.
					p = this.dealer(0.002 + (i * 7 + k) * 0.0007);
					q = cardQuat(this.right.clone().set(-this.right.z, 0, this.right.x), 0);
				} else {
					const base = this.spot(a, mine ? 0.62 : 0.66);
					if (mine) base.y += 0.03;
					const u = base.clone().sub(this.viewer).setY(0).normalize();
					const side = new THREE.Vector3(-u.z, 0, u.x);
					p = base.addScaledVector(side, (k - (n - 1) / 2) * gap);
					p.y += 0.002 + k * 0.0006 + (stood ? (Math.sin(SHOWN.tilt) * CARD_H * size) / 2 + lift : 0);
					if (hi.has(c)) p.y += 0.02;
					if (mine && picked.includes(k)) p.addScaledVector(u, 0.05).y += 0.03;
					q = cardQuat(u, mine ? 0.75 : stood ? SHOWN.tilt : 0);
				}
				want.set(key, { c, p, q, up: c != null && !folded, dim: mine && (s.folded ? 'folded' : s.up && !s.up[k]), k, size, delay: newHand || !this.cards.has(key) ? deal++ * 0.09 : 0 });
			});
		});
		const shared = v.variant === 'holdem' || house;
		const away = new THREE.Vector3(this.right.z, 0, -this.right.x); // from you across the table
		(h ? h.board : []).forEach((c, k) => {
			const n = h.board.length;
			if (shared) {
				// Big and stood up towards you: Hold'em's each in its place from the flop on, the dealer's in the middle.
				const p = this.spot(0, 0).addScaledVector(this.right, (k - (house ? (n - 1) / 2 : 2)) * CARD_W * BOARD.gap);
				p.y += 0.01 + (Math.sin(BOARD.tilt) * CARD_H * BOARD.size) / 2;
				want.set(`${handNo}:b:${k}`, { c, p, q: cardQuat(away, BOARD.tilt), up: c != null, k, size: BOARD.size, delay: deal++ * 0.09 });
				return;
			}
			const p = this.spot(0, 0).addScaledVector(this.right, (k - (n - 1) / 2) * 0.11);
			p.y += 0.002;
			const u = p.clone().sub(this.viewer).setY(0).normalize();
			want.set(`${handNo}:b:${k}`, { c, p, q: cardQuat(u), up: c != null, k, delay: deal++ * 0.09 });
		});
		this.syncCards(want);

		// Chips: each seat's bet in front of them, the pot in the middle; bets slide in, the pot slides out.
		const same = h && handNo === this.last.hand;
		// (Hold'em and blackjack: the chips keep clear of the board, the pot to its left and your bet to its right.)
		const potAt = this.spot(0, 0, 0.002);
		if (shared) potAt.addScaledVector(this.right, -0.62).addScaledVector(away, -0.12);
		let swept = false;
		const seen = new Set();
		v.seats.forEach((s, i) => {
			if (!s) return;
			const bet = s.bet || 0;
			const at = this.spot(angle(i), shared ? 0.52 : 0.4, 0.002);
			if (shared && i === v.you) at.addScaledVector(this.right, 0.36);
			const old = this.last.bets[i] || 0;
			if (house && same && bet < old && s.outcome) {
				// The house pays you, or takes your bet.
				if (s.outcome.net < 0) this.fly(old, at, this.dealer(0.002), 0.5, 0.6);
				else {
					this.fly(old, at, this.spot(angle(i), 0.75, 0.002), 0.9, 0.5);
					this.fly(s.outcome.net, this.dealer(0.002), this.spot(angle(i), 0.75, 0.002), 0.5, 0.7);
				}
			} else if (!house && same && bet < old) {
				this.fly(old - bet, at, potAt, 0, 0.45);
				swept = true;
			}
			if (bet > 0) {
				seen.add(i);
				let st = this.bets.get(i);
				if (!st) {
					st = new ChipStack();
					this.bets.set(i, st);
					this.root.add(st.group);
				}
				st.group.position.copy(at);
				st.place(this.right);
				st.set(bet, { grimy: !!(v.players[i] && v.players[i].dirtyIn) });
			}
		});
		for (const [i, st] of this.bets) if (!seen.has(i)) {
			this.root.remove(st.group);
			this.bets.delete(i);
		}
		const potShown = h && !done && !house ? h.middle : 0;
		this.pot.group.position.copy(potAt);
		if (newHand) this.pot.set(0, { drop: false });
		this.pot.set(potShown);
		this.potB.set(0, { drop: false });
		if (same && done && h.results && this.last.paid !== handNo) {
			for (const r of h.results) {
				const each = Math.floor(r.amount / r.winners.length);
				for (const w of r.winners) this.fly(each, potAt, this.spot(angle(w), 0.75, 0.002), swept ? 0.55 : 0.25, 0.75);
			}
		}
		if (done) this.last.paid = handNo;
		this.last.hand = handNo;
		this.last.bets = {};
		v.seats.forEach((s, i) => s && s.bet > 0 && (this.last.bets[i] = s.bet));

		// The button, in front of whoever has it (Draw and Hold'em).
		const btn = !['stud', 'bj', 'twentyone'].includes(v.variant) && v.button >= 0 && v.seats[v.button];
		this.button.visible = !!btn;
		if (btn) this.button.position.copy(this.spot(angle(v.button) + 0.35, 0.5, 0.004));
		this.dice.forEach((d) => (d.visible = false));

		// What happened, over the middle of the table.
		const lines = [];
		if (done && h.results) {
			for (const r of h.results) {
				const names = r.winners.map((i) => (i === v.you ? 'You' : v.seats[i] ? v.seats[i].name : 'Someone')).join(' & ');
				if (r.push) lines.push({ text: `A tie, ${r.hand}: bets go back`, colour: '#e8b64c', bold: true });
				else lines.push({ text: `${names} ${r.winners.length > 1 ? 'split' : r.winners[0] === v.you ? 'win' : 'wins'} ${r.amount.toLocaleString('en-US')}`, colour: '#e8b64c', bold: true }, ...(r.hand ? [{ text: r.hand }] : []));
			}
			// Your hand in one line: what you got out against what you put in.
			const me = v.seats[v.you];
			if (me && me.put && v.game !== 'dice' && v.variant !== 'bj') {
				const won = h.results.reduce((t, r) => t + (r.push ? 0 : r.winners.includes(v.you) ? Math.floor(r.amount / r.winners.length) : 0), 0);
				const net = won - me.put;
				lines.unshift({ text: net > 0 ? `+${net} (put in ${me.put}, won ${won})` : net < 0 ? `−${-net}` : `±0 (put in ${me.put}, won ${won})`, colour: net > 0 ? '#8fd4ad' : net < 0 ? '#ff9b8f' : '#f3ece0', bold: true });
			}
		} else if (house && h) {
			lines.push(...houseLines(v, done ? `The dealer has ${h.dealer > 21 ? `${h.dealer}: bust` : h.dealer}` : `The dealer shows ${h.dealer}`));
		} else if (potShown) {
			lines.push({ text: `Pot ${(h.pot ?? potShown).toLocaleString('en-US')}`, bold: true });
			const mine = v.seats[v.you] && v.seats[v.you].put;
			if (mine) lines.push({ text: `yours ${mine.toLocaleString('en-US')}`, colour: '#e8b64c', bold: true });
		}
		this.labels.result.userData.set(lines.slice(0, 4));
		this.labels.result.position.copy(this.spot(0, 0, 0.45));
		this.labels.for.userData.set([]);
		this.labels.against.userData.set([]);

		// How each player moves, as in ui-poker.js.
		const anims = new Map();
		v.seats.forEach((s, i) => {
			if (!s) return;
			const turn = h && !done && h.toAct === i;
			const lost = done && h.showdown && s.inHand && !s.folded && !winners.has(i) && !(s.outcome && !s.outcome.net);
			anims.set(i, { anim: !s.connected ? 'nap' : winners.has(i) ? 'cheer' : lost ? 'lose' : turn ? 'type' : s.stack === 0 && !s.inHand ? 'help' : 'still', key: `${handNo}`, turn: !!turn, winner: winners.has(i) });
		});
		return anims;
	}

	// ---- roulette: everyone's chips on the layout ----
	renderWheel(v, angle) {
		const t = this.table;
		const W = v.wheel;
		for (const c of this.cards.values()) this.root.remove(c.obj);
		this.cards.clear();
		this.button.visible = false;
		this.dice.forEach((d) => (d.visible = false));
		this.pot.set(0, { drop: false });
		this.potB.set(0, { drop: false });
		const settled = !W.spinning && W.number != null;
		const seen = new Set();
		const stacksOn = {}; // spot -> how many players are on it: side by side
		for (const [i, w] of Object.entries(W.bets)) {
			const p = v.players[i];
			for (const [spot, amount] of Object.entries(w)) {
				const b = spotBox(spot);
				const k = (stacksOn[spot] = (stacksOn[spot] || 0) + 1) - 1;
				const key = `${i}:${spot}`;
				// Last spin's losers are off the felt as soon as the ball lands.
				if (settled && v.seats[i] && !v.seats[i].bet && !SPOTS[spot].wins(W.number)) continue;
				seen.add(key);
				let st = this.bets.get(key);
				if (!st) {
					st = new ChipStack();
					this.bets.set(key, st);
					this.root.add(st.group);
				}
				st.group.position.set(t.at.x + b.x + b.w / 2 + ((k % 3) - 1) * 0.055 * (k ? 1 : 0), t.feltY + 0.002, t.at.z + b.z + b.h / 2 + (k ? 0.04 : 0));
				st.place(this.right);
				st.set(amount, { grimy: !!(p && p.dirtyIn) });
			}
		}
		for (const [k, st] of this.bets) if (!seen.has(k)) {
			this.root.remove(st.group);
			this.bets.delete(k);
		}
		if (t.wheel) {
			if (W.spinning && this.last.hand !== v.handNo) t.wheel.spin(W.number);
			else if (settled && t.wheel.t == null) t.wheel.rest(W.number);
		}
		if (settled && this.last.hand === v.handNo && this.last.paid !== v.handNo) {
			v.seats.forEach((s, i) => s && s.outcome && s.outcome.back && this.fly(s.outcome.back, this.dealer(0.002), this.spot(angle(i), 0.85, 0.002), 0.2, 0.8));
		}
		if (settled) this.last.paid = v.handNo;
		this.last.hand = v.handNo;
		const betting = v.seats[v.you] && v.seats[v.you].bet > 0;
		// Over the felt: the last number until you bet again, and always what the wheel waits for.
		if (v.goAt === undefined) v.goAt = v.table && v.table.dealIn >= 0 ? Date.now() + v.table.dealIn : null;
		this.sign = { v, lines: settled && !betting ? houseLines(v, `${W.number} ${colourOf(W.number)}`) : [], text: '' };
		this.drawSign();
		this.labels.result.position.copy(this.spot(0, 0, 0.5));
		this.labels.for.userData.set([]);
		this.labels.against.userData.set([]);
		const anims = new Map();
		v.seats.forEach((s, i) => {
			if (!s) return;
			const net = settled && s.outcome ? s.outcome.net : 0;
			anims.set(i, { anim: !s.connected ? 'nap' : net > 0 ? 'cheer' : net < 0 ? 'lose' : W.waiting.includes(i) ? 'type' : 'still', key: `${v.handNo}`, turn: W.waiting.includes(i), winner: net > 0 });
		});
		return anims;
	}

	// The wheel's sign, again whenever its words change (the seconds count down between views).
	drawSign() {
		const S = this.sign;
		if (!S || !this.table || this.table.game !== 'roulette') return;
		const text = wheelStatus(S.v, S.v.goAt == null ? null : S.v.goAt - Date.now());
		if (text === S.text) return;
		S.text = text;
		this.labels.result.userData.set([...S.lines, { text, colour: '#e8b64c', bold: true }]);
	}

	// The spot under the crosshair, or null.
	spotAt(ray) {
		const t = this.table;
		if (!t || t.game !== 'roulette') return null;
		const p = ray.ray.intersectPlane(new THREE.Plane(UP, -t.feltY), new THREE.Vector3());
		return p && p.distanceTo(ray.ray.origin) < 5 ? spotUnder(p.x - t.at.x, p.z - t.at.z) : null;
	}

	syncCards(want) {
		const dealFrom = this.dealer(0.05);
		for (const [key, w] of want) {
			let card = this.cards.get(key);
			if (!card) {
				card = new Card(w.c);
				card.obj.scale.setScalar(w.size || 1);
				card.obj.position.copy(dealFrom);
				card.obj.quaternion.copy(w.q);
				card.face(false, false);
				card.obj.visible = false;
				this.cards.set(key, card);
				this.root.add(card.obj);
				card.moveTo(w.p, w.q, { dur: 0.4, arc: 0.12, delay: w.delay, done: () => card.face(w.up, true) });
				card.wantUp = w.up;
				card.dim(w.dim);
				continue;
			}
			card.dim(w.dim);
			card.obj.scale.setScalar(w.size || 1);
			const turned = card.value !== w.c && card.value != null && w.c != null; // swapped for another
			card.setValue(w.c ?? card.value);
			if (turned) card.flip = { t: 0, from: card.inner.rotation.y + Math.PI * 2, to: 0 };
			if (!card.obj.position.equals(w.p) || !card.obj.quaternion.equals(w.q)) {
				if (!card.tween || !card.tween.p1.equals(w.p)) card.moveTo(w.p, w.q, { dur: 0.3, arc: 0.03 });
			}
			if (card.wantUp !== w.up) {
				card.wantUp = w.up;
				if (!card.tween) card.face(w.up, true);
				else {
					const done = card.tween.done;
					card.tween.done = () => (done && done(), card.face(w.up, true));
				}
			}
		}
		// Cards no longer on the table go back to the dealer.
		for (const [key, card] of this.cards) {
			if (want.has(key)) continue;
			this.cards.delete(key);
			this.leaving.push(card);
			card.face(false, true);
			card.moveTo(this.dealer(0.02), card.obj.quaternion, {
				dur: 0.45,
				arc: 0.05,
				delay: Math.random() * 0.15,
				done: () => {
					this.root.remove(card.obj);
					this.leaving = this.leaving.filter((c) => c !== card);
				},
			});
		}
	}

	// A copy of a chip stack slides from one point to another and is gone.
	fly(amount, from, to, delay, dur) {
		if (!amount) return;
		const stack = new ChipStack();
		stack.place(this.right);
		stack.set(amount, { drop: false });
		stack.group.position.copy(from);
		stack.group.visible = false;
		this.root.add(stack.group);
		this.ghosts.push({ stack, from: from.clone(), to: to.clone(), t: -delay, dur });
	}

	// ---- Street Dice ----
	renderDice(v, angle) {
		const t = this.table;
		const r = v.round;
		const live = r && r.phase !== 'done';
		const sh = r && live ? r.shooter : v.shooter;
		for (const c of this.cards.values()) this.root.remove(c.obj);
		this.cards.clear();
		this.button.visible = false;
		for (const b of this.bets.values()) this.root.remove(b.group);
		this.bets.clear();

		// The bets: the shooter's on the FOR box, the bets against on the AGAINST box.
		const settled = r && r.phase === 'done' && r.result && !r.result.void;
		if (v.roundNo !== this.last.round) {
			this.pot.set(0, { drop: false });
			this.potB.set(0, { drop: false });
		}
		let mine = 0;
		let theirs = 0;
		if (settled) (r.result.win ? (mine = 2 * r.line) : (theirs = 2 * r.line));
		else if (r && r.phase !== 'done') [mine, theirs] = [r.line, r.covered];
		const forAt = t.forBox.clone();
		const againstAt = t.againstBox.clone();
		this.pot.group.position.copy(forAt);
		this.potB.group.position.copy(againstAt);
		if (settled && this.last.paid !== v.roundNo && this.last.round === v.roundNo) {
			const [a, b] = r.result.win ? [againstAt, forAt] : [forAt, againstAt];
			this.fly(r.line, a, b, 0.35, 0.6);
		}
		this.pot.set(mine, { grimy: !!(live && v.players[r.shooter] && v.players[r.shooter].dirtyIn) });
		this.potB.set(theirs);
		const name = (i) => (i === v.you ? 'You' : v.seats[i] ? v.seats[i].name : 'Someone');
		this.labels.for.userData.set(r && (r.line || settled) ? [{ text: `${r.shooter === v.you ? 'Your' : name(r.shooter) + "'s"} bet${mine ? ' · ' + mine.toLocaleString('en-US') : ''}`, colour: '#ffb0a6' }] : []);
		this.labels.against.userData.set(r && (r.line || settled) ? [{ text: `Against${theirs ? ' · ' + theirs.toLocaleString('en-US') : ''}`, colour: '#a6c8ff' }] : []);
		this.labels.for.position.copy(forAt).y += 0.22;
		this.labels.against.position.copy(againstAt).y += 0.22;
		if (settled) this.last.paid = v.roundNo;
		this.last.round = v.roundNo;

		// The dice: a new roll is thrown from the shooter's end and tumbles across the felt.
		const rollKey = r && r.dice ? `${v.roundNo}:${r.rolls.length}` : '';
		this.dice.forEach((d) => (d.visible = !!(r && r.dice)));
		if (rollKey && rollKey !== this.last.roll && sh >= 0) {
			const a = angle(r.shooter);
			const from = this.spot(a, 0.8, 0.25);
			const far = a + Math.PI + (Math.random() - 0.5) * 0.6;
			this.diceRoll = {
				t: 0,
				dur: 1.15,
				dice: r.dice.map((n, k) => {
					const end = this.spot(far, 0.35 + Math.random() * 0.25, DIE / 2);
					end.addScaledVector(this.right, (k - 0.5) * 0.12);
					const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
					return { from: from.clone().addScaledVector(this.right, (k - 0.5) * 0.08), end, q1: restQuat(n), axis, spin: 14 + Math.random() * 8 };
				}),
			};
		} else if (rollKey && this.last.roll === '' && r.dice) {
			// Just sat down: the last roll is already lying there.
			this.dice.forEach((d, k) => {
				d.position.copy(this.spot(Math.PI / 2, 0.1, DIE / 2)).addScaledVector(this.right, (k - 0.5) * 0.12);
				d.quaternion.copy(restQuat(r.dice[k]));
			});
		}
		this.last.roll = rollKey;

		const lines = [];
		const now = document.getElementById('d-now');
		const who = document.getElementById('d-who');
		if (who && who.textContent) lines.push({ text: who.textContent, colour: '#e8b64c', bold: true });
		if (now && now.textContent) lines.push({ text: now.textContent.length > 34 ? now.textContent.slice(0, 33) + '…' : now.textContent });
		if (r && r.dice) lines.push({ text: `${r.dice[0]} + ${r.dice[1]} = ${r.dice[0] + r.dice[1]}`, bold: true, size: 12 });
		this.labels.result.userData.set(lines);
		this.labels.result.position.copy(this.spot(0, 0, 0.55));

		// How each player moves, as in ui-dice.js.
		const anims = new Map();
		v.seats.forEach((s, i) => {
			if (!s) return;
			let anim = 'still';
			const p = v.players[i];
			if (p && !p.connected) anim = 'nap';
			else if (i === sh) {
				if (settled) anim = r.result.win ? 'cheer' : 'lose';
				else if (live && r.phase === 'stake') anim = 'type';
				else if (live && r.phase === 'roll' && r.rolls.length) anim = 'roll';
			} else {
				const bet = r && r.fades.find((f) => f.seat === i);
				if (settled && bet) anim = r.result.win ? 'lose' : 'cheer';
				else if (live && r.phase === 'fade' && r.waiting.includes(i)) anim = 'type';
			}
			anims.set(i, { anim, key: `${v.roundNo}:${r ? r.rolls.length : 0}`, turn: anim === 'type' || (live && i === sh && r.phase === 'roll'), winner: false });
		});
		return anims;
	}

	update(dt) {
		this.drawSign();
		for (const c of this.cards.values()) c.update(dt);
		for (const c of this.leaving) c.update(dt);
		for (const b of this.bets.values()) b.update(dt);
		this.pot.update(dt);
		this.potB.update(dt);
		this.ghosts = this.ghosts.filter((g) => {
			g.t += dt;
			const t = ease(Math.min(1, Math.max(0, g.t / g.dur)));
			g.stack.group.visible = g.t >= 0;
			g.stack.group.position.lerpVectors(g.from, g.to, t);
			g.stack.group.position.y += Math.sin(Math.PI * t) * 0.15;
			if (g.t < g.dur) return true;
			this.root.remove(g.stack.group);
			return false;
		});
		const roll = this.diceRoll;
		if (roll) {
			roll.t += dt;
			const t = Math.min(1, roll.t / roll.dur);
			const e = 1 - (1 - t) * (1 - t);
			roll.dice.forEach((d, k) => {
				const m = this.dice[k];
				m.position.lerpVectors(d.from, d.end, e);
				// Hops that get smaller, and a spin that slows into the face it lands on.
				m.position.y = d.end.y + Math.abs(Math.cos(t * Math.PI * 3.5)) * 0.22 * (1 - t) * (1 - t) + (d.from.y - d.end.y) * (1 - e) * 0.3;
				const left = (1 - t) * (1 - t) * d.spin;
				m.quaternion.copy(d.q1).multiply(new THREE.Quaternion().setFromAxisAngle(d.axis, left));
			});
			if (t >= 1) this.diceRoll = null;
		}
	}

	// Five Card Draw: which of your cards is under the crosshair (its position in your hand), or -1.
	cardAt(ray, you, handNo) {
		const mine = [];
		for (const [key, c] of this.cards) {
			const [h, i, k] = key.split(':');
			if (String(handNo) === h && Number(i) === you) mine.push([c.front, Number(k)], [c.back, Number(k)]);
		}
		const hit = ray.intersectObjects(mine.map((m) => m[0]), false)[0];
		return hit ? mine.find((m) => m[0] === hit.object)[1] : -1;
	}
}

// How a round against the house went, for you: what came up, then what it did to you.
function houseLines(v, what) {
	const out = [{ text: what, colour: '#e8b64c', bold: true }];
	const me = v.seats[v.you];
	const o = me && me.outcome;
	if (!o) return out;
	const n = Math.abs(o.net).toLocaleString('en-US');
	out.push({ text: o.net > 0 ? `You win ${n}` : o.net < 0 ? `You lose ${n}` : 'Your bet comes back', colour: o.net > 0 ? '#8fd4ad' : o.net < 0 ? '#ff9b8f' : '#f3ece0', bold: true });
	if (me.best) out.push({ text: `you: ${me.best}` });
	return out;
}

// Five Card Draw: the cards you picked to swap are kept by ui-poker.js on its own (hidden) table;
// read them from there, and pick by clicking them there.
export function pickedCards() {
	const cards = [...document.querySelectorAll('#p-seats .seat.me .cards .card')];
	return cards.map((c, k) => (c.classList.contains('picked') ? k : -1)).filter((k) => k >= 0);
}
export function pickCard(k) {
	const c = document.querySelectorAll('#p-seats .seat.me .cards .card.pickable')[k];
	if (c) c.click();
	return !!c;
}
