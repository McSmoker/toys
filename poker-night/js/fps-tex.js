// Pixel textures for the first-person floor: the sprite sheets cut into frames, small pictures painted
// on a canvas (signs, name plates), and the people (coworkers and interns) as sprites that face you.
import * as THREE from 'three';
import { INTERNS, LOOKS } from './art-data.js';
import { internFor, lookFor } from './sprites.js';

export function pixelTex(t) {
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.NearestFilter;
	t.generateMipmaps = false;
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

// Every picture is loaded once, before the floor is built (preload), and cut up with clones.
const images = new Map();
const loader = new THREE.TextureLoader();
export function preload(srcs) {
	return Promise.all(srcs.map((src) => (images.has(src) ? null : loader.loadAsync(src).then((t) => images.set(src, pixelTex(t))))));
}
export function image(src) {
	const t = images.get(src);
	if (!t) throw new Error('Not preloaded: ' + src);
	return t;
}
export const PEOPLE = LOOKS.map((l) => `img/people/${l}.png`);
export const SHEETS = ['img/cards.png', 'img/chips-dice.png', 'img/interns.png', 'img/cat.png', 'img/dealer-button.png', 'img/bank-window.png', 'img/bar.png', 'img/jail-back.png', 'img/jail-bars.png', 'img/neon-sign.png', 'img/props/palm.png', 'img/props/monstera.png', 'img/props/floorlamp.png', 'img/props/snakeplant.png', 'img/props/door.png', 'img/props/t-stool.png', 'img/props/lantern.png', ...PEOPLE];

// A rectangle of a sheet, in pixels from its top left corner.
export function cut(src, x, y, w, h) {
	const base = image(src);
	const W = base.image.width;
	const H = base.image.height;
	const t = base.clone();
	t.repeat.set(w / W, h / H);
	t.offset.set(x / W, 1 - (y + h) / H);
	t.needsUpdate = true;
	return t;
}

// Cards, painted sharp: the same layout as img/cards.png (23×31 in 24×32 cells, a column per rank 2 … A,
// a row per suit ♣ ♦ ♥ ♠, the back on row 4), drawn CARD_SCALE times bigger so they read at full resolution.
const CARD_SCALE = 8;
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUITS = ['♣', '♦', '♥', '♠'];
function rounded(g, x, y, w, h, r) {
	g.beginPath();
	g.roundRect(x, y, w, h, r);
}
// Paints card c (null: the back) in a 23×31 box at (0, 0), in the card's own units.
export function paintCard(g, c) {
	const W = 23;
	const H = 31;
	if (c == null) {
		rounded(g, 0.3, 0.3, W - 0.6, H - 0.6, 2);
		g.fillStyle = '#f4efe4';
		g.fill();
		rounded(g, 2, 2, W - 4, H - 4, 1);
		g.fillStyle = '#2547a8';
		g.fill();
		g.save();
		g.clip();
		g.strokeStyle = '#4a72d8';
		g.lineWidth = 0.5;
		for (let k = -H; k < W + H; k += 3) {
			g.beginPath();
			g.moveTo(k, 0);
			g.lineTo(k + H, H);
			g.moveTo(k + H, 0);
			g.lineTo(k, H);
			g.stroke();
		}
		g.restore();
		g.fillStyle = '#f0c840';
		g.beginPath();
		g.moveTo(W / 2, H / 2 - 4);
		g.lineTo(W / 2 + 3, H / 2);
		g.lineTo(W / 2, H / 2 + 4);
		g.lineTo(W / 2 - 3, H / 2);
		g.fill();
		return;
	}
	const rank = RANKS[c >> 2];
	const suit = SUITS[c & 3];
	rounded(g, 0.3, 0.3, W - 0.6, H - 0.6, 2);
	g.fillStyle = '#fbf8f0';
	g.fill();
	g.strokeStyle = '#6a6258';
	g.lineWidth = 0.6;
	g.stroke();
	g.fillStyle = (c & 3) === 1 || (c & 3) === 2 ? '#c81e2a' : '#1a1a22';
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	const corner = () => {
		g.font = `bold ${rank === '10' ? 7 : 8}px sans-serif`;
		g.fillText(rank, 4.6, 5);
		g.font = '6.5px sans-serif';
		g.fillText(suit, 4.6, 11);
	};
	corner();
	g.save();
	g.translate(W, H);
	g.rotate(Math.PI);
	corner();
	g.restore();
	g.font = '11px sans-serif';
	g.fillText(suit, W / 2, H / 2);
}

const cardTex = new Map();
export function card(c) {
	const k = c == null ? 'back' : c;
	if (!cardTex.has(k)) {
		const t = canvasTex(23, 31, (g) => paintCard(g, c), { scale: CARD_SCALE });
		cardTex.set(k, t);
	}
	return cardTex.get(k);
}

// The whole sheet, painted sharp, for the cards in the corner panel (fps.css: --cards-sheet).
let sheetUrl = null;
export function cardSheetUrl() {
	if (sheetUrl) return sheetUrl;
	const c = document.createElement('canvas');
	c.width = 312 * CARD_SCALE;
	c.height = 160 * CARD_SCALE;
	const g = c.getContext('2d');
	for (let card = 0; card <= 52; card++) {
		const v = card === 52 ? null : card;
		g.setTransform(CARD_SCALE, 0, 0, CARD_SCALE, (v == null ? 0 : v >> 2) * 24 * CARD_SCALE, (v == null ? 4 : v & 3) * 32 * CARD_SCALE);
		paintCard(g, v);
	}
	return (sheetUrl = c.toDataURL());
}
// Chips seen from the side (16×7, white red green blue purple black) and the dice (16×16), from img/chips-dice.png.
export const CHIP_COLOURS = ['w', 'r', 'g', 'b', 'p', 'k'];
const chipTex = new Map();
export function chip(colour) {
	if (!chipTex.has(colour)) chipTex.set(colour, cut('img/chips-dice.png', CHIP_COLOURS.indexOf(colour) * 16, 0, 16, 7));
	return chipTex.get(colour);
}
const dieTex = [];
export function dieFace(n) {
	return (dieTex[n] ||= cut('img/chips-dice.png', (n - 1) * 16, 8, 16, 16));
}

// A small picture painted on a canvas. paint(g, w, h) draws it; call .redraw(paint) to paint it again.
// sharp: painted SHARP_SCALE times bigger (paint still works in w × h units) and smoothed, for text: the
// world draws these in its full-resolution pass (fps-world.js), not blown up with the pixel art.
export const SHARP_SCALE = 4;
export function canvasTex(w, h, paint, { sharp = false, scale = sharp ? SHARP_SCALE : 1 } = {}) {
	const c = document.createElement('canvas');
	c.width = w * scale;
	c.height = h * scale;
	const t = new THREE.CanvasTexture(c);
	if (scale > 1) {
		t.magFilter = THREE.LinearFilter;
		t.minFilter = THREE.LinearMipmapLinearFilter;
		t.generateMipmaps = true;
		t.anisotropy = 4;
		t.colorSpace = THREE.SRGBColorSpace;
		t.userData.sharp = true;
	} else pixelTex(t);
	t.redraw = (p) => {
		const g = c.getContext('2d');
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.clearRect(0, 0, c.width, c.height);
		g.setTransform(scale, 0, 0, scale, 0, 0);
		g.imageSmoothingEnabled = false; // pictures drawn in (faces on posters) stay pixel art
		p(g, w, h);
		t.needsUpdate = true;
	};
	t.redraw(paint);
	return t;
}

// Text that floats in the room: a sprite whose canvas is only repainted when its lines change.
// lines: [{ text, colour, bold }]. Sized so a 10 px line is `px` metres tall.
export function textSprite({ px = 0.0125, w = 160, h = 40, bg = '#000000b0', border = null } = {}) {
	const tex = canvasTex(w, h, () => {}, { sharp: true });
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
	s.scale.set(w * px, h * px, 1);
	s.userData.w = w * px;
	s.userData.h = h * px;
	s.renderOrder = 5;
	let key = '';
	s.userData.set = (lines) => {
		const k = JSON.stringify(lines);
		if (k === key) return;
		key = k;
		s.visible = lines.length > 0;
		if (!lines.length) return;
		tex.redraw((g) => {
			g.font = 'bold 10px monospace';
			const widths = lines.map((l) => (g.font = `${l.bold ? 'bold ' : ''}${l.size || 10}px monospace`, g.measureText(l.text).width));
			const bw = Math.min(w, Math.ceil(Math.max(...widths)) + 8);
			const lh = lines.map((l) => (l.size || 10) + 2);
			const bh = Math.min(h, lh.reduce((a, b) => a + b, 0) + 4);
			const x0 = Math.floor((w - bw) / 2);
			const y0 = h - bh;
			if (bg) {
				g.fillStyle = bg;
				g.fillRect(x0, y0, bw, bh);
			}
			if (border) {
				g.strokeStyle = border;
				g.lineWidth = 1;
				g.strokeRect(x0 + 0.5, y0 + 0.5, bw - 1, bh - 1);
			}
			g.textAlign = 'center';
			g.textBaseline = 'top';
			let y = y0 + 2;
			lines.forEach((l, k) => {
				g.font = `${l.bold ? 'bold ' : ''}${l.size || 10}px monospace`;
				g.fillStyle = l.colour || '#f3ece0';
				g.fillText(l.text, w / 2, y + 1);
				y += lh[k];
			});
		});
	};
	return s;
}

// ---------- people ----------
// Coworker sheets are 68 px frames, ten across, nine rows, the feet 57 px down. Rows as in js/sprites.js.
const ANIMS = { still: [0, 1], cheer: [1, 9], drink: [2, 9], help: [3, 9], nap: [4, 9], type: [5, 10], walk: [6, 8], roll: [7, 9], lose: [8, 9] };
const PLAY = { cheer: 'twice', roll: 'once', lose: 'hold' };
const FRAME_MS = 110;
export const PERSON_H = 2.1; // a 68 px frame, in metres
const MOODS = { cheer: 'hop', nap: 'zz', lose: 'droop', help: 'wave', type: 'think', walk: 'walk' };

// A player as a sprite: their coworker, or an intern for a bot. set(p, anim, key) picks who and what
// they do (a new key restarts the move); update(now) moves the frames; flip mirrors them.
export class Figure {
	constructor() {
		this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: 0.5, fog: true }));
		this.sprite.userData.figure = this;
		this.who = '';
		this.anim = '';
		this.key = '';
		this.t0 = 0;
		this.flip = false;
		this.lift = 0; // how far down they're drawn (sitting at a table)
		this.base = new THREE.Vector3();
	}

	set(p, anim, key = '') {
		const intern = !!p.bot;
		const who = intern ? 'i:' + (p.look && INTERNS.includes(p.look) ? p.look : internFor(p.name)) : 'p:' + (LOOKS.includes(p.look) ? p.look : lookFor(p.name));
		if (who !== this.who) {
			this.who = who;
			this.intern = intern;
			const m = this.sprite.material;
			if (intern) {
				const k = INTERNS.indexOf(who.slice(2));
				m.map = cut('img/interns.png', (k % 8) * 32, Math.floor(k / 8) * 32, 32, 32);
				this.sprite.center.set(0.5, 0);
				this.h = (PERSON_H * 32) / 68;
			} else {
				m.map = image(`img/people/${who.slice(2)}.png`).clone();
				m.map.needsUpdate = true;
				m.map.repeat.set(1 / 10, 1 / 9);
				this.sprite.center.set(0.5, 11 / 68);
				this.h = PERSON_H;
			}
			m.needsUpdate = true;
			this.sprite.scale.set(this.h, this.h, 1);
			this.anim = '';
		}
		if (anim !== this.anim || key !== this.key) {
			this.anim = anim;
			this.key = key;
			this.t0 = performance.now();
		}
	}

	update(now) {
		const s = this.sprite;
		const m = s.material.map;
		if (!m) return;
		s.position.copy(this.base);
		s.position.y -= this.lift;
		const dir = this.flip ? -1 : 1;
		if (this.intern) {
			// Interns have one frame, kept alive with a bob; a hop for a cheer, still and grey for a nap.
			const mood = MOODS[this.anim] || '';
			const t = (now - this.t0) / 1000;
			let dy = 0;
			if (mood === 'hop') dy = t < 2 ? Math.abs(Math.sin(t * Math.PI * 2)) * 0.25 : 0;
			else if (mood === 'zz' || mood === 'droop') dy = mood === 'droop' ? -0.03 : 0;
			else dy = Math.floor((now / (mood ? 250 : 550)) % 2) * 0.03;
			s.position.y += dy;
			s.material.color.setScalar(mood === 'zz' || mood === 'droop' ? 0.7 : 1);
			m.repeat.x = Math.abs(m.repeat.x) * dir;
			const k = INTERNS.indexOf(this.who.slice(2));
			m.offset.x = ((k % 8) * 32 + (this.flip ? 32 : 0)) / 256;
			return;
		}
		const [row, n] = ANIMS[this.anim] || ANIMS.still;
		const play = PLAY[this.anim] || 'loop';
		let f = Math.floor((now - this.t0) / FRAME_MS);
		if (play === 'loop') f %= n;
		else if (play === 'hold') f = Math.min(f, n - 1);
		else if (play === 'once') f = f < n ? f : 0;
		else if (play === 'twice') f = f < 2 * n ? f % n : 0;
		const done = (play === 'once' && f === 0 && now - this.t0 > n * FRAME_MS) || (play === 'twice' && now - this.t0 > 2 * n * FRAME_MS);
		const r = done ? 0 : row;
		m.repeat.x = dir / 10;
		m.offset.set((f + (this.flip ? 1 : 0)) / 10, 1 - (r + 1) / 9);
		s.material.color.setScalar(1);
	}
}
