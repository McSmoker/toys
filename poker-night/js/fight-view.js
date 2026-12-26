// How a fight looks, sounds and feels: gloves, bodies, warnings, puffs, numbers and your own hands. Shared
// by the game (fps-fight.js) and the sandbox (combat-sandbox.js), so what you try there is what you get
// here. The rules are combat.js.
import * as THREE from 'three';
import * as T from './fps-tex.js';
import * as C from './combat.js';
import { audioContext, play } from './sound.js';

// ---------- pixel art, drawn here: white cartoon gloves and a revolver ----------
// Paints with whole pixels, then puts a dark line round it.
export function art(w, h, paint) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d');
	paint({
		box: (col, x, y, bw, bh) => ((g.fillStyle = col), g.fillRect(x, y, bw, bh)),
		disc(col, cx, cy, rx, ry = rx) {
			g.fillStyle = col;
			for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) g.fillRect(x, y, 1, 1);
		},
	});
	const d = g.getImageData(0, 0, w, h).data;
	const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
	g.fillStyle = '#1c1420';
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
	return c;
}
// Your own fist, seen from behind: a sleeve, a cuff, the back of the glove and four knuckles.
const FIST = art(40, 72, (p) => {
	p.box('#33304a', 10, 38, 22, 34);
	p.box('#28253c', 10, 38, 5, 34);
	p.box('#f0b840', 11, 35, 20, 4);
	p.box('#ffffff', 12, 30, 18, 6);
	p.disc('#d8d0cc', 20, 21, 15, 13);
	p.disc('#f4f0ea', 20, 18, 15, 13);
	p.disc('#e6e0da', 34, 21, 4, 7);
	for (let k = 0; k < 4; k++) p.disc('#ffffff', 9.5 + k * 7, 8, 4, 4.5);
	for (let k = 0; k < 3; k++) p.box('#b8b0b4', 12 + k * 7, 5, 1, 8);
	for (let k = 0; k < 3; k++) p.box('#8a828c', 14 + k * 5, 17, 1, 8);
});
// Your revolver, from behind and a little to the side.
const REVOLVER = art(64, 84, (p) => {
	p.box('#33304a', 34, 60, 24, 24);
	p.box('#f0b840', 34, 57, 23, 4);
	for (let k = 0; k < 22; k++) p.box(k % 2 ? '#5a6070' : '#646a7c', 12 + Math.floor(k * 0.55), 4 + k, 9, 1); // the barrel
	p.box('#d83a3a', 15, 1, 2, 4); // the front sight
	p.disc('#4a5060', 30, 31, 10, 9);
	p.disc('#6a7284', 29, 29, 7, 6);
	for (const [x, y] of [[27, 27], [32, 27], [26, 32], [33, 32]]) p.box('#2a2c38', x, y, 2, 2);
	p.box('#5a6070', 32, 18, 4, 8); // the hammer
	p.box('#7a4a28', 32, 38, 12, 22);
	p.disc('#d8d0cc', 40, 51, 14, 10);
	p.disc('#f4f0ea', 40, 48, 14, 10);
	for (let k = 0; k < 3; k++) p.box('#b8b0b4', 28 + k, 43 + k * 5, 13, 1);
});
const GLOVE = art(18, 18, (p) => {
	p.disc('#d8d0cc', 9, 9, 7);
	p.disc('#f4f0ea', 9, 8, 7, 6);
	for (let k = 0; k < 3; k++) p.box('#a8a0a4', 6 + k * 3, 4, 1, 5);
});
const RED_GLOVE = art(18, 18, (p) => {
	p.disc('#a82420', 9, 9, 7);
	p.disc('#e03a30', 9, 8, 7, 6);
	p.box('#ff9a80', 5, 5, 3, 2);
});
const PISTOL = art(26, 18, (p) => {
	p.box('#5a6070', 1, 3, 18, 5);
	p.box('#8a92a4', 1, 3, 18, 1);
	p.box('#4a5060', 11, 3, 7, 7);
	p.box('#7a4a28', 17, 7, 5, 9);
});
const FLASH = art(24, 24, (p) => {
	p.disc('#ff9a30', 12, 12, 10, 4);
	p.disc('#ff9a30', 12, 12, 4, 10);
	p.disc('#ffe070', 12, 12, 7);
	p.disc('#ffffff', 12, 12, 4);
});
const PUFF = art(16, 16, (p) => (p.disc('#ffffff', 8, 8, 6), p.disc('#ffd84a', 8, 8, 3)));
const DUST = art(12, 12, (p) => p.disc('#a89888', 6, 6, 4));
const STAR = art(11, 11, (p) => (p.box('#ffd84a', 4, 1, 3, 9), p.box('#ffd84a', 1, 4, 9, 3)));
const bang = (col) => art(9, 20, (p) => (p.box(col, 2, 2, 5, 10), p.box(col, 2, 14, 5, 4)));
export const texOf = (c) => T.pixelTex(new THREE.CanvasTexture(c));
const TEX = { glove: texOf(GLOVE), red: texOf(RED_GLOVE), pistol: texOf(PISTOL), flash: texOf(FLASH), puff: texOf(PUFF), dust: texOf(DUST), star: texOf(STAR), jab: texOf(bang('#ffd84a')), heavy: texOf(bang('#ff4a3a')), aim: texOf(bang('#ffffff')) };
export function sprite(map, h) {
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, alphaTest: 0.5, fog: false }));
	s.scale.set((h * map.image.width) / map.image.height, h, 1);
	return s;
}

// A thin box from one point to another: a line one pixel wide breaks up when it runs past the camera.
const beamGeo = new THREE.BoxGeometry(1, 1, 1);
function beam(color, opacity = 1) {
	const o = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, fog: false, transparent: opacity < 1, opacity }));
	o.userData.fx = true; // (no bullet stops at it)
	return o;
}
function stretch(o, a, b, wide) {
	o.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
	o.lookAt(b.x, b.y, b.z);
	o.scale.set(wide, wide, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
}

// ---------- sounds ----------
function thump({ freq = 130, to = 45, dur = 0.12, vol = 0.5, hiss = 0.3, band = 900 }) {
	const a = audioContext();
	if (!a) return;
	const t = a.currentTime;
	const g = a.createGain();
	g.gain.setValueAtTime(vol, t);
	g.gain.exponentialRampToValueAtTime(0.001, t + dur);
	g.connect(a.destination);
	const o = a.createOscillator();
	o.frequency.setValueAtTime(freq, t);
	o.frequency.exponentialRampToValueAtTime(to, t + dur);
	o.connect(g);
	o.start(t);
	o.stop(t + dur);
	const n = Math.floor(a.sampleRate * dur);
	const buf = a.createBuffer(1, n, a.sampleRate);
	const d = buf.getChannelData(0);
	for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / n) ** 2;
	const src = a.createBufferSource();
	const f = a.createBiquadFilter();
	const loud = a.createGain();
	src.buffer = buf;
	f.type = 'bandpass';
	f.frequency.value = band;
	loud.gain.value = hiss;
	src.connect(f).connect(loud).connect(a.destination);
	src.start(t);
}
const SOUND = {
	jab: () => thump({}),
	heavy: () => thump({ freq: 110, to: 30, dur: 0.28, vol: 0.9, hiss: 0.6, band: 500 }),
	blocked: () => thump({ freq: 220, to: 120, dur: 0.08, vol: 0.3, hiss: 0.2, band: 1600 }),
	parry: () => (thump({ freq: 900, to: 1500, dur: 0.18, vol: 0.2, hiss: 0.4, band: 4000 }), play('hit')),
	swing: () => thump({ freq: 60, to: 50, vol: 0.02, hiss: 0.18, band: 700 }),
	shot: () => play('shot'),
	click: () => play('chips'),
	reload: () => play('shutter'),
	// A goon behind you, near (0..1).
	step: (near) => thump({ freq: 85, to: 50, dur: 0.09, vol: 0.04 + 0.14 * near, hiss: 0.5, band: 500 }),
	// A hand in your pocket: cloth and coins.
	tug: () => (thump({ freq: 90, to: 70, dur: 0.16, vol: 0.25, hiss: 0.9, band: 2600 }), play('chips')),
};

// hands: the canvas your own hands are drawn on; floats: the element for the numbers; wall(from, dir, range):
// how far the first wall is (for guns).
export function makeFightView({ scene, camera, hands, floats, wall = (from, dir, range) => range, guns = false }) {
	const hg = hands.getContext('2d');
	const V = {
		fight: null, // your fight, and you in it
		me: null,
		weapon: 'fists',
		guard: false, // the right button is down
		shake: 0,
		stop: 0, // hit stop: the fight holds its breath this many more seconds
		kick: 0, // the gun's recoil, 1 down to 0
		painAt: -1e9,
		raise: 1, // how far the gun is up, 0 to 1: the barman's comes up slowly
		fist: 1, // which fist the last jab used
	};
	const fx = []; // puffs and tracers: { o, t0, ms, grow, rise }

	// What's drawn for one fighter. fig: false for a player, who has a figure of their own: only the gloves,
	// the warnings and the stars. tint: their gang's colour.
	function makeBody(a, { fig = true, tint = null } = {}) {
		const f = a.prop ? prop(a.prop) : fig ? new T.Figure() : null;
		if (f) f.set({ bot: !a.person, look: a.look, name: a.look }, 'still');
		const b = {
			a, fig: f, group: new THREE.Group(), tint: tint || new THREE.Color(1, 1, 1),
			bar: lifeBar(),
			left: sprite(TEX.glove, 0.26),
			right: sprite(TEX.glove, 0.26),
			pistol: sprite(TEX.pistol, 0.24),
			warn: sprite(TEX.jab, 0.42),
			stars: [0, 1, 2].map(() => sprite(TEX.star, 0.13)),
			line: beam(0xff4040, 0.45),
			flash: -1e9,
		};
		if (f) b.group.add(f.sprite);
		b.group.add(b.bar, b.left, b.right, b.pistol, b.warn, ...b.stars);
		scene.add(b.group, b.line);
		return b;
	}
	// A thing to hit (a sack of flour), moved about like a figure.
	function prop(map) {
		const s = sprite(map, 0.95);
		s.center.set(0.5, 0);
		s.scale.set(0.95, 0.95, 1);
		return { sprite: s, h: 0.95, set() {}, update: () => s.position.set(0, 0, 0) };
	}
	function dropBody(b) {
		scene.remove(b.group, b.line);
		b.bar.drop();
		for (const o of b.group.children) o.material.dispose();
		b.line.material.dispose();
	}
	// A small health bar to hang over somebody. fill(share, ours).
	function lifeBar() {
		const tex = T.canvasTex(30, 6, () => {});
		const s = sprite(tex, 0.12);
		let was = '';
		s.fill = (share, ours) => {
			const n = Math.ceil(share * 28);
			if (was === n + '' + ours) return;
			was = n + '' + ours;
			tex.redraw((g, w, h) => {
				g.fillStyle = '#100a10';
				g.fillRect(0, 0, w, h);
				g.fillStyle = ours ? '#5ad07a' : '#e04a3a';
				g.fillRect(1, 1, n, h - 2);
			});
		};
		s.drop = () => tex.dispose();
		return s;
	}

	const r = new THREE.Vector3(); // the camera's right
	// F: the fight they're in, if it isn't yours: { t, actors }.
	function drawBody(b, now, F = V.fight) {
		r.setFromMatrixColumn(camera.matrixWorld, 0);
		const { a, fig } = b;
		const dt = F.t - a.since;
		const up = C.alive(a) && a.state !== 'floor'; // (floor: down, but it will get up)
		// Everything below is drawn round their feet, for somebody 0.95 m tall, and scaled to their size.
		const big = a.h / 0.95;
		const tall = fig && (a.person ? (fig.h * 0.95) / 1.7 : fig.h); // (a person's sheet is drawn at their own size)
		const lift = a.person ? 0.16 : 0;
		b.group.position.set(a.x, 0, a.z);
		b.group.scale.setScalar(big);
		const near = Math.min(1, Math.hypot(a.x - camera.position.x, a.z - camera.position.z) / 4); // signs over their head stay a sensible size up close
		const f = { x: -Math.sin(a.yaw), z: -Math.cos(a.yaw) }; // toward whoever they're after
		let lean = 0;
		const foe = F.actors.find((x) => x.id === a.target);
		const room = foe ? Math.max(0.2, (C.dist(a, foe) - 0.75) / big) : 1; // a fist stops at your face, not behind it
		if (fig) {
			fig.set({ bot: !a.person, look: a.look, name: a.name }, a.moving && up ? 'walk' : 'still');
			fig.update(now);
			const s = fig.sprite;
			const m = s.material;
			m.rotation = 0;
			s.scale.set(tall, tall, 1);
			if (!up) {
				const k = Math.min(1, dt / 0.35);
				m.rotation = k * (Math.PI / 2) * a.side;
				s.position.y = k * tall * (a.person ? 0.12 : 0.3);
			} else if (a.state === 'windup') {
				const k = Math.min(1, dt / (a.until - a.since));
				lean = -0.16 * k * (a.big ? 1.6 : 1);
				s.scale.set(tall * (1 + 0.1 * k), tall * (1 - 0.12 * k), 1); // crouching into it
			} else if (a.state === 'strike') {
				lean = 0.08;
				s.scale.set(tall * 0.95, tall * 1.08, 1);
			} else if (a.state === 'stagger') m.rotation = Math.sin(now / 45) * 0.16;
			s.position.x += f.x * lean;
			s.position.z += f.z * lean;
			const red = Math.max(0, 1 - (now - b.flash) / 140);
			if (red > 0) m.color.setRGB(1 + red * 1.5, 1 - red * 0.6, 1 - red * 0.6);
			else m.color.copy(b.tint).multiplyScalar(up ? 1 : 0.55);
		}

		// Gloves up; the punching one goes back, then out.
		const hand = (o, side) => {
			let out = 0.32;
			let wide = 0.3;
			let y = 0.42 + Math.sin(now / 170 + side) * 0.02;
			let size = 0.26;
			const punching = side > 0 && ['windup', 'strike'].includes(a.state);
			if (punching && a.state === 'windup') {
				const k = Math.min(1, dt / 0.2);
				out = 0.32 - 0.5 * k;
				wide = 0.3 + 0.2 * k;
				y += (a.big ? 0.5 : 0.2) * k;
				size += (a.big ? 0.2 : 0.06) * k;
			} else if (punching) {
				const k = Math.min(1, dt / (a.until - a.since));
				out = -0.1 + (0.1 + Math.min(1, room)) * k;
				wide = 0.45 * (1 - k);
				y += 0.35;
				size = a.big ? 0.46 : 0.32;
			}
			o.material.map = punching && a.big ? TEX.red : TEX.glove;
			o.visible = up && a.ai !== 'dummy' && !(a.armed && side > 0 && !punching);
			o.scale.set(size, size, 1);
			o.position.set(f.x * out + r.x * wide * side, y + lift, f.z * out + r.z * wide * side);
		};
		hand(b.left, -1);
		hand(b.right, 1);
		const raised = a.state === 'aim';
		b.pistol.visible = up && a.armed && !b.right.visible;
		b.pistol.material.rotation = a.state === 'reload' ? 0.9 : 0;
		b.pistol.position.set(f.x * 0.35 + r.x * 0.32, (raised ? 0.6 : 0.38) + lift, f.z * 0.35 + r.z * 0.32);
		b.line.visible = up && raised;
		if (b.line.visible) {
			const v = { x: -Math.sin(a.aimYaw), z: -Math.cos(a.aimYaw) };
			const far = wall({ x: a.x, y: 0.6, z: a.z }, { x: v.x, y: 0, z: v.z }, 25);
			const y = a.h * 0.63 + lift * big * 0.5;
			stretch(b.line, { x: a.x + b.pistol.position.x * big, y, z: a.z + b.pistol.position.z * big }, { x: a.x + v.x * far, y, z: a.z + v.z * far }, 0.025);
			b.line.material.opacity = a.until - F.t < 0.22 ? 1 : 0.45;
		}
		b.warn.visible = up && (a.state === 'windup' || raised);
		b.warn.material.map = raised ? TEX.aim : a.big ? TEX.heavy : TEX.jab;
		const pop = 0.42 * near * (1 + Math.max(0, 0.6 - dt * 4)) * (a.big && !raised ? 1.35 : 1);
		b.warn.scale.set(pop * 0.45, pop, 1);
		b.warn.position.set(0, 1.12 + 0.18 * near + pop / 2, 0);
		b.bar.visible = !!fig && up && a.hp < a.max;
		b.bar.scale.set(0.6 * near, 0.12 * near, 1);
		b.bar.position.set(0, 1.08, 0);
		b.bar.fill(a.hp / a.max, a.team === 'us');
		const dizzy = (!up && dt < 2.5) || (a.state === 'stagger' && a.until - a.since > 0.5);
		b.stars.forEach((o, k) => {
			o.visible = dizzy;
			const w = now / 260 + (k * Math.PI * 2) / 3;
			o.position.set(Math.cos(w) * 0.3, (up ? 1.0 : 0.62) + Math.sin(w * 2) * 0.03, Math.sin(w) * 0.3);
		});
	}

	// ---------- puffs, tracers, numbers ----------
	function burst(map, h, at, { ms = 160, grow = 0.8, rise = 0 } = {}) {
		const o = sprite(map, h);
		o.position.set(at.x, at.y, at.z);
		scene.add(o);
		fx.push({ o, t0: performance.now(), ms, grow, rise, sx: o.scale.x, sy: o.scale.y, y: at.y });
	}
	function tracer(from, to) {
		const o = beam(0xffe9a0);
		stretch(o, from, to, 0.02);
		scene.add(o);
		fx.push({ o, t0: performance.now(), ms: 70 });
	}
	// Always there: adding a light mid-fight would stutter. (No guns: no light.)
	const muzzle = new THREE.PointLight(0xffc060, 0, 9, 1.5);
	if (guns) scene.add(muzzle);
	let muzzleAt = -1e9;
	function drawFx(now) {
		for (let k = fx.length - 1; k >= 0; k--) {
			const x = fx[k];
			const p = (now - x.t0) / x.ms;
			if (p >= 1) {
				scene.remove(x.o);
				x.o.material.dispose();
				fx.splice(k, 1);
			} else if (x.sx) {
				x.o.scale.set(x.sx * (1 + x.grow * p), x.sy * (1 + x.grow * p), 1);
				x.o.position.y = x.y + x.rise * p;
			}
		}
		muzzle.intensity = now - muzzleAt < 60 ? 25 : 0;
	}
	const tmp = new THREE.Vector3();
	function float(text, cls, at) {
		tmp.set(at.x + (Math.random() - 0.5) * 0.3, at.y, at.z).project(camera);
		if (tmp.z > 1) return;
		const e = document.createElement('span');
		e.textContent = text;
		e.className = cls;
		e.style.left = (tmp.x * 0.5 + 0.5) * innerWidth + 'px';
		e.style.top = (-tmp.y * 0.5 + 0.5) * innerHeight + 'px';
		floats.append(e);
		e.animate([{ transform: 'translate(-50%, 0) scale(1.4)' }, { transform: 'translate(-50%, -30px) scale(1)', offset: 0.3 }, { transform: 'translate(-50%, -70px)', opacity: 0 }], 700).onfinish = () => e.remove();
	}
	// Every puff gone at once: a new fight.
	const clearFx = () => fx.splice(0).forEach((x) => scene.remove(x.o));

	// What happened in your fight since the last call, seen and heard. Returns the events.
	function happened(now) {
		const { fight, me } = V;
		const all = C.drain(fight);
		for (const e of all) {
			const on = fight.actors.find((a) => a.id === e.on);
			const by = fight.actors.find((a) => a.id === e.by);
			const mine = by === me;
			// A little in front of them, as you see it.
			const at = on && { x: on.x + (me.x - on.x) * 0.15, y: on.h * 0.65, z: on.z + (me.z - on.z) * 0.15 };
			if (e.kind === 'hit') {
				const heavy = e.how === 'heavy';
				const gun = e.how === 'body' || e.how === 'head';
				SOUND[heavy ? 'heavy' : 'jab']();
				if (on === me) {
					V.painAt = now;
					V.shake = Math.max(V.shake, heavy ? 0.09 : 0.04);
				} else {
					bodies.get(on.id).flash = now;
					burst(TEX.puff, heavy ? 0.6 : 0.35, at);
					float(e.down ? 'KO' : e.how === 'head' ? `${e.n}!` : e.n, e.down || e.how === 'head' || heavy ? 'crit' : '', { ...at, y: on.h * 1.05 });
					if (e.disarmed) float('gun gone', 'soft', { ...at, y: on.h * 0.8 });
					if (e.down && on.ai === 'dummy') on.upAt = fight.t + 1.5;
				}
				if (mine && !gun) {
					V.stop = heavy ? 0.1 : 0.045;
					V.shake = Math.max(V.shake, heavy ? 0.05 : 0.015);
				}
			} else if (e.kind === 'blocked') {
				SOUND.blocked();
				if (on === me) V.shake = Math.max(V.shake, 0.015);
			} else if (e.kind === 'parry') {
				SOUND.parry();
				V.stop = 0.09;
				float('PARRY', 'crit', { x: by.x, y: by.h * 1.05, z: by.z });
			} else if (e.kind === 'swing') {
				SOUND.swing();
				if (mine && !e.heavy) V.fist = -V.fist;
			} else if (e.kind === 'shot') {
				SOUND.shot();
				const from = mine ? new THREE.Vector3(0.16, -0.14, -0.5).applyMatrix4(camera.matrixWorld) : { x: by.x - Math.sin(by.yaw) * 0.45, y: by.h * 0.63, z: by.z - Math.cos(by.yaw) * 0.45 };
				tracer(from, e.to);
				muzzle.position.set(from.x, from.y, from.z);
				muzzleAt = now;
				if (mine) {
					V.kick = 1;
					camera.rotation.x = Math.min(1.5, camera.rotation.x + 0.022);
				} else burst(TEX.flash, 0.35, from, { ms: 70 });
				if (!e.on) burst(TEX.dust, 0.2, e.to, { ms: 350, grow: 1.5, rise: 0.2 });
			} else if (e.kind === 'again') float('UP AGAIN', 'crit', { x: on.x, y: on.h, z: on.z });
			else if (mine && SOUND[e.kind]) SOUND[e.kind]();
		}
		return all;
	}

	// ---------- your hands ----------
	let gunUp = 0; // 0: fists, 1: gun, and between them the swap
	let guardUp = 0;
	let up = 0; // the hands coming up into view
	// on: your hands are up. speed and bob: how you're walking.
	function drawHands(dt, { on = true, speed = 0, bob = 0 } = {}) {
		const { fight, me, weapon, guard, kick, fist } = V;
		const W = hands.width;
		hg.clearRect(0, 0, W, hands.height);
		up += Math.sign((on ? 1 : 0) - up) * Math.min(dt * 3.5, Math.abs((on ? 1 : 0) - up));
		if (!me || !up || !C.alive(me)) return;
		hg.imageSmoothingEnabled = false;
		const k = hands.height / 240; // drawn for a 240 pixel high view
		const swap = (weapon === 'gun' ? 1 : 0) - gunUp;
		gunUp += Math.sign(swap) * Math.min(dt * 7, Math.abs(swap));
		guardUp += ((guard ? 1 : 0) - guardUp) * (1 - Math.exp(-22 * dt));
		const sway = Math.sin(bob * Math.PI) * 2;
		const dip = Math.abs(Math.cos(bob * Math.PI)) * Math.min(1, speed) * 2;
		const put = (img, x, y, s, flip = false) => {
			const w = Math.round(img.width * s * k);
			hg.save();
			hg.translate(Math.round(W / 2 + x * k), Math.round((y + (1 - up) * 110) * k));
			if (flip) hg.scale(-1, 1);
			hg.drawImage(img, -Math.round(w / 2), 0, w, Math.round(img.height * s * k));
			hg.restore();
		};
		const t = fight.t - me.since;
		if (gunUp < 1) for (const side of [-1, 1]) {
			let x = 78 - 44 * guardUp;
			let y = 172 - 44 * guardUp + gunUp * 90 + dip + (me.state === 'stagger' ? 40 : 0);
			let s = 1.15;
			let out = 0;
			if (me.state === 'jab' && side === fist) out = t < 0.09 ? t / 0.09 : Math.max(0, 1 - (t - 0.09) / 0.18);
			if (me.state === 'heavy' && side === 1) {
				// Back and low while it winds up, then right across.
				const back = Math.min(1, t / 0.24);
				if (t < 0.24) {
					x += 30 * back;
					y += 24 * back;
					s += 0.25 * back;
				} else out = t < 0.34 ? (t - 0.24) / 0.1 : Math.max(0, 1 - (t - 0.34) / 0.36);
			}
			x += (4 - x) * out;
			y += (112 - y) * out;
			s *= 1 - 0.22 * out;
			put(FIST, side * x + sway, y, s, side < 0);
		}
		if (gunUp > 0) {
			const down = me.state === 'reload' ? Math.sin(Math.min(1, t / C.GUN.reload) * Math.PI) * 80 : 0;
			const x = 74 - 34 * guardUp + sway;
			put(REVOLVER, x, 150 + (1 - gunUp) * 100 + (1 - V.raise) * 75 + dip + down - kick * 14, 1.1 + kick * 0.12);
			if (kick > 0.7) put(FLASH, x - 17, 134 - kick * 14, 1.6);
		}
	}

	const bodies = new Map(); // actor id -> what's drawn for them, in your fight
	return Object.assign(V, { bodies, makeBody, dropBody, drawBody, lifeBar, burst, float, drawFx, clearFx, happened, drawHands, TEX, sound: SOUND });
}
