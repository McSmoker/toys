// Experiment: the casino floor in first person. A test room only: walk around with WASD and the
// mouse, walk up to a table and sit down. Nothing here talks to the real game yet.
// three.js draws the room; the pixel art stands in it as flat sprites that always face you.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const PIXEL = 3; // draw at a third of the screen's size and blow it up, for the pixel look
const EYE = 1.6; // metres
const SIT_EYE = 1.25;
const WALK = 3.2; // metres a second
const HURRY = 5.5;
const RADIUS = 0.35; // how wide you are, for bumping into things
const REACH = 3; // how far away a table can be and still be sat at
const ROOM = { x: 12, z: 8, h: 4 }; // half width, half depth, height

// ---- renderer, scene, camera -------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x120a14);
scene.fog = new THREE.Fog(0x120a14, 10, 28);

const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
camera.position.set(0, EYE, 6);

function resize() {
	const w = innerWidth;
	const h = innerHeight;
	renderer.setSize(Math.ceil(w / PIXEL), Math.ceil(h / PIXEL), false);
	camera.aspect = w / h;
	camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---- textures ----------------------------------------------------------------------------
const loader = new THREE.TextureLoader();
function pixelTex(t) {
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.NearestFilter;
	t.generateMipmaps = false;
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}
const load = (src, onLoad) => pixelTex(loader.load(src, onLoad));

// A small texture painted on a canvas, for the carpet, the felt and the signs.
function canvasTex(w, h, paint) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	paint(c.getContext('2d'), w, h);
	return pixelTex(new THREE.CanvasTexture(c));
}

const carpet = canvasTex(16, 16, (g) => {
	g.fillStyle = '#5a1630';
	g.fillRect(0, 0, 16, 16);
	g.fillStyle = '#7a2440';
	for (let i = 0; i < 16; i += 8) for (let j = 0; j < 16; j += 8) if ((i + j) % 16 === 0) g.fillRect(i, j, 8, 8);
	g.fillStyle = '#d8a83a';
	g.fillRect(7, 7, 2, 2);
	g.fillRect(15, 15, 1, 1);
});
carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
carpet.repeat.set(ROOM.x, ROOM.z);

const felt = canvasTex(8, 8, (g) => {
	g.fillStyle = '#1f6b3a';
	g.fillRect(0, 0, 8, 8);
	g.fillStyle = '#237a42';
	g.fillRect(0, 0, 4, 4);
	g.fillRect(4, 4, 4, 4);
});
felt.wrapS = felt.wrapT = THREE.RepeatWrapping;
felt.repeat.set(6, 6);

function signTex(title, line2) {
	return canvasTex(128, 40, (g, w, h) => {
		g.fillStyle = '#1a0f08';
		g.fillRect(0, 0, w, h);
		g.strokeStyle = '#ffd84a';
		g.lineWidth = 2;
		g.strokeRect(1, 1, w - 2, h - 2);
		g.textAlign = 'center';
		g.fillStyle = '#ffd84a';
		g.font = 'bold 13px monospace';
		g.fillText(title, w / 2, 17);
		g.fillStyle = '#f4e4c0';
		g.font = '10px monospace';
		g.fillText(line2, w / 2, 32);
	});
}

// ---- the room ----------------------------------------------------------------------------
const solids = []; // boxes you can't walk through: { x0, x1, z0, z1 }
const solid = (x0, x1, z0, z1) => solids.push({ x0, x1, z0, z1 });

const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), new THREE.MeshLambertMaterial({ map: carpet }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), new THREE.MeshLambertMaterial({ color: 0x1c1018 }));
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = ROOM.h;
scene.add(ceiling);

const wallMat = new THREE.MeshLambertMaterial({ color: 0x3a1a2a });
const trimMat = new THREE.MeshLambertMaterial({ color: 0xb88a2a });
function wall(w, x, z, rotY) {
	const m = new THREE.Mesh(new THREE.PlaneGeometry(w, ROOM.h), wallMat);
	m.position.set(x, ROOM.h / 2, z);
	m.rotation.y = rotY;
	scene.add(m);
	const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.04), trimMat);
	trim.position.set(x, 1.1, z);
	trim.rotation.y = rotY;
	scene.add(trim);
}
wall(ROOM.x * 2, 0, -ROOM.z, 0);
wall(ROOM.x * 2, 0, ROOM.z, Math.PI);
wall(ROOM.z * 2, -ROOM.x, 0, Math.PI / 2);
wall(ROOM.z * 2, ROOM.x, 0, -Math.PI / 2);
solid(-99, 99, -99, -ROOM.z);
solid(-99, 99, ROOM.z, 99);
solid(-99, -ROOM.x, -99, 99);
solid(ROOM.x, 99, -99, 99);

scene.add(new THREE.HemisphereLight(0xffe0c0, 0x301020, 1.1));

// ---- sprites -----------------------------------------------------------------------------
// A sprite cut from a sheet, standing with its feet on the floor. Sheets are cols × rows frames;
// `feet` is how far up from the frame's bottom the feet are, as a share of the frame.
const animated = [];
function sheetSprite(src, { cols, rows, row = 0, n = 1, height, feet = 0, x, z, ms = 110 }) {
	const tex = load(src);
	tex.repeat.set(1 / cols, 1 / rows);
	tex.offset.set(0, 1 - (row + 1) / rows);
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, alphaTest: 0.5, fog: true }));
	s.center.set(0.5, feet);
	s.scale.set(height, height, 1);
	s.position.set(x, 0, z);
	scene.add(s);
	if (n > 1) animated.push({ tex, cols, n, ms, t0: Math.random() * 5000 });
	return s;
}

// Sheets are 68 px frames, ten across, with the feet 57 px down. Rows as in js/sprites.js.
const LOOKS = ['berry', 'biscuit', 'jazz', 'kuma', 'mochi', 'plum', 'pops', 'ribbit', 'anne', 'ribbitneo'];
const ANIM = { still: [0, 1], cheer: [1, 9], drink: [2, 9], type: [5, 10], walk: [6, 8], roll: [7, 9] };
function person(look, anim, x, z) {
	const [row, n] = ANIM[anim];
	return sheetSprite(`img/people/${look}.png`, { cols: 10, rows: 9, row, n, height: 2.1, feet: 11 / 68, x, z });
}

// A single picture standing on the floor, sized from its own width and height.
function prop(src, height, x, z) {
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: load(src, (t) => s.scale.set((height * t.image.width) / t.image.height, height, 1)), alphaTest: 0.5 }));
	s.center.set(0.5, 0);
	s.scale.set(height, height, 1);
	s.position.set(x, 0, z);
	scene.add(s);
	return s;
}

// ---- tables ------------------------------------------------------------------------------
const TABLES = [
	{ title: 'Street Dice', line2: 'min 20 · 3/8', dice: true, seats: 8 },
	{ title: 'Seven Card Stud', line2: 'ante 5 · 2/8', seats: 8 },
	{ title: 'Five Card Draw', line2: 'blinds 10/20 · 3/6', seats: 6 },
	{ title: 'Blackjack', line2: 'bet 50 · 2/6', seats: 6 },
];
const tableMeshes = [];
const woodMat = new THREE.MeshLambertMaterial({ color: 0x6b3a1a });
const feltMat = new THREE.MeshLambertMaterial({ map: felt });
let lookIdx = 0;

TABLES.forEach((t, k) => {
	const cx = -7.5 + k * 5;
	const cz = -1;
	const rx = t.dice ? 1.5 : 1.3;
	const rz = t.dice ? 0.8 : 0.85;
	const group = new THREE.Group();
	group.position.set(cx, 0, cz);
	if (t.dice) {
		const rail = new THREE.Mesh(new THREE.BoxGeometry(rx * 2 + 0.2, 0.82, rz * 2 + 0.2), woodMat);
		rail.position.y = 0.41;
		const top = new THREE.Mesh(new THREE.BoxGeometry(rx * 2 - 0.1, 0.02, rz * 2 - 0.1), feltMat);
		top.position.y = 0.83;
		group.add(rail, top);
	} else {
		const rail = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.12, 32), woodMat);
		rail.scale.set(rx + 0.1, 1, rz + 0.1);
		rail.position.y = 0.76;
		const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.13, 32), feltMat);
		top.scale.set(rx - 0.05, 1, rz - 0.05);
		top.position.y = 0.77;
		const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 0.72, 8), woodMat);
		leg.position.y = 0.36;
		group.add(rail, top, leg);
	}
	group.traverse((m) => (m.userData.table = t));
	scene.add(group);
	tableMeshes.push(group);
	solid(cx - rx - 0.1, cx + rx + 0.1, cz - rz - 0.1, cz + rz + 0.1);

	// A sign hanging above, readable from any side.
	const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(t.title, t.line2), fog: false }));
	sign.scale.set(1.9, 0.6, 1);
	sign.position.set(cx, 2.7, cz);
	scene.add(sign);

	const lamp = new THREE.PointLight(0xffd8a0, 6, 6, 1.5);
	lamp.position.set(cx, 3.2, cz);
	scene.add(lamp);

	// Seats round the oval. The ones on the far side get someone in them; the near ones stay free for you.
	t.center = new THREE.Vector3(cx, 0.8, cz);
	t.seatSpots = [];
	for (let s = 0; s < t.seats; s++) {
		const a = (s / t.seats) * Math.PI * 2 + Math.PI / t.seats;
		const sx = cx + Math.cos(a) * (rx + 0.45);
		const sz = cz + Math.sin(a) * (rz + 0.45);
		if (sz < cz) person(LOOKS[lookIdx++ % LOOKS.length], t.dice && s === 1 ? 'roll' : s % 2 ? 'type' : 'still', sx, sz);
		else t.seatSpots.push(new THREE.Vector3(sx, 0, sz));
	}
});

// ---- the bar, the bank, the plants -------------------------------------------------------
const bar = new THREE.Mesh(new THREE.BoxGeometry(8, 1.1, 0.8), woodMat);
bar.position.set(4, 0.55, -6.6);
scene.add(bar);
solid(0, 8, -7, -6.2);
const barSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('The Bar', 'drinks & hustle cards'), fog: false }));
barSign.scale.set(1.9, 0.6, 1);
barSign.position.set(4, 2.6, -7.2);
scene.add(barSign);
person('pops', 'drink', 2.5, -5.6);
sheetSprite('img/cat.png', { cols: 10, rows: 3, row: 0, n: 10, height: 0.7, x: 6.5, z: -5.8, ms: 160 });

const bankWin = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.95), new THREE.MeshLambertMaterial({ map: load('img/bank-window.png'), transparent: true, alphaTest: 0.5 }));
bankWin.position.set(-ROOM.x + 0.02, 1.4, 3);
bankWin.rotation.y = Math.PI / 2;
scene.add(bankWin);
const bankSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex('Bank', 'your money'), fog: false }));
bankSign.scale.set(1.5, 0.48, 1);
bankSign.position.set(-ROOM.x + 0.3, 2.8, 3);
scene.add(bankSign);

prop('img/props/palm.png', 2, -11, -7);
prop('img/props/monstera.png', 1.6, 11, -7);
prop('img/props/floorlamp.png', 2, -11, 7);
prop('img/props/snakeplant.png', 1.3, 11, 7);
prop('img/props/door.png', 2.6, 0, ROOM.z - 0.05);
for (const [x, z] of [[-11, -7], [11, -7], [-11, 7], [11, 7]]) solid(x - 0.4, x + 0.4, z - 0.4, z + 0.4);

// ---- controls ----------------------------------------------------------------------------
const controls = new PointerLockControls(camera, document.body);
const cover = document.getElementById('cover');
const promptEl = document.getElementById('prompt');
const seatedEl = document.getElementById('seated');

// Browsers only lock the mouse after a click, so the game starts on one.
cover.addEventListener('click', () => controls.lock());
controls.addEventListener('lock', () => (cover.hidden = true));
controls.addEventListener('unlock', () => (cover.hidden = false));

const keys = new Set();
addEventListener('keydown', (e) => {
	keys.add(e.code);
	if (e.code === 'KeyE' && controls.isLocked) use();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('mousedown', (e) => {
	if (controls.isLocked && e.button === 0) use();
});

// ---- sitting down ------------------------------------------------------------------------
let seated = null; // { table, from: standing position }
let aimed = null; // the table in reach under the crosshair
let tween = null; // { from, to, t } for walking into and out of a seat
const ray = new THREE.Raycaster();
ray.far = REACH;

function use() {
	if (tween) return;
	if (seated) return stand();
	if (aimed) sit(aimed);
}

function sit(t) {
	// The free seat nearest to you.
	const me = camera.position;
	const spot = t.seatSpots.reduce((a, b) => (a.distanceToSquared(me) < b.distanceToSquared(me) ? a : b));
	seated = { table: t, from: me.clone() };
	moveTo(new THREE.Vector3(spot.x, SIT_EYE, spot.z), t.center);
	seatedEl.hidden = false;
	seatedEl.innerHTML = `You sit down at <b>${t.title}</b>.<br><small>Here the real table screen would open. E or click to stand up.</small>`;
}

function stand() {
	const back = seated.from;
	seated = null;
	seatedEl.hidden = true;
	moveTo(new THREE.Vector3(back.x, EYE, back.z), null);
}

// Glide the camera somewhere over a third of a second, turning to face `look` if given.
function moveTo(to, look) {
	const q0 = camera.quaternion.clone();
	let q1 = q0;
	if (look) {
		const m = new THREE.Matrix4().lookAt(to, look, camera.up);
		q1 = new THREE.Quaternion().setFromRotationMatrix(m);
	}
	tween = { p0: camera.position.clone(), p1: to, q0, q1, t: 0 };
	controls.enabled = false; // the mouse can't fight the glide
}

// ---- walking -----------------------------------------------------------------------------
const vel = new THREE.Vector3();
let bob = 0;

function blocked(x, z) {
	return solids.some((b) => x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS);
}

function walk(dt) {
	const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
	const side = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
	const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? HURRY : WALK;

	const dir = new THREE.Vector3();
	camera.getWorldDirection(dir);
	dir.y = 0;
	dir.normalize();
	const right = new THREE.Vector3(-dir.z, 0, dir.x);
	const want = dir.multiplyScalar(fwd).add(right.multiplyScalar(side));
	if (want.lengthSq() > 0) want.normalize().multiplyScalar(speed);

	// Ease toward the wanted speed, so starting and stopping don't feel like a light switch.
	vel.lerp(want, 1 - Math.exp(-12 * dt));

	// Move one axis at a time, so you slide along a table instead of sticking to it.
	const p = camera.position;
	const nx = p.x + vel.x * dt;
	if (!blocked(nx, p.z)) p.x = nx;
	else vel.x = 0;
	const nz = p.z + vel.z * dt;
	if (!blocked(p.x, nz)) p.z = nz;
	else vel.z = 0;

	const moving = vel.length();
	bob += moving * dt * 2.2;
	p.y = EYE + (moving > 0.2 ? Math.sin(bob * Math.PI) * 0.035 : 0);
}

function aim() {
	ray.setFromCamera(new THREE.Vector2(0, 0), camera);
	const hit = ray.intersectObjects(tableMeshes, true)[0];
	aimed = hit ? hit.object.userData.table : null;
	promptEl.textContent = seated || tween ? '' : aimed ? `E · sit at ${aimed.title}` : '';
}

// ---- the loop ----------------------------------------------------------------------------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
	const dt = Math.min(clock.getDelta(), 0.05);
	const now = performance.now();

	if (tween) {
		tween.t = Math.min(1, tween.t + dt / 0.35);
		const e = tween.t * tween.t * (3 - 2 * tween.t);
		camera.position.lerpVectors(tween.p0, tween.p1, e);
		camera.quaternion.slerpQuaternions(tween.q0, tween.q1, e);
		if (tween.t === 1) {
			tween = null;
			controls.enabled = true;
		}
	} else if (controls.isLocked && !seated) {
		walk(dt);
	}
	if (controls.isLocked) aim();

	for (const a of animated) {
		const f = Math.floor((now + a.t0) / a.ms) % a.n;
		a.tex.offset.x = f / a.cols;
	}
	renderer.render(scene, camera);
});
