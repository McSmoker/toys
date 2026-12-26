// The town in first person: walk with WASD and the mouse, sit at a table in the casino or the card
// room and play there, walk into the other places (fps-town.js builds them) and use them. three.js draws the room; the pixel art stands
// in it as flat sprites that always face you, rendered at a third of the screen's size.
// Everything you see comes from the room's views (the same ones the 2D screens draw, see app.js) and
// from where everyone stands (positions, sent beside the views); everything you do is one of the
// messages the 2D screens send. Started by app.js on a computer with a mouse.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import * as F from './floor3d.js';
import * as T from './fps-tex.js';
import { Felt, ChipStack, Wheel, pickCard, rouletteFelt, spotBox } from './fps-felt.js';
import { makeHud } from './fps-hud.js';
import { makePhone } from './phone.js';
import { makeStamp } from './burst.js';
import { TableButtons, readActions } from './fps-buttons.js';
import { play, setRoute, audioContext } from './sound.js';
import { INTERNS, LOOKS } from './art-data.js';
import { internFor, lookFor, GOON_LOOKS } from './sprites.js';
import { spotMove, spotText } from './ui-casino.js';
import * as Gang from './gang.js';
import * as Town from './town.js';
import { buildTown, TOWN_IMAGES } from './fps-town.js';
import { makeFights, GOON_H } from './fps-fight.js';

// The walking, from the test room (fps.html): keep these as they are.
const PIXEL = 3; // draw at a third of the screen's size and blow it up, for the pixel look
const EYE = 1.6; // metres
const SIT_EYE = 1.25;
const WALK = 3.2; // metres a second
const HURRY = 5.5;
const RADIUS = 0.35; // how wide you are, for bumping into things
const REACH = 3; // how far away a table can be and still be sat at
const ROOM = F.ROOM;

// For tests: ?fpsdebug exposes window.fps and fakes the pointer lock; ?fpsdebug=real keeps the real one.
const DEBUG_HOOKS = new URLSearchParams(location.search).has('fpsdebug');
const DEBUG = DEBUG_HOOKS && new URLSearchParams(location.search).get('fpsdebug') !== 'real';
const SENS_KEY = 'casinonight-mouse';
const INTERP_MS = 130; // other players are drawn this far in the past, between the positions they sent

export async function startWorld(hooks) {
	await T.preload([...T.SHEETS, ...TOWN_IMAGES]);
	// The cards in the corner panel, painted sharp like the ones on the felt (css/fps.css).
	document.documentElement.style.setProperty('--cards-sheet', `url(${T.cardSheetUrl()})`);

	// ---- renderer, scene, camera ---------------------------------------------------------
	// Two passes: the room at a third of the screen's size into `low` (its colour and its depth), blown up
	// onto the full-size canvas; then text and cards (textures marked sharp) at full resolution on top,
	// hidden behind whatever stands in front of them by the room's depth.
	const renderer = new THREE.WebGLRenderer({ antialias: false });
	renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
	renderer.domElement.id = 'fps-canvas';
	document.body.prepend(renderer.domElement);
	const lowTarget = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(1, 1) });
	const low = lowTarget();
	const blit = new THREE.Mesh(
		new THREE.PlaneGeometry(2, 2),
		new THREE.ShaderMaterial({
			uniforms: { tColor: { value: low.texture }, tDepth: { value: low.depthTexture }, near: { value: 0 }, far: { value: 1 } },
			vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
			fragmentShader: `#include <packing>
				uniform sampler2D tColor; uniform sampler2D tDepth; uniform float near; uniform float far; varying vec2 vUv;
				void main() {
					gl_FragColor = texture2D(tColor, vUv);
					float d = texture2D(tDepth, vUv).x;
					// A little farther than the room really is, so a card lying on the felt isn't cut by the blocky depth.
					gl_FragDepth = d >= 1.0 ? 1.0 : viewZToPerspectiveDepth(perspectiveDepthToViewZ(d, near, far) * 1.02, near, far);
					#include <colorspace_fragment>
				}`,
			depthTest: true,
			depthWrite: true,
			depthFunc: THREE.AlwaysDepth,
		}),
	);
	blit.frustumCulled = false;
	const blitScene = new THREE.Scene();
	blitScene.add(blit);
	const blitCam = new THREE.OrthographicCamera();
	const SHARP = 1; // the layer drawn in the full-resolution pass
	// `cam` and `into`: the phone's camera draws its own view through here (see The phone's camera).
	function draw(cam = camera, into = low) {
		// Sort everything into its pass (cards change texture, signs come and go): lights shine in both.
		scene.traverse((o) => {
			if (o.isLight) o.layers.enableAll();
			else if (o.material) o.layers.set(o.material.map?.userData?.sharp ? SHARP : 0);
		});
		blit.material.uniforms.tColor.value = into.texture;
		blit.material.uniforms.tDepth.value = into.depthTexture;
		blit.material.uniforms.near.value = cam.near;
		blit.material.uniforms.far.value = cam.far;
		cam.layers.set(0);
		renderer.setRenderTarget(into);
		renderer.render(scene, cam);
		renderer.setRenderTarget(null);
		renderer.render(blitScene, blitCam);
		cam.layers.set(SHARP);
		const bg = scene.background;
		scene.background = null;
		renderer.autoClear = false;
		renderer.render(scene, cam);
		renderer.autoClear = true;
		scene.background = bg;
		cam.layers.set(0);
	}

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x120a14);
	scene.fog = new THREE.Fog(0x120a14, 22, 80);

	const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 140);
	camera.position.set(Town.SPAWN.x, EYE, Town.SPAWN.z);
	camera.lookAt(Town.SPAWN.look.x, EYE, Town.SPAWN.look.z);
	scene.add(camera);

	function resize() {
		const w = innerWidth;
		const h = innerHeight;
		renderer.setSize(w, h, false);
		low.setSize(Math.ceil(w / PIXEL), Math.ceil(h / PIXEL));
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
	}
	addEventListener('resize', resize);
	resize();

	// ---- textures --------------------------------------------------------------------------
	const canvasTex = T.canvasTex;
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

	// The dice table's felt: the shooter's FOR box on the left, the AGAINST box on the right.
	const diceFelt = canvasTex(124, 68, (g, w, h) => {
		for (let x = 0; x < w; x += 4) for (let y = 0; y < h; y += 4) {
			g.fillStyle = (x + y) % 8 ? '#1f6b3a' : '#237a42';
			g.fillRect(x, y, 4, 4);
		}
		const box = (cx, col) => {
			g.strokeStyle = col;
			g.lineWidth = 2;
			g.strokeRect(cx - 9, h / 2 - 8, 18, 16);
		};
		box(w / 2 - 15, '#e05050');
		box(w / 2 + 15, '#5080e0');
		g.fillStyle = '#d8c890';
		g.fillRect(4, 4, w - 8, 1);
		g.fillRect(4, h - 5, w - 8, 1);
	});

	function paintSign(g, w, h, { title, line2, line3, flash, raised, hot }) {
		g.fillStyle = flash ? '#6a1010' : '#1a0f08';
		g.fillRect(0, 0, w, h);
		g.strokeStyle = hot ? '#ff7a40' : raised ? '#ffb050' : '#ffd84a';
		g.lineWidth = 2;
		g.strokeRect(1, 1, w - 2, h - 2);
		g.textAlign = 'center';
		g.fillStyle = '#ffd84a';
		g.font = 'bold 13px monospace';
		g.fillText(title, w / 2, 16, w - 8); // squeezed to fit, never cut off
		g.fillStyle = '#f4e4c0';
		g.font = '10px monospace';
		g.fillText(line2, w / 2, 30, w - 8);
		if (line3) {
			g.fillStyle = raised ? '#ffb050' : '#c8d8a0';
			g.fillText(line3, w / 2, 43, w - 8);
		}
	}
	const signTex = (title, line2, line3 = '') => canvasTex(128, 48, (g, w, h) => paintSign(g, w, h, { title, line2, line3 }), { sharp: true });

	// ---- the room --------------------------------------------------------------------------
	const solids = []; // boxes you can't walk through: { x0, x1, z0, z1 }
	const solid = (x0, x1, z0, z1) => (solids.push({ x0, x1, z0, z1 }), solids[solids.length - 1]);

	const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), new THREE.MeshLambertMaterial({ map: carpet }));
	floor.rotation.x = -Math.PI / 2;
	floor.position.y = 0.008;
	scene.add(floor);

	const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), new THREE.MeshLambertMaterial({ color: 0x1c1018 }));
	ceiling.rotation.x = Math.PI / 2;
	ceiling.position.y = ROOM.h;
	scene.add(ceiling);

	// The casino's walls (with the door onto the street) come with the town's buildings below.
	const trimMat = new THREE.MeshLambertMaterial({ color: 0xb88a2a });
	const hemi = new THREE.HemisphereLight(0xffe0c0, 0x301020, 1.1);
	scene.add(hemi);

	// A flat picture on a wall (or anywhere): width w, its height from the picture.
	function picture(src, w, x, y, z, rotY = 0, opts = {}) {
		const tex = T.image(src);
		const h = (w * tex.image.height) / tex.image.width;
		const Mat = opts.lit === false ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new Mat({ map: tex, transparent: true, alphaTest: 0.5, side: opts.side || THREE.FrontSide }));
		m.position.set(x, y, z);
		m.rotation.y = rotY;
		scene.add(m);
		return m;
	}
	// A picture standing on the floor that always faces you, sized from its own width and height.
	function prop(src, height, x, z) {
		const tex = T.image(src);
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, alphaTest: 0.5 }));
		s.center.set(0.5, 0);
		const w = (height * tex.image.width) / tex.image.height;
		s.scale.set(w, height, 1);
		// It turns to face you: kept far enough off the walls that it never cuts into one.
		const c = Town.clearOfWalls(x, z, w * 0.42);
		s.position.set(c.x, 0, c.z);
		scene.add(s);
		return s;
	}
	function hangingSign(tex, w, x, y, z) {
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false }));
		s.scale.set(w, (w * tex.image.height) / tex.image.width, 1);
		s.position.set(x, y, z);
		scene.add(s);
		return s;
	}

	const woodMat = new THREE.MeshLambertMaterial({ color: 0x6b3a1a });
	const feltMat = new THREE.MeshLambertMaterial({ map: felt });
	const interactive = []; // what the crosshair can land on

	const P = F.PLACES;
	// The neon sign, the standings board.
	picture('img/neon-sign.png', 5, P.neon.x, 3.0, -ROOM.z + 0.1, 0, { lit: false });
	const neonGlow = new THREE.PointLight(0xff60c0, 3, 6, 1.5);
	neonGlow.position.set(0, 3, -ROOM.z + 0.8);
	scene.add(neonGlow);
	const boardTex = canvasTex(128, 96, () => {}, { sharp: true });
	const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.95), new THREE.MeshBasicMaterial({ map: boardTex }));
	board.position.set(P.board.x, 2.0, -ROOM.z + 0.1);
	scene.add(board);

	// The bar is its own building next door now (fps-town.js); its old corner is floor space.

	// Plants, a lamp and the door, where the 2D floor has them.
	prop('img/props/palm.png', 2.2, ROOM.x - 1.6, -ROOM.z + 0.9);
	prop('img/props/monstera.png', 1.6, ROOM.x - 0.9, 5.5);
	prop('img/props/floorlamp.png', 2, ROOM.x - 0.6, -2.5);
	prop('img/props/snakeplant.png', 1.3, -ROOM.x + 0.6, -ROOM.z + 0.8);
	for (const [x, z] of [[ROOM.x - 1.6, -ROOM.z + 0.9], [ROOM.x - 0.9, 5.5], [ROOM.x - 0.6, -2.5], [-ROOM.x + 0.6, -ROOM.z + 0.8]]) solid(x - 0.4, x + 0.4, z - 0.4, z + 0.4);

	// The cat, by the palm: it sits, and now and then it naps.
	const cat = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.cut('img/cat.png', 0, 0, 64, 64), alphaTest: 0.5 }));
	cat.center.set(0.5, 0.05);
	cat.scale.set(0.8, 0.8, 1);
	cat.position.set(ROOM.x - 2.6, 0, -ROOM.z + 2.2);
	scene.add(cat);

	// The rest of the town: the street, the other buildings, the sky, the cop.
	const town = buildTown({ scene, solid, interactive, picture, prop, hangingSign, paintSign, canvasTex, woodMat, trimMat, hemi });
	const { jailSign } = town;
	const J = Town.SPOTS.police.cell;

	// The chalk outline for the dead.
	const outlineTex = canvasTex(32, 16, (g) => {
		g.strokeStyle = '#f0f0f0';
		g.lineWidth = 1;
		g.beginPath();
		g.ellipse(16, 8, 14, 6, 0, 0, Math.PI * 2);
		g.stroke();
	});

	// ---- tables ----------------------------------------------------------------------------
	class TableObj {
		constructor(s, k, n) {
			this.id = s.id;
			this.eye = s.game === 'roulette' ? 1.75 : SIT_EYE; // at the wheel you stand up to see the layout
			this.game = s.game;
			this.max = s.max;
			this.at = F.tableSpot(k, n, s.id);
			this.shape = F.shapeOf(s.game);
			const { rx, rz } = this.shape;
			const cx = this.at.x;
			const cz = this.at.z;
			const group = new THREE.Group();
			group.position.set(cx, 0, cz);
			if (this.shape.box) {
				const rail = new THREE.Mesh(new THREE.BoxGeometry(rx * 2 + 0.2, 0.82, rz * 2 + 0.2), woodMat);
				rail.position.y = 0.41;
				const top = new THREE.Mesh(new THREE.BoxGeometry(rx * 2 - 0.1, 0.02, rz * 2 - 0.1), [feltMat, feltMat, s.game === 'roulette' ? feltMat : new THREE.MeshLambertMaterial({ map: diceFelt }), feltMat, feltMat, feltMat]);
				top.position.y = 0.83;
				group.add(rail, top);
				this.feltY = 0.842;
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
				this.feltY = 0.836;
			}
			group.traverse((m) => (m.userData.table = this));
			scene.add(group);
			this.group = group;
			interactive.push(...group.children);
			solid(cx - rx - 0.1, cx + rx + 0.1, cz - rz - 0.1, cz + rz + 0.1);

			// The wheel, and the light on the spot you aim at.
			this.wheel = null;
			if (s.game === 'roulette') {
				this.wheel = new Wheel(scene, this.at, this.feltY);
				// The layout: a cloth of its own, so it's drawn sharp.
				const cloth = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2 - 0.1, rz * 2 - 0.1), new THREE.MeshBasicMaterial({ map: rouletteFelt(rx * 2 - 0.1, rz * 2 - 0.1), color: 0xb8b8b8 }));
				cloth.rotation.x = -Math.PI / 2;
				cloth.position.set(cx, this.feltY + 0.0005, cz);
				scene.add(cloth);
				this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.4, depthWrite: false }));
				this.glow.rotation.x = -Math.PI / 2;
				this.glow.visible = false;
				scene.add(this.glow);
			}

			// A sign hanging above, readable from any side.
			this.signTex = signTex(s.title, '');
			this.sign = hangingSign(this.signTex, 2.1, cx, 2.75, cz);
			this.signKey = '';

			this.lamp = new THREE.PointLight(0xffd8a0, 6, 6, 1.5);
			this.lamp.position.set(cx, 3.2, cz);
			scene.add(this.lamp);

			this.seats = [];
			this.stools = [];
			for (let k = 0; k < this.max; k++) {
				const sp = F.seatSpot(this.at, this.shape, k, this.max);
				this.seats.push(sp);
				this.stools.push(prop('img/props/t-stool.png', 0.5, sp.x, sp.z));
			}
			// The dealer, an intern, stands between the two seats at the back.
			this.dealerA = -Math.PI / 2 + Math.PI / this.max;
			this.dealer = new T.Figure();
			this.dealer.set({ bot: true, look: 'raccoon', name: 'raccoon' }, 'still');
			this.dealer.base.set(cx + Math.cos(this.dealerA) * (rx + 0.75), 0, cz + Math.sin(this.dealerA) * (rz + 0.75));
			scene.add(this.dealer.sprite);
			this.forBox = new THREE.Vector3(cx - 0.6, this.feltY + 0.002, cz);
			this.againstBox = new THREE.Vector3(cx + 0.6, this.feltY + 0.002, cz);

			// On a table you don't sit at: the pot in the middle and cards in front of the players.
			this.pot = new ChipStack();
			this.pot.group.position.set(cx, this.feltY + 0.002, cz);
			scene.add(this.pot.group);
			this.ambient = new THREE.Group();
			scene.add(this.ambient);
			this.ambientKey = '';
			this.s = s;
			this.audio = null;
		}

		// Light up a spot on the roulette layout (null: none).
		light(spot) {
			if (!this.glow) return;
			this.glow.visible = !!spot;
			if (!spot) return;
			const b = spotBox(spot);
			this.glow.scale.set(b.w, b.h, 1);
			this.glow.position.set(this.at.x + b.x + b.w / 2, this.feltY + 0.003, this.at.z + b.z + b.h / 2);
		}

		slotAngle(k) {
			return Math.PI / 2 + (k * 2 * Math.PI) / this.max;
		}

		update(s, detailed, slots) {
			const was = this.s;
			this.s = s;
			this.dealer.sprite.visible = !(s.dealer >= 0); // a player deals here
			const line2 = `${s.stakes} · ${s.seated.length}/${s.max}`;
			const third = [];
			if (s.buyIn) third.push(`buy-in ${s.buyIn.min}–${s.buyIn.max}`);
			if (s.pot) third.push(`pot ${s.pot.toLocaleString('en-US')}`);
			else if (s.opensAt != null) third.push(`opens at ${String(s.opensAt).padStart(2, '0')}:00`);
			else third.push(s.seated.length >= s.max ? 'full' : s.live ? 'playing' : 'open');
			this.signLines = { title: s.title + (s.allIn ? ' · ALL IN' : ''), line2, line3: third.join(' · '), raised: s.tier === 'mid' || s.tier === 'high', hot: s.hot };
			const taken = new Set(slots.values());
			this.stools.forEach((st, k) => (st.visible = !taken.has(k)));
			// Ambient pot and cards, unless the felt shows the real ones.
			this.pot.group.visible = !detailed;
			this.ambient.visible = !detailed;
			if (!detailed) {
				this.pot.place(new THREE.Vector3(1, 0, 0));
				this.pot.set(Math.min(s.pot, 5000), { drop: was.pot !== s.pot });
				const carded = s.live && !['dice', 'roulette'].includes(s.game);
				const key = JSON.stringify([carded, [...slots]]);
				if (key !== this.ambientKey) {
					this.ambientKey = key;
					this.ambient.clear();
					if (carded) {
						for (const k of slots.values()) {
							const a = this.slotAngle(k);
							for (let j = 0; j < 2; j++) {
								const c = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.135), new THREE.MeshLambertMaterial({ map: T.card(null), alphaTest: 0.5 }));
								c.rotation.order = 'YXZ';
								c.rotation.set(-Math.PI / 2, -a - Math.PI / 2, 0);
								c.position.set(this.at.x + Math.cos(a) * this.shape.rx * 0.66 + Math.cos(a + Math.PI / 2) * (j - 0.5) * 0.11, this.feltY + 0.002 + j * 0.001, this.at.z + Math.sin(a) * this.shape.rz * 0.66 + Math.sin(a + Math.PI / 2) * (j - 0.5) * 0.11);
								this.ambient.add(c);
							}
						}
					}
				}
				// Somebody's chips went in, or a hand was dealt, somewhere else on the floor.
				if (this.audio && s.pot > was.pot) play('chips', this.audio.getOutput());
				else if (this.audio && s.live && !was.live) play(['dice', 'roulette'].includes(s.game) ? 'dice' : 'deal', this.audio.getOutput());
			}
		}

		frame(now, dt) {
			const s = this.s;
			const flash = s.allIn && Math.floor(now / 250) % 2 === 0;
			const key = JSON.stringify([this.signLines, flash]);
			if (key !== this.signKey) {
				this.signKey = key;
				this.signTex.redraw((g, w, h) => paintSign(g, w, h, { ...this.signLines, flash }));
			}
			// The lamp: warm; hotter and redder over a big pot; flashing for an all-in.
			const L = this.lamp;
			if (s.allIn) {
				L.color.setHex(flash ? 0xff4040 : 0xffd8a0);
				L.intensity = flash ? 12 : 5;
			} else if (s.hot) {
				L.color.setHex(0xff9050);
				L.intensity = 9 + Math.sin(now / 300) * 1.5;
			} else {
				L.color.setHex(0xffd8a0);
				L.intensity = 6;
			}
			this.pot.update(dt);
			if (this.wheel) this.wheel.update(dt);
			this.dealer.update(now);
		}
	}

	let tables = [];
	const tableById = (id) => tables.find((t) => t.id === id) || null;
	function ensureTables(v) {
		const key = v.tables.map((t) => t.id).join();
		if (tables.map((t) => t.id).join() === key) return;
		// The tables never change during a night; build them once.
		tables = v.tables.map((s, k) => new TableObj(s, k, v.tables.length));
	}

	// ---- positions -------------------------------------------------------------------------
	const posData = new Map(); // seat -> { samples: [{ t, x, z, ry, m }], slot }
	function positions(list) {
		const now = performance.now();
		const seen = new Set();
		for (const [s, x, z, ry, m, slot] of list) {
			if (view && s === view.you) continue;
			seen.add(s);
			let d = posData.get(s);
			if (!d) posData.set(s, (d = { samples: [] }));
			const last = d.samples[d.samples.length - 1];
			// After standing still a while, start the move from now, not from when they stopped.
			if (last && now - last.t > 250) d.samples.push({ ...last, t: now - 100 });
			if (!last || last.x !== x || last.z !== z || last.ry !== ry || last.m !== m) d.samples.push({ t: now, x, z, ry, m });
			while (d.samples.length > 6) d.samples.shift();
			d.slot = slot;
		}
		for (const s of [...posData.keys()]) if (!seen.has(s)) posData.delete(s);
	}
	function posAt(s, now) {
		const d = posData.get(s);
		if (!d || !d.samples.length) return null;
		const rt = now - INTERP_MS;
		const S = d.samples;
		let b = S.findIndex((x) => x.t >= rt);
		if (b < 0) return S[S.length - 1];
		if (b === 0) return S[0];
		const a = S[b - 1];
		const k = (rt - a.t) / (S[b].t - a.t || 1);
		return { x: a.x + (S[b].x - a.x) * k, z: a.z + (S[b].z - a.z) * k, ry: S[b].ry, m: S[b].m };
	}

	// Which seat round the table everyone sits in. Players name their own seat (their slot) in their
	// position; the others (bots, players on the 2D floor) take the free seats in order. You: yours.
	function slotsFor(s, t) {
		const out = new Map();
		const taken = new Set();
		for (const i of s.seated) {
			const k = i === view.you ? (me.table === s.id ? me.slot : -1) : posData.get(i) ? posData.get(i).slot : -1;
			if (k >= 0 && k < t.max && !taken.has(k)) {
				taken.add(k);
				out.set(i, k);
			}
		}
		// Spread round the table rather than shoulder to shoulder.
		const order = spread(t.max);
		for (const i of s.seated) {
			if (out.has(i)) continue;
			const k = order.find((x) => !taken.has(x)) ?? 0;
			taken.add(k);
			out.set(i, k);
		}
		return out;
	}

	// Seats in the order free ones are handed out: across the table first, then the gaps between.
	function spread(max) {
		const out = [];
		for (let step = max; step >= 1; step = Math.floor(step / 2)) for (let k = 0; k < max; k += step) if (!out.includes((k + Math.floor(max / 2)) % max)) out.push((k + Math.floor(max / 2)) % max);
		for (let k = 0; k < max; k++) if (!out.includes(k)) out.push(k);
		return out;
	}

	// ---- people ----------------------------------------------------------------------------
	const people = new Map(); // seat -> { fig, tag, place }
	const tagLines = (v, i, extra) => {
		const p = v.players[i];
		const lines = [{ text: p.name.replace(/^Bot /, ''), bold: true, colour: extra && extra.turn ? '#ffd84a' : '#f3ece0' }];
		if (extra && extra.money) lines.push({ text: extra.money, colour: '#c8e0b0' });
		if (extra && extra.tag) lines.push({ text: extra.tag, colour: '#ffb0a6' });
		if (p.bounty) lines.push({ text: `bounty ${p.bounty.toLocaleString('en-US')}`, colour: '#ff8060' });
		if (p.asleep) lines.push({ text: p.asleep === 'bench' ? 'asleep on a bench' : 'asleep', colour: '#b3c8f0' });
		else if (p.playing) lines.push({ text: 'up to something', colour: '#ffb0a6' });
		if (!p.connected) lines.push({ text: 'away', colour: '#b3a896' });
		return lines;
	};

	// Stood up from a hand that isn't over yet: still on the table's list until it is, but walking.
	const gotUp = (i) => {
		const d = posData.get(i);
		return !!d && d.samples.length > 0 && d.slot === -1;
	};

	function placePeople(v, seatAnims) {
		const seen = new Set();
		let walkway = 0;
		let jailK = 0;
		let deadK = 0;
		const detail = v.table && !v.ended ? v.table.id : null;
		const slotsByTable = new Map(v.tables.map((s) => [s.id, slotsFor(s, tableById(s.id))]));
		v.players.forEach((p, i) => {
			if (!p || i === v.you) return;
			seen.add(i);
			let o = people.get(i);
			if (!o) {
				o = { fig: new T.Figure(), tag: T.textSprite({ w: 120, h: 44, px: 0.008 }) };
				scene.add(o.fig.sprite, o.tag);
				o.fig.sprite.userData.seat = i;
				interactive.push(o.fig.sprite);
				people.set(i, o);
			}
			const fig = o.fig;
			let place;
			let anim = !p.connected ? 'nap' : p.stack === 0 && !p.banked ? 'help' : 'still';
			let key = '';
			let extra = null;
			if (p.dead) {
				place = { kind: 'dead', ...F.deadSpot(deadK++) };
				anim = 'nap';
			} else if (p.jailMs && !v.ended) {
				const k = jailK++ % 6;
				place = { kind: 'jail', x: J.x0 + 0.8 + (k % 3) * 0.9, z: J.z0 + 1.2 + Math.floor(k / 3) * 1.1 };
				anim = 'nap';
			} else if (p.at && !gotUp(i)) {
				const t = tableById(p.at);
				const k = slotsByTable.get(p.at).get(i) ?? 0;
				const sp = t.seats[k];
				place = { kind: 'seat', x: sp.x, z: sp.z, table: p.at };
				const s = v.tables.find((x) => x.id === p.at);
				if (s.toAct === i) anim = 'type';
				if (p.at === detail && seatAnims.has(i)) {
					const a = seatAnims.get(i);
					anim = a.anim;
					key = a.key;
					extra = { turn: a.turn };
					const seat = v.seats[i];
					if (seat) {
						const cash = seat.stack - p.dirty;
						const inPot = seat.put && v.hand && v.hand.phase !== 'done' ? ` · in ${seat.put.toLocaleString('en-US')}` : '';
						extra.money = `$${cash.toLocaleString('en-US')}${inPot}${p.dirty ? ` +${p.dirty} dirty` : ''}${p.owes ? ` owes ${p.owes}` : ''}`;
						let tag = '';
						if (v.table.leavingAll.includes(i) && !(seat.inHand && v.hand && v.hand.phase !== 'done')) tag = 'leaving';
						else if (seat.allIn && seat.inHand && !seat.folded) tag = 'ALL IN';
						else if (seat.folded) tag = 'folded';
						else if (seat.stack === 0 && !seat.inHand && v.game !== 'dice') tag = 'out of chips';
						else if (v.variant === 'bj' && seat.inHand && v.hand && v.hand.phase !== 'done') tag = seat.busted ? `bust ${seat.total}` : seat.total != null ? `${seat.total}${seat.stood ? ' · stands' : ''}` : `shows ${seat.showing}${seat.stood ? ' · stands' : ''}`;
						else if (v.variant === 'twentyone' && seat.total != null && v.hand && v.hand.phase !== 'done') tag = seat.busted ? `bust ${seat.total}` : `${seat.total}${seat.stood ? ' · stands' : ''}`;
						else if (v.variant === 'draw' && v.hand && v.hand.swaps && v.hand.swaps[i] != null && seat.inHand) tag = v.hand.swaps[i] ? `drew ${v.hand.swaps[i]}` : 'stood pat';
						if (seat.best) tag = seat.best;
						if (v.game === 'dice' && v.round) {
							const r = v.round;
							if (i === r.shooter) tag = 'shooter';
							const f = r.fades.find((x) => x.seat === i);
							if (f) tag = `against ${f.amount}`;
						}
						extra.tag = tag;
					}
				}
			} else {
				// On their feet: where they say they are, or else on the rail or the walkway.
				if (p.watching) {
					const t = tableById(p.watching);
					const s = v.tables.find((x) => x.id === p.watching);
					const k = s.watchers.indexOf(i);
					place = { kind: 'free', ...F.railSpot(t.at, t.shape, k, s.watchers.length) };
				} else place = { kind: 'free', ...F.walkwaySpot(walkway++) };
			}
			if ((p.asleep || p.down) && place.kind === 'free') {
				anim = 'nap';
				place.lying = true;
			}
			o.place = place;
			o.anim = anim;
			o.key = key;
			o.p = p;
			fig.set(p, anim, key);
			fig.lift = place.kind === 'seat' && !fig.intern ? 0.4 : 0; // interns are small enough sitting
			fig.sprite.material.rotation = place.kind === 'dead' || place.lying ? Math.PI / 2 : 0;
			o.tag.userData.set(place.kind === 'dead' ? [{ text: `${p.name} †`, colour: '#b3a896' }] : tagLines(v, i, extra));
			if (place.kind === 'dead' && !o.outline) {
				o.outline = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({ map: outlineTex, transparent: true }));
				o.outline.rotation.x = -Math.PI / 2;
				scene.add(o.outline);
			}
			if (o.outline) {
				o.outline.visible = place.kind === 'dead';
				o.outline.position.set(place.x || 0, 0.01, place.z || 0);
			}
		});
		for (const [i, o] of people) {
			if (seen.has(i)) continue;
			scene.remove(o.fig.sprite, o.tag);
			if (o.outline) scene.remove(o.outline);
			if (o.bar) (scene.remove(o.bar), o.bar.drop());
			if (o.gun) scene.remove(o.gun);
			interactive.splice(interactive.indexOf(o.fig.sprite), 1);
			people.delete(i);
		}
		return slotsByTable;
	}

	// ---- the goons (js/gang.js): walkers in their gang's colour, drawn from the routes in the view ----
	// Quick Hands: a free goon is a pet, trailing its boss in a line a step apart (it waits at the door
	// when the boss goes into a building other than the casino and the card room, and outside the police station while
	// the boss is inside). Jailed goons stand in the cell.
	const goons = new Map(); // key -> { fig, tag, tint, g, kind: 'street' | 'pet' | 'inside', pos }
	let gangOffset = 0; // the host's clock minus ours
	const WHITE = new THREE.Color(1, 1, 1);
	const PET_GAP = 1.4;
	const BIG = GOON_H / 0.95; // a goon next to a bot of the same animal
	const PET_SPEED = 6.5;
	const lookOf = (g) => g.animal || GOON_LOOKS[g.id % GOON_LOOKS.length];
	// Where a jailed goon stands: the back half of the cell, a grid of spots.
	const cellSpot = (k) => ({ x: J.x1 - 0.7 - (k % 4) * 1.0, z: J.z1 - 0.8 - Math.floor(k / 4) * 1.1 });
	function placeGoons(v) {
		const G = v.gang;
		if (G) gangOffset = G.now - viewAt;
		const want = [];
		if (G) {
			for (const g of G.street) want.push({ key: g.id, kind: 'street', g });
			for (const g of G.pets || []) want.push({ key: g.id, kind: 'pet', g });
			let k = 0;
			for (const g of G.inside || []) want.push({ key: g.id, kind: 'inside', g, spot: cellSpot(k++) });
		}
		const seen = new Set();
		for (const w of want) {
			seen.add(w.key);
			let o = goons.get(w.key);
			if (!o) {
				o = { fig: new T.Figure(), tag: T.textSprite({ w: 120, h: 44, px: 0.008 }), tint: new THREE.Color(), pos: null };
				o.fig.sprite.userData.goon = w.key;
				scene.add(o.fig.sprite, o.tag);
				interactive.push(o.fig.sprite);
				goons.set(w.key, o);
			}
			// A street goon coming home keeps walking from where it was; a fresh pet starts at its boss.
			if (o.kind === 'street' && w.kind === 'pet' && o.last) o.pos = { ...o.last };
			o.g = w.g;
			o.kind = w.kind;
			o.spot = w.spot || null;
			const g = w.g;
			o.tint.set(g.colour[0]).lerp(WHITE, 0.45);
			const who = g.mine ? `your ${g.animal || 'goon'}` : `${g.animal || 'goon'} · ${g.colour[1]}`;
			o.tag.userData.set([{ text: who, bold: true, colour: g.colour[0] }, ...(g.loot ? [{ text: 'carrying loot', colour: '#ffd98a' }] : g.wait ? [{ text: 'waiting for someone', colour: '#ffb0a0' }] : g.guard ? [{ text: g.hurt ? 'bodyguard · hurt' : 'bodyguard', colour: '#f3ece0' }] : w.kind === 'inside' ? [{ text: 'doing time', colour: '#b3a896' }] : [])]);
		}
		for (const [key, o] of goons) {
			if (seen.has(key)) continue;
			scene.remove(o.fig.sprite, o.tag);
			interactive.splice(interactive.indexOf(o.fig.sprite), 1);
			goons.delete(key);
		}
	}
	// Where boss seat j is now, as drawn: the camera for you, the figure for anyone else.
	function bossAt(j) {
		if (!view) return null;
		const p = view.players[j];
		if (!p) return null;
		if (j === view.you) return me.mode === 'jail' || p.jailMs ? null : { x: camera.position.x, z: camera.position.z };
		if (p.jailMs) return null;
		const o = people.get(j);
		return o ? { x: o.fig.base.x, z: o.fig.base.z } : null;
	}
	// The spot pets head for: the boss, or the door of the building the boss went into.
	function leadOf(j) {
		const b = bossAt(j);
		const police = Town.doorOf('police');
		if (!b) return { x: police.x + 1.5, z: police.z + 1.2, wait: true };
		const area = Town.areaAt(b.x, b.z);
		if (Town.BUILDINGS[area] && area !== 'casino' && area !== 'cardroom') {
			const d = Town.doorOf(area);
			return { x: d.x + 1.2, z: d.z + (Town.BUILDINGS[area].front === 'south' ? 0.8 : -0.8), wait: true };
		}
		return { ...b, wait: false };
	}
	// One step of pet o, k-th in line, after `lead`.
	function follow(o, lead, k, dt) {
		if (!o.pos || Math.hypot(o.pos.x - lead.x, o.pos.z - lead.z) > 30) o.pos = { x: lead.x - 0.8 * (k + 1), z: lead.z };
		const dx = lead.x - o.pos.x;
		const dz = lead.z - o.pos.z;
		const d = Math.hypot(dx, dz);
		const gap = lead.wait ? 0.7 + 0.6 * k : PET_GAP;
		o.moving = d > gap + 0.05;
		if (!o.moving) return;
		const step = Math.min(d - gap, PET_SPEED * dt * (d > 4 ? 1.6 : 1));
		o.pos.x += (dx / d) * step;
		o.pos.z += (dz / d) * step;
	}
	let goonT = 0;
	function moveGoons(now) {
		const dt = goonT ? Math.min(0.1, (now - goonT) / 1000) : 0;
		goonT = now;
		const t = Date.now() + gangOffset;
		// Pets in a line behind each boss, by id.
		const lines = new Map();
		for (const o of goons.values()) if (o.kind === 'pet') (lines.get(o.g.boss) || lines.set(o.g.boss, []).get(o.g.boss)).push(o);
		for (const [boss, list] of lines) {
			list.sort((a, b) => !!b.g.guard - !!a.g.guard || a.g.id - b.g.id);
			const start = leadOf(boss);
			const at = bossAt(boss);
			let lead = start;
			let k = 0;
			for (const o of list) {
				// A bodyguard goes in with the boss; the others wait at the door.
				const inside = o.g.guard && at;
				follow(o, inside ? { ...at, wait: false } : lead, k, dt);
				if (inside && start.wait) continue;
				lead = { ...o.pos, wait: start.wait };
				k++;
			}
		}
		for (const o of goons.values()) {
			let p;
			if (o.kind === 'street') p = Gang.posAt(o.g, t);
			else if (o.kind === 'pet') p = o.pos ? { ...o.pos, moving: o.moving } : null;
			else p = o.spot ? { ...o.spot, moving: false } : null;
			// In a fight: drawn by fps-fight.js.
			const fights2 = o.kind !== 'inside' && fights.draws(o.g.id);
			o.fig.sprite.visible = o.tag.visible = !!p && !fights2;
			if (!p) continue;
			const fig = o.fig;
			const dx = p.x - fig.base.x;
			const dz = p.z - fig.base.z;
			if (Math.abs(dx) + Math.abs(dz) > 0.002) fig.flip = dx * camRight.x + dz * camRight.z < 0;
			const anim = p.moving ? 'walk' : o.kind === 'street' && o.g.state === 'job' ? 'type' : o.kind === 'inside' ? 'nap' : 'still';
			fig.set({ bot: true, look: lookOf(o.g), name: 'goon' }, anim);
			fig.sprite.scale.set(fig.h * BIG, fig.h * BIG, 1);
			const { x, z } = o.kind === 'street' || o.kind === 'pet' ? Town.clearOfWalls(p.x, p.z, fig.h * BIG * 0.22) : p;
			fig.base.set(x, 0, z);
			o.last = { x, z };
			o.moves = p.moving;
			fig.update(now);
			fig.sprite.material.color.copy(o.tint);
			o.tag.position.set(x, GOON_H + 0.45, z);
			// A pet's name tag only up close; it's a crowd otherwise.
			if (o.kind === 'pet') o.tag.visible = Math.hypot(x - camera.position.x, z - camera.position.z) < 6;
		}
	}

	// ---- who's waiting for you (Dirty Start) ----
	// Whoever sent an open job stands at its spot, and only you see them there. While one of the
	// townies waits for you, you don't also see them walking about town.
	const contacts = new Map(); // name -> { fig, tag, spot, p }
	const jobFrom = (v, who) => ((v.jobs && v.jobs.threads.find((t) => t.who === who)) || {}).job || null;
	function placeContacts(v) {
		const seen = new Set();
		const at = {};
		for (const t of v.ended || !v.jobs || (v.home && v.home.aboard) ? [] : v.jobs.threads) {
			const j = t.job;
			if (!j || j.goon != null) continue;
			if (v.jobs.play && !v.jobs.play.practice) continue; // you're in: they've made themselves scarce
			seen.add(j.who);
			let o = contacts.get(j.who);
			if (!o) {
				o = { who: j.who, fig: new T.Figure(), tag: T.textSprite({ w: 200, h: 44, px: 0.008 }) };
				o.fig.sprite.userData.contact = j.who;
				scene.add(o.fig.sprite, o.tag);
				interactive.push(o.fig.sprite);
				contacts.set(j.who, o);
			}
			const p = v.players.find((x) => x && x.townie && x.name === j.who);
			o.p = p || { bot: true, look: (Town.CAST.find((c) => c.name === j.who) || {}).look, name: j.who };
			const c = Town.contactAt(j.place);
			const k = (at[j.place] = (at[j.place] || 0) + 1) - 1; // two at one spot: side by side
			o.spot = { x: c.x + k * 0.9, z: c.z };
			if (j.meet !== 'walk') o.walk = null;
			else if (!o.walk) {
				// She sets off from where she stood, or from beside you if the page was reloaded on the way.
				const from = o.met ? { x: o.fig.base.x, z: o.fig.base.z } : { x: camera.position.x, z: camera.position.z };
				o.walk = { x: from.x, z: from.z, pts: Town.route(from, o.spot) };
			}
			o.met = j.meet === 'station';
			tagContact(o, j);
		}
		for (const [who, o] of contacts) {
			if (seen.has(who)) continue;
			scene.remove(o.fig.sprite, o.tag);
			interactive.splice(interactive.indexOf(o.fig.sprite), 1);
			contacts.delete(who);
		}
	}
	const leading = (o) => !!(o && o.walk && o.walk.pts.length);
	function tagContact(o, j) {
		const text = view.jobs.play ? 'watching you' : leading(o) ? 'follow me' : j.big ? 'the big one' : 'waiting for you';
		o.tag.userData.set([{ text: j.who, bold: true, colour: '#ffd84a' }, { text, colour: '#f3ece0' }]);
	}
	// Opal walking you to your first job: a few steps ahead, waiting when you fall behind, and
	// hurrying when you get there before her. True while she's moving.
	const LEAD = { wait: 6, speed: 3.4, hurry: 7 };
	function lead(o, dt) {
		const W = o.walk;
		const me2 = { x: camera.position.x, z: camera.position.z };
		const away = Math.hypot(me2.x - W.x, me2.z - W.z);
		const left = Town.pathLength(W, W.pts);
		const ahead = Town.pathLength(me2, Town.route(me2, o.spot)) - left; // how far she leads you by
		if (ahead > LEAD.wait && away > LEAD.wait) return false;
		let step = (ahead < 1.5 ? LEAD.hurry : LEAD.speed) * dt;
		while (step > 0 && W.pts.length) {
			const q = W.pts[0];
			const d = Math.hypot(q.x - W.x, q.z - W.z);
			if (d <= step) {
				W.x = q.x;
				W.z = q.z;
				W.pts.shift();
			} else {
				W.x += ((q.x - W.x) / d) * step;
				W.z += ((q.z - W.z) / d) * step;
			}
			step -= d;
		}
		if (!W.pts.length) {
			const j = jobFrom(view, o.who);
			if (j) tagContact(o, j);
		}
		return true;
	}
	let contactT = 0;
	function moveContacts(now) {
		const dt = contactT ? Math.min(0.1, (now - contactT) / 1000) : 0;
		contactT = now;
		for (const o of contacts.values()) {
			const moving = leading(o) && lead(o, dt);
			const { x, z } = o.walk || o.spot;
			const dx = x - o.fig.base.x;
			const dz = z - o.fig.base.z;
			if (moving && Math.abs(dx) + Math.abs(dz) > 0.002) o.fig.flip = dx * camRight.x + dz * camRight.z < 0;
			else if (!o.walk) o.fig.flip = false;
			o.fig.set(o.p, moving ? 'walk' : 'still');
			o.fig.base.set(x, 0, z);
			o.fig.update(now);
			o.tag.position.set(x, (o.fig.intern ? 1.15 : 2.0) + 0.28, z);
		}
	}

	const camRight = new THREE.Vector3();
	function movePeople(now) {
		camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
		for (const [i, o] of people) {
			const fig = o.fig;
			const pl = o.place;
			if (!pl) continue;
			fig.sprite.visible = o.tag.visible = !(pl.kind === 'free' && o.p.townie && contacts.has(o.p.name));
			let x = pl.x;
			let z = pl.z;
			let moving = false;
			if (pl.kind === 'free') {
				const pos = posAt(i, now);
				if (pos) {
					// Mirror them when they walk to your left.
					const prev = fig.base;
					const dx = pos.x - prev.x;
					const dz = pos.z - prev.z;
					if (Math.abs(dx) + Math.abs(dz) > 0.002) fig.flip = dx * camRight.x + dz * camRight.z < 0;
					x = pos.x;
					z = pos.z;
					moving = !!pos.m;
				}
			}
			if (pl.kind !== 'free') fig.flip = false;
			fig.set(o.p, moving && !pl.lying ? 'walk' : o.anim, moving && !pl.lying ? 'walk' : o.key);
			// Someone walking along a wall is drawn a step off it (they turn to face you, like the props).
			if (pl.kind === 'free') ({ x, z } = Town.clearOfWalls(x, z, fig.h * (fig.intern ? 0.34 : 0.22)));
			fig.base.set(x, pl.kind === 'dead' ? 0.15 : pl.lying ? 0.45 : 0, z);
			fig.update(now);
			const top = pl.kind === 'dead' || pl.lying ? 1.0 : (fig.intern ? 1.15 : 2.0) - fig.lift;
			o.tag.position.set(x, top + 0.28, z);
			// Staggered by a bullet; and a gun in their hand, coming up, for you to see.
			if (o.p.reel > 0) o.reelTo = now + o.p.reel;
			if (pl.kind === 'free' && !pl.lying) fig.sprite.material.rotation = now < (o.reelTo || 0) ? Math.sin(now / 45) * 0.16 : 0;
			const gun = o.p.holds && o.p.holds !== 'fists' && fig.sprite.visible;
			if (gun && !o.gun) {
				scene.add((o.gun = fights.gunSprite()));
				o.gunAt = now;
			}
			if (o.gun) {
				if (gun && !o.gun.visible) o.gunAt = now;
				o.gun.visible = !!gun;
				const far = Math.hypot(camera.position.x - x, camera.position.z - z) || 1;
				const up = o.p.holds === 'gun' ? Math.min(1, (now - o.gunAt) / 2000) : 0.5;
				const big = o.p.holds === 'gun' ? 0.45 : 0.28;
				o.gun.scale.set((big * 26) / 18, big, 1);
				o.gun.position.set(x + ((camera.position.x - x) / far) * 0.45, (fig.intern ? 0.3 : 0.55) + up * (fig.intern ? 0.35 : 0.65), z + ((camera.position.z - z) / far) * 0.45);
			}
			// Hurt: a small bar over their head, for anyone with a plan.
			const hurt = pl.kind !== 'dead' && pl.kind !== 'jail' && o.p.health < 100;
			if (hurt && !o.bar) scene.add((o.bar = fights.lifeBar()));
			if (o.bar) {
				o.bar.visible = hurt && fig.sprite.visible;
				o.bar.fill(o.p.health / 100, true);
				o.bar.position.set(x, top + 0.06, z);
				o.bar.scale.set(0.6, 0.12, 1);
			}
			// Name tags never look bigger than they do from 3.5 m, so a neighbour's doesn't fill the screen.
			const d = Math.max(0.3, Math.hypot(x - camera.position.x, z - camera.position.z));
			const k = d / Math.max(d, 3.5);
			o.tag.scale.set(o.tag.userData.w * k, o.tag.userData.h * k, 1);
		}
	}

	// ---- the boards ------------------------------------------------------------------------
	function drawBoard(v) {
		boardTex.redraw((g, w, h) => {
			g.fillStyle = '#1c2a20';
			g.fillRect(0, 0, w, h);
			g.strokeStyle = '#b88a2a';
			g.lineWidth = 3;
			g.strokeRect(1.5, 1.5, w - 3, h - 3);
			g.textAlign = 'center';
			g.fillStyle = '#ffd84a';
			g.font = 'bold 11px monospace';
			g.fillText(v.ended ? 'Final standings' : v.lastCall ? 'Last call!' : 'Standings', w / 2, 15);
			g.textAlign = 'left';
			g.font = '10px monospace';
			const top = v.standings.slice(0, 4);
			if (!top.length) g.fillText('Nobody yet', 10, 32);
			top.forEach((p, k) => {
				g.fillStyle = p.seat === v.you ? '#8ee6b2' : '#f3ece0';
				g.fillText(`${k + 1} ${p.name.replace(/^Bot /, '').slice(0, 10)}`, 8, 31 + k * 12);
				g.textAlign = 'right';
				g.fillText(p.score.toLocaleString('en-US'), w - 8, 31 + k * 12);
				g.textAlign = 'left';
			});
			g.fillStyle = '#c8b890';
			g.font = '9px monospace';
			g.textAlign = 'right';
			g.fillText(`${v.players.filter(Boolean).length} here`, w - 8, 85);
		});
	}
	// The square's board, and the tables out on the street.
	function drawBoards(v) {
		const h = hNow();
		const T = v.town;
		const lines = [[`${Town.clockText(h)}`, '#ffd98a']];
		const open = Town.PLACE_IDS.filter((id) => T.open[id] && Town.PLACES[id].open);
		lines.push(['Open now:', '#c9b6bd'], open.map((id) => Town.PLACES[id].name.replace('Police station', 'Police').replace(/^The /, '')).join(', '));
		const games = (v.house || []).filter((g) => g.open);
		lines.push(['Tables on Main Street:', '#c9b6bd']);
		if (games.length) for (const g of games.slice(0, 4)) lines.push([`${g.banker} · ${g.title} · bank ${g.bank}`, '#eab64e'], [`  bets to ${g.limit}`]);
		else lines.push('  none yet: build one from the phone');
		const next = Town.beatTimes(h).find((t) => t.here) || Town.beatTimes(h).sort((a, b) => a.inHours - b.inHours)[0];
		lines.push(['', ''], [`The cop: ${next.here ? 'at' : 'next at'} the ${Town.PLACES[next.place].name.toLowerCase().replace(/^the /, '')}`, '#62a8e8']);
		town.drawSquare(lines);
		drawStreetTables(v.house || []);
	}
	// The tables players built on Main Street: a round table, a sign with the game and the bank, and
	// a box nobody walks through. Rebuilt when one is built, moved, opened, closed or torn down.
	const street = new Map(); // id -> { group, solid, key, tex }
	const streetMat = new THREE.MeshLambertMaterial({ color: 0x1f6b4a });
	function drawStreetTables(list) {
		for (const [id, t] of street) {
			if (list.some((g) => g.id === id)) continue;
			scene.remove(t.group);
			const k = solids.indexOf(t.solid);
			if (k >= 0) solids.splice(k, 1);
			for (const m of t.group.children) {
				const i = interactive.indexOf(m);
				if (i >= 0) interactive.splice(i, 1);
			}
			street.delete(id);
		}
		for (const g of list) {
			let t = street.get(g.id);
			if (t && t.x === g.x && t.z === g.z) {
				const key = [g.open, g.title, g.bank, g.banker].join();
				if (key !== t.key) {
					t.key = key;
					t.tex.redraw((c, w, hh) => paintSign(c, w, hh, { title: g.title, line2: g.open ? `${g.banker} · bank ${g.bank}` : `${g.banker}'s · closed`, line3: g.open ? `bets to ${g.limit}` : '', raised: !g.open }));
				}
				continue;
			}
			if (t) {
				street.delete(g.id);
				drawStreetTables(list.filter((x) => x.id !== g.id));
			}
			const group = new THREE.Group();
			const R = Town.TABLE_R;
			const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.08, 24), streetMat);
			top.position.set(g.x, 0.82, g.z);
			const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 0.8, 8), woodMat);
			leg.position.set(g.x, 0.4, g.z);
			const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 6, 24), trimMat);
			rim.rotation.x = Math.PI / 2;
			rim.position.set(g.x, 0.86, g.z);
			const tex = canvasTex(128, 48, () => {}, { sharp: true });
			const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
			sign.scale.set(1.6, 0.6, 1);
			sign.position.set(g.x, 2, g.z);
			const hit = new THREE.Mesh(new THREE.BoxGeometry(R * 2 + 0.2, 1.2, R * 2 + 0.2), new THREE.MeshBasicMaterial({ visible: false }));
			hit.position.set(g.x, 0.6, g.z);
			Object.assign(hit.userData, { place: 'house', spot: g.id });
			interactive.push(hit);
			group.add(top, leg, rim, sign, hit);
			scene.add(group);
			t = { group, tex, x: g.x, z: g.z, key: '', solid: solid(g.x - R * 0.8, g.x + R * 0.8, g.z - R * 0.8, g.z + R * 0.8) };
			street.set(g.id, t);
			t.key = [g.open, g.title, g.bank, g.banker].join();
			tex.redraw((c, w, hh) => paintSign(c, w, hh, { title: g.title, line2: g.open ? `${g.banker} · bank ${g.bank}` : `${g.banker}'s · closed`, line3: g.open ? `bets to ${g.limit}` : '', raised: !g.open }));
		}
	}
	const mmss = (ms) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')}`;
	function drawJailSign(v) {
		const inside = v.players.map((p, i) => (p && p.jailMs ? i : -1)).filter((i) => i >= 0);
		const lines = [{ text: 'JAIL', bold: true, colour: '#e8b64c' }];
		for (const i of inside.slice(0, 4)) {
			const p = v.players[i];
			const left = p.jailMs - (Date.now() - viewAt);
			lines.push({ text: `${i === v.you ? 'You' : p.name.replace(/^Bot /, '')} ${mmss(Math.max(0, left))}` });
		}
		jailSign.userData.set(lines);
	}

	// ---- controls --------------------------------------------------------------------------
	const controls = new PointerLockControls(camera, document.body);
	const sens = Number(localStorage.getItem(SENS_KEY)) || 1;
	controls.pointerSpeed = sens;
	let free = false; // the mouse let go on purpose: to click the buttons, or a menu is open
	let expectUnlock = false;
	let walkedIn = false;

	function lockMouse() {
		if (DEBUG) {
			controls.isLocked = true;
			controls.dispatchEvent({ type: 'lock' });
			return;
		}
		try {
			const p = controls.domElement.requestPointerLock();
			if (p && p.catch) p.catch(() => hud.pause(true, !walkedIn));
		} catch {
			hud.pause(true, !walkedIn);
		}
	}
	function unlockMouse() {
		expectUnlock = true;
		if (DEBUG) {
			controls.isLocked = false;
			controls.dispatchEvent({ type: 'unlock' });
			return;
		}
		if (controls.isLocked) document.exitPointerLock();
		else expectUnlock = false;
	}
	controls.addEventListener('lock', () => {
		setTimeout(freeForTurn, 0);
		walkedIn = true;
		free = false;
		hud.freeCursor(false);
		hud.pause(false);
		if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
	});
	controls.addEventListener('unlock', () => {
		keys.clear();
		if (expectUnlock) {
			expectUnlock = false;
			return;
		}
		// Esc: the pause menu.
		free = false;
		hud.freeCursor(false);
		hud.pause(true);
	});
	document.addEventListener('pointerlockerror', () => hud.pause(true, !walkedIn));

	function setFree(on) {
		if (!on && phone && phone.isUp()) phone.show(false);
		if (on === free) return;
		free = on;
		hud.freeCursor(on);
		if (on) unlockMouse();
		else lockMouse();
	}
	// The phone (phone.js): Tab raises it with the mouse free; W A S D still walk.
	function phoneUp(on, app) {
		if (on) {
			phone.show(true, app);
			if (!free) setFree(true);
		} else {
			phone.show(false);
			if (free) setFree(false);
		}
	}

	const hud = makeHud({
		resume: () => lockMouse(),
		leaveRoom: hooks.leaveRoom,
		sensitivity: sens,
		setSensitivity(x) {
			controls.pointerSpeed = x;
			localStorage.setItem(SENS_KEY, String(x));
		},
		send: hooks.send,
		picked: () => view && render(view),
		hours: () => hNow(),
		phoneSize: { get: () => localStorage.getItem('casinonight-phone-size') || 'medium', set: (k) => phone.setSize(k) }, // (phone is made below)
	});
	let target = null; // what the map's arrow points to: a place, or { table } or { contact } (goalOf)
	// The ghost table the Gamble app places: in front of you, teal where it fits, red where it doesn't.
	const ghostMat = new THREE.MeshBasicMaterial({ color: 0x6fcfd8, transparent: true, opacity: 0.45, depthWrite: false });
	const ghostMesh = new THREE.Mesh(new THREE.CylinderGeometry(Town.TABLE_R, Town.TABLE_R, 0.9, 24), ghostMat);
	ghostMesh.visible = false;
	scene.add(ghostMesh);
	const ghostAt = () => {
		const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
		return { x: camera.position.x - Math.sin(e.y) * 2.6, z: camera.position.z - Math.cos(e.y) * 2.6 };
	};

	// ---- the phone's camera ----
	// A photo is the room drawn once more from the phone: what you see (back), or you from arm's length
	// (front: the only view with your own figure in it). It's drawn on the game's canvas, copied off
	// and drawn over again in the same frame, so nobody sees it happen.
	const photoCam = new THREE.PerspectiveCamera(70, 3 / 4, 0.05, 140);
	const photoLow = lowTarget();
	const selfie = new T.Figure();
	selfie.sprite.visible = false;
	scene.add(selfie.sprite);
	const SELFIE = { far: 1.7, near: 0.6, up: 1.15, look: 0.8, fov: 52 };
	function drawPhoto(canvas, front, h) {
		const g = canvas.getContext('2d');
		const dpr = renderer.getPixelRatio();
		h = Math.min(h, renderer.domElement.height);
		const w = Math.min(renderer.domElement.width, Math.round((h * 3) / 4));
		if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
		// As blocky as the photo at full size is, whatever size this one is.
		const full = Math.ceil(innerHeight / PIXEL);
		const lw = Math.round((full * w) / h);
		if (photoLow.width !== lw || photoLow.height !== full) photoLow.setSize(lw, full);
		photoCam.aspect = w / h;
		photoCam.fov = front ? SELFIE.fov : camera.fov;
		photoCam.updateProjectionMatrix();
		// No name tags in a photo (they're sized for your eyes, not the phone's), nor the ghost table.
		const hidden = [ghostMesh, ...[...people.values(), ...goons.values(), ...contacts.values()].map((o) => o.tag)].filter((o) => o.visible);
		for (const o of hidden) o.visible = false;
		const p = view && view.players[view.you];
		if (front && p) {
			const ry = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
			const fx = -Math.sin(ry);
			const fz = -Math.cos(ry);
			const at = camera.position;
			// Arm's length, or as far as there's room.
			let d = SELFIE.near;
			while (d < SELFIE.far && !solids.some((b) => at.x + fx * (d + 0.15) > b.x0 && at.x + fx * (d + 0.15) < b.x1 && at.z + fz * (d + 0.15) > b.z0 && at.z + fz * (d + 0.15) < b.z1)) d += 0.1;
			const lift = me.mode === 'seat' || me.trainSeat != null ? 0.4 : 0;
			selfie.set(p, 'cheer');
			selfie.lift = lift;
			selfie.base.set(at.x, 0, at.z);
			selfie.update(performance.now());
			selfie.sprite.visible = true;
			photoCam.position.set(at.x + fx * d, SELFIE.up - lift, at.z + fz * d);
			photoCam.lookAt(at.x, SELFIE.look - lift, at.z);
		} else {
			photoCam.position.copy(camera.position);
			photoCam.quaternion.copy(camera.quaternion);
		}
		renderer.setViewport(0, 0, w / dpr, h / dpr);
		draw(photoCam, photoLow);
		// The canvas is measured from its top, the viewport from its bottom.
		g.drawImage(renderer.domElement, 0, renderer.domElement.height - h, w, h, 0, 0, w, h);
		renderer.setViewport(0, 0, innerWidth, innerHeight);
		selfie.sprite.visible = false;
		for (const o of hidden) o.visible = true;
	}
	const photoCanvas = () => document.createElement('canvas');
	const phoneCamera = {
		// Take it: a canvas with the photo at full size.
		snap(front) {
			const c = photoCanvas();
			drawPhoto(c, front, renderer.domElement.height);
			draw();
			return c;
		},
		// The whole screen as you see it, without the HUD.
		screen() {
			draw();
			const c = Object.assign(photoCanvas(), { width: renderer.domElement.width, height: renderer.domElement.height });
			c.getContext('2d').drawImage(renderer.domElement, 0, 0);
			return c;
		},
		// Dragging on the viewfinder turns you, since the mouse is busy with the phone.
		turn(dx, dy) {
			if (tween) return;
			const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
			e.y += dx * 0.005;
			e.x = Math.max(-1.4, Math.min(1.4, e.x + dy * 0.005));
			camera.quaternion.setFromEuler(e);
		},
	};
	let finderAt = 0;

	const phone = makePhone({
		camera: phoneCamera,
		send: hooks.send,
		setTarget: (place) => (target = place),
		where: () => ({ x: camera.position.x, z: camera.position.z, ry: new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y }),
		hours: () => hNow(),
		code: () => (hooks.code ? hooks.code() : ''),

		ghost: {
			show: (on) => (ghostMesh.visible = on),
			at: ghostAt,
			ok: (yes) => ghostMat.color.setHex(yes ? 0x6fcfd8 : 0xd8504a),
		},
	});
	// The town clock, between views: the hour the last view said, plus the time since it came.
	// The town's hour, running on between views (but not before the cord: the clock stands still).
	const hNow = () => (view && view.town ? view.town.h + (view.home && !view.home.departed ? 0 : (Date.now() - viewAt) / Town.HOUR_MS) : Town.START_HOUR);
	hud.pause(true, true);
	// How a job ended, stamped across the screen.
	const burst = makeStamp();

	// Dialogs and overlays over the 3D floor: the Bank window, the bar, a crime played out, the end
	// of the night, a lost connection, a player's menu. While one is open the mouse is free.
	const dialogs = ['bank-dlg', 'bar-dlg', 'heist'].map((id) => document.getElementById(id));
	const overlays = ['final', 'overlay'].map((id) => document.getElementById(id));
	const menuOpen = () => dialogs.some((d) => d && d.open) || overlays.some((o) => o && !o.hidden) || hud.playerMenuOpen() || hud.placeMenuOpen();
	let wasMenu = false;

	const keys = new Set();
	const typing = () => {
		const a = document.activeElement;
		return a && (a.tagName === 'INPUT' || a.tagName === 'SELECT' || a.tagName === 'TEXTAREA');
	};
	addEventListener('keydown', (e) => {
		if (typing() || dialogs.some((d) => d && d.open)) return;
		// Fists up, or on the ground: only the fight's own keys, and Esc.
		if (fights.held() && walkedIn && !hud.paused() && e.code !== 'Escape') {
			if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
			if (!controls.isLocked) return;
			keys.add(e.code);
			if (e.repeat) return;
			if (e.code === 'KeyF') fights.strike(true);
			else if (e.code === 'Space') fights.dodge();
			else if (e.code === 'KeyR') fights.reload();
			else if (/^Digit[1-3]$/.test(e.code)) fights.arm(Number(e.code.slice(5)));
			return;
		}
		if (e.code === 'Tab' && walkedIn && !hud.paused() && !menuOpen()) {
			e.preventDefault();
			phoneUp(!phone.isUp(), phone.isUp() ? undefined : phone.peekApp() || undefined);
			return;
		}
		if (e.code === 'Escape' && !controls.isLocked && walkedIn) {
			if (phone.placing()) phone.cancelPlacing();
			else if (phone.isUp()) phoneUp(false);
			else if (hud.playerMenuOpen()) hud.closePlayerMenu();
			else if (hud.placeMenuOpen()) hud.closePlaceMenu();
			else if (free) {
				free = false;
				hud.freeCursor(false);
				hud.pause(true);
			}
			return;
		}
		// C: the phone, on You; C again puts it down.
		if (e.code === 'KeyC' && !e.repeat && walkedIn && !menuOpen() && !hud.paused()) {
			if (phone.isUp()) phoneUp(false);
			else phoneUp(true, 'you');
			return;
		}
		// P: a photo of what you see; with the phone's camera up, its shutter.
		if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && walkedIn && !menuOpen() && !hud.paused()) {
			e.preventDefault();
			phone.photo();
			return;
		}
		// Asleep with a goon at your pockets: E wakes you, whatever you aim at and with the phone up too.
		const grab = view && view.gang && view.gang.grab;
		if (e.code === 'KeyE' && grab && grab.asleep && !hud.paused()) {
			e.preventDefault();
			if (!e.repeat) hooks.send({ t: 'wake' });
			return;
		}
		if (!controls.isLocked && !free) return;
		keys.add(e.code);
		if (/^Digit[1-9]$/.test(e.code) && me.mode === 'seat' || /^Digit[1-9]$/.test(e.code) && view && view.watching) {
			const b = hud.press(Number(e.code.slice(5)));
			if (b) {
				buttons3d.flash(b);
				e.preventDefault();
			}
			return;
		}
		if (!controls.isLocked) return;
		// Asleep: any key wakes you.
		if (me.mode === 'sleep') {
			if (!e.repeat && !['ShiftLeft', 'ShiftRight'].includes(e.code)) hooks.send({ t: 'wake' });
			return;
		}
		// A coin flip someone challenged you to: Y takes it, N turns it down.
		const duel = view && view.challenges.find((c) => c.to === view.you);
		if (duel && (e.code === 'KeyY' || e.code === 'KeyN')) return hooks.send({ t: 'answer', id: duel.id, yes: e.code === 'KeyY' });
		if (e.code === 'KeyE') e.repeat || use();
		else if (e.code === 'KeyF') fights.engage(true) || watchKey();
		else if (/^Digit[1-3]$/.test(e.code) && me.mode === 'walk' && !e.repeat) fights.arm(Number(e.code.slice(5)));
		else if (e.code === 'KeyR' && fights.armed()) fights.reload();
		else if (e.code === 'KeyQ') standKey();
		else if (e.code === 'KeyG' && me.mode === 'seat' && view && !e.repeat) hooks.send(view.table && view.table.leaving ? { t: 'stay' } : { t: 'leave' });
		else if (e.code === 'KeyT' && me.mode === 'seat' && !e.repeat) hooks.send({ t: 'topup' });
	});
	addEventListener('keyup', (e) => {
		keys.delete(e.code);
	});
	addEventListener('blur', () => {
		keys.clear();
		fights.guard(false);
	});

	document.addEventListener('mousedown', (e) => {
		if (controls.isLocked && fights.held()) {
			if (e.button === 0) fights.strike(false);
			else if (e.button === 2) fights.guard(true);
			return;
		}
		if (controls.isLocked) {
			if (e.button === 0) fights.fire() || fights.engage(false) || use();
			else if (e.button === 2 && fights.armed()) fights.guard(true);
			else if (e.button === 2 && walkedIn) setFree(true);
			return;
		}
		// The mouse is free: a click on the room (not the overlays) picks a card or takes the mouse back.
		if (!free || e.target !== renderer.domElement) return;
		if (e.button === 0 && me.mode === 'seat' && view) {
			const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
			const b = buttonUnder(ndc);
			if (b) return void buttons3d.press(b);
			const k = view.legal && view.legal.draw ? cardUnder(ndc) : -1;
			if (k >= 0) return void (pickCard(k) && render(view));
		}
		setFree(false);
	});
	document.addEventListener('mouseup', (e) => e.button === 2 && fights.guard(false));
	// The mouse is free: the button under it lights up.
	addEventListener('mousemove', (e) => {
		if (controls.isLocked || !free || me.mode !== 'seat' || e.target !== renderer.domElement) return;
		const b = buttonUnder(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
		buttons3d.hovered(b);
		renderer.domElement.style.cursor = b ? 'pointer' : '';
	});
	addEventListener('contextmenu', (e) => {
		if (walkedIn && (e.target === renderer.domElement || controls.isLocked)) e.preventDefault();
	});
	// A click on a play button at the table hands the mouse back to looking around.
	hud.el.addEventListener('click', (e) => {
		const b = e.target.closest('button');
		if (b && free && b.matches('.fold, .call, .raise-go')) setTimeout(() => !menuOpen() && setFree(false), 0);
	});

	// ---- you ---------------------------------------------------------------------------------
	const me = { mode: 'walk', table: null, slot: -1, from: null }; // mode: walk | seat | jail
	let pending = null; // { table, slot, from }: asked to sit, waiting for the host
	let aimed = null; // { kind: 'table' | 'place' | 'person' | 'card', ... }
	let tween = null; // { from, to, t } for walking into and out of a seat
	const ray = new THREE.Raycaster();
	ray.layers.enableAll(); // cards and buttons are on the sharp layer

	function use() {
		if (tween || !view) return;
		const v = view;
		if (me.mode === 'sleep') return hooks.send({ t: 'wake' });
		if (me.mode === 'seat') {
			if (aimed && aimed.kind === 'button') buttons3d.press(aimed.b);
			else if (aimed && aimed.kind === 'card' && pickCard(aimed.k)) render(v);
			else if (aimed && aimed.kind === 'spot') betOn(v, aimed.spot);
			return;
		}
		if (aimed) useAimed(v);
	}
	// A bet on a spot of the roulette layout, with the chip picked on the buttons.
	function betOn(v, spot) {
		const move = spotMove(v, spot);
		if (move) hooks.send({ t: 'game', table: v.at, ...move });
		else hud.flash(spotText(v, spot));
	}
	function useAimed(v) {
		if (aimed.kind === 'place' && aimed.place === 'cord') {
			if (v.you !== v.host) return hud.flash(`${v.players[v.host] ? v.players[v.host].name : 'The host'} pulls the cord when everyone's aboard.`);
			if (v.home && v.home.departed) return hud.flash('The train is on its way.');
			town.pull(true);
			setTimeout(() => town.pull(false), 600);
			return hooks.send({ t: 'depart' });
		}
		if (aimed.kind === 'place' && aimed.place === 'trainseat') return sitOnTrain(aimed.spot);
		if (aimed.kind === 'place' && aimed.place === 'bed') {
			const H = v.home && v.home.me;
			if (!H || H.n !== aimed.room) return hud.flash(`Room ${aimed.room} isn't yours${H ? `: yours is ${H.n}` : ''}.`);
			if (H.state === 'out') return hud.flash(`Locked out: pay today's rent (${v.home.rent}) to Gus to sleep here.`);
			return hooks.send({ t: 'sleep', where: 'motel' });
		}
		if (aimed.kind === 'place' && aimed.place === 'stash') {
			const H = v.home && v.home.me;
			if (!H || H.n !== aimed.room) return hud.flash(`That's room ${aimed.room}'s lockbox.`);
			return hud.placeMenu('motel', v, { stash: true });
		}
		if (aimed.kind === 'bag') return hooks.send({ t: 'job-push' });
		if (aimed.kind === 'contact') {
			const j = jobFrom(v, aimed.who);
			if (!j) return;
			// Hello first; the job starts at the shelf, once she's walked you there.
			if (j.meet === 'station') {
				pointAt({ contact: j.who });
				return hooks.send({ t: 'job-meet', who: j.who });
			}
			if (leading(contacts.get(j.who))) return hud.flash(`Walk with ${j.who} to the ${Town.shortName(j.place)}.`);
			if (j.block) return hud.flash(j.block);
			return hooks.send({ t: 'job-start', who: j.who });
		}
		if (aimed.kind === 'goon') {
			const g = (v.gang ? v.gang.street : []).find((x) => x.id === aimed.id);
			if (g && !g.mine && g.loot) return hooks.send({ t: 'tackle', goon: g.id });
			if (mineOf(v, aimed.id)) hud.placeMenu('goon', v, { id: aimed.id });
			return;
		}
		if (aimed.kind === 'table') {
			const t = aimed.table;
			const s = v.tables.find((x) => x.id === t.id);
			if (shut(v, s)) return hud.flash(`The casino opens at ${Town.opensAt('casino')}.`);
			if (v.ended) return;
			if (s.seated.length >= s.max && !s.seated.some((i) => v.players[i] && v.players[i].townie)) return;
			const slots = slotsFor(s, t);
			const taken = new Set(slots.values());
			let best = -1;
			t.seats.forEach((sp, k) => {
				if (taken.has(k)) return;
				if (best < 0 || dist2(sp, camera.position) < dist2(t.seats[best], camera.position)) best = k;
			});
			pending = { table: t.id, slot: best, from: camera.position.clone() };
			hooks.send({ t: 'sit', table: t.id });
		} else if (aimed.kind === 'place') {
			hud.placeMenu(aimed.place, v, { spot: aimed.spot });
		} else if (aimed.kind === 'person') {
			hud.playerMenu(v, aimed.seat);
		}
	}
	const mineOf = (v, id) => (v.gang ? v.gang.mine : []).find((g) => g.id === id) || null;
	const shut = (v, s) => s.place === 'casino' && !v.town.open.casino;
	const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

	// F: watch the table you aim at, or stop watching; Q: stand up, or stop watching.
	function watchKey() {
		if (!view || view.ended) return;
		if (view.watching && aimed && aimed.kind === 'table' && aimed.table.id === view.watching) return use();
		if (view.watching) return hooks.send({ t: 'unwatch' });
		if (aimed && aimed.kind === 'table' && me.mode === 'walk') hooks.send({ t: 'watch', table: aimed.table.id });
	}
	// Standing up folds the hand you're in and you're on your feet at once; the seat stays on the
	// table's list (your chips in the pot) until the hand is over.
	function standKey() {
		if (!view) return;
		if (view.watching) return hooks.send({ t: 'unwatch' });
		if (me.mode !== 'seat' || tween) return;
		hooks.send({ t: 'leave', fold: true });
		leftAt = me.table;
		standUp();
		buttons3d.sync([]);
		if (free) setFree(false);
	}
	let leftAt = null; // the table you got up from, while its hand plays out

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

	function sitDown(id, slots) {
		const t = tableById(id);
		const taken = new Set([...slots].filter(([i]) => i !== view.you).map(([, k]) => k));
		let k = pending && pending.table === id && !taken.has(pending.slot) ? pending.slot : -1;
		if (k < 0) {
			t.seats.forEach((sp, j) => {
				if (taken.has(j)) return;
				if (k < 0 || dist2(sp, camera.position) < dist2(t.seats[k], camera.position)) k = j;
			});
		}
		const sp = t.seats[k];
		const out = { x: t.at.x + (sp.x - t.at.x) * 1.45, z: t.at.z + (sp.z - t.at.z) * 1.45 };
		const from = pending && pending.table === id && me.mode === 'walk' ? pending.from : new THREE.Vector3(out.x, EYE, out.z);
		pending = null;
		me.mode = 'seat';
		me.table = id;
		me.slot = k;
		me.from = from;
		moveTo(new THREE.Vector3(sp.x, t.eye, sp.z), new THREE.Vector3(t.game === 'roulette' ? sp.x * 0.5 + (t.at.x + 0.4) * 0.5 : t.at.x, t.feltY, t.at.z));
	}

	function standUp() {
		const back = me.from || camera.position.clone();
		me.mode = 'walk';
		me.table = null;
		me.slot = -1;
		moveTo(new THREE.Vector3(back.x, EYE, back.z), null);
	}

	// Jail is the cell at the police station; you're let out at the front desk.
	function goToJail() {
		me.mode = 'jail';
		me.table = null;
		me.slot = -1;
		const inside = new THREE.Vector3((J.x0 + J.x1) / 2, EYE, (J.z0 + J.z1) / 2);
		moveTo(inside, new THREE.Vector3(J.x0 - 4, 1.4, J.z0 - 3));
	}
	function leaveJail() {
		me.mode = 'walk';
		const d = Town.SPOTS.police.cellDoor;
		moveTo(new THREE.Vector3(d.x, EYE, d.z), new THREE.Vector3(Town.doorOf('police').x, 1.4, Town.doorOf('police').z));
	}
	// Asleep: lying down where you are (in a motel bed if there's one free near), until you wake.
	function goToSleep(where) {
		me.mode = 'sleep';
		let at = camera.position.clone();
		if (where === 'motel') {
			const n = view && view.home && view.home.me ? view.home.me.n : 1;
			const bed = Town.SPOTS.motel.beds[n - 1] || Town.SPOTS.motel.beds[0];
			at = new THREE.Vector3(bed.x, 0, bed.z);
		}
		me.sleptFrom = camera.position.clone();
		moveTo(new THREE.Vector3(at.x, 0.7, at.z), new THREE.Vector3(at.x, 3, at.z - 0.01));
	}
	function wakeUp() {
		me.mode = 'walk';
		const b = me.sleptFrom || camera.position;
		moveTo(new THREE.Vector3(b.x, EYE, b.z), null);
	}

	// ---- the train (All Aboard) -------------------------------------------------------------------
	// Aboard: you walk the carriage (me.mode 'train'), sit if you like, and when the train is in, the
	// screen goes dark a moment and you stand on the platform.
	const fade = document.createElement('div');
	fade.className = 'fh-fade';
	document.body.append(fade);
	let trainKey = '';
	function boardTrain(v) {
		me.mode = 'train';
		me.table = null;
		me.slot = -1;
		const seats = Town.CARRIAGE_SEATS;
		const s = seats[v.you % seats.length];
		const CA = Town.CARRIAGE;
		camera.position.set(s.x, EYE, (CA.z0 + CA.z1) / 2);
		camera.lookAt(Town.CORD.x, EYE, Town.CORD.z);
	}
	function sitOnTrain(k) {
		const s = Town.CARRIAGE_SEATS[k];
		if (!s || me.mode !== 'train') return;
		me.trainSeat = k;
		const CA = Town.CARRIAGE;
		const across = s.z < (CA.z0 + CA.z1) / 2 ? CA.z1 : CA.z0;
		moveTo(new THREE.Vector3(s.x, SIT_EYE - 0.1, s.z), new THREE.Vector3(s.x, 1.3, across));
	}
	function standOnTrain() {
		if (me.trainSeat == null) return;
		const CA = Town.CARRIAGE;
		me.trainSeat = null;
		moveTo(new THREE.Vector3(camera.position.x, EYE, (CA.z0 + CA.z1) / 2), null);
	}
	function arrive() {
		me.mode = 'walk';
		me.trainSeat = null;
		fade.classList.add('on');
		setTimeout(() => {
			const P = Town.PLATFORM;
			camera.position.set(P.x, EYE, P.z);
			camera.lookAt(P.look.x, EYE, P.look.z);
			fade.classList.remove('on');
			hud.flash(view && view.story ? 'Welcome to town. Your phone is Tab.' : 'Welcome to town. Your phone (Tab) knows the way.');
		}, 700);
	}

	// ---- walking (from the test room) -----------------------------------------------------------
	const vel = new THREE.Vector3();
	let bob = 0;

	function blocked(x, z) {
		return solids.some((b) => x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS);
	}

	// The way the keys point, flat on the ground, one long (or nothing).
	function wanted() {
		const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
		const side = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
		const dir = new THREE.Vector3();
		camera.getWorldDirection(dir);
		dir.y = 0;
		dir.normalize();
		const right = new THREE.Vector3(-dir.z, 0, dir.x);
		const want = dir.multiplyScalar(fwd).add(right.multiplyScalar(side));
		return want.lengthSq() > 0 ? want.normalize() : want;
	}

	// slow: in a fight, behind your fists or staggered, a share of your walking speed (and no hurrying).
	function walk(dt, slow = 1) {
		const want = wanted().multiplyScalar(slow < 1 ? WALK * slow : keys.has('ShiftLeft') || keys.has('ShiftRight') ? HURRY : WALK);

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

	// What's under the crosshair, and what E would do with it.
	function aim() {
		ray.setFromCamera(new THREE.Vector2(0, 0), camera);
		ray.far = 4.5;
		aimed = null;
		const v = view;
		if (!v) return hud.prompt('');
		if (me.mode === 'seat') {
			const b = buttons3d.hit(ray);
			buttons3d.hovered(b);
			if (b) {
				aimed = { kind: 'button', b };
				return hud.prompt(`E · ${b.item.label}`);
			}
			if (v.legal && v.legal.roulette) {
				const spot = felt3d.spotAt(ray);
				felt3d.table.light(spot);
				aimed = spot ? { kind: 'spot', spot } : null;
				return hud.prompt(spot ? `E · ${spotText(v, spot)}` : '');
			}
			const k = v.legal && v.legal.draw ? felt3d.cardAt(ray, v.you, v.handNo) : -1;
			aimed = k >= 0 ? { kind: 'card', k } : null;
			return hud.prompt(aimed ? 'E · pick this card to swap' : '');
		}
		if (tween) return hud.prompt('');
		if (me.mode === 'jail') return hud.prompt('');
		camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
		for (const hit of ray.intersectObjects(interactive, false)) {
			const o = hit.object;
			if (!o.visible) continue;
			if (o.userData.bag) {
				if (hit.distance > Town.CONTACT_REACH + 0.6) continue;
				aimed = { kind: 'bag' };
				break;
			}
			if (o.userData.contact) {
				if (v.jobs && v.jobs.play) continue; // you're on it already
				if (hit.distance > Town.CONTACT_REACH + 0.6) continue;
				if (Math.abs(hit.point.clone().sub(o.position).dot(camRight)) > 0.45) continue;
				aimed = { kind: 'contact', who: o.userData.contact };
				break;
			}
			if (o.userData.goon != null) {
				if (hit.distance > 4) continue;
				const off = hit.point.clone().sub(o.position);
				if (Math.abs(off.dot(camRight)) > 0.45) continue;
				aimed = { kind: 'goon', id: o.userData.goon };
				break;
			}
			if (o.userData.figure) {
				const i = o.userData.seat;
				// The people of the town have nothing for you but their jobs, and those have their own figure.
				if (i == null || !v.players[i] || v.players[i].townie || hit.distance > 4) continue;
				// Sprites are wide squares: only count a hit close to the middle of the person.
				const off = hit.point.clone().sub(o.position);
				if (Math.abs(off.dot(camRight)) > (o.userData.figure.intern ? 0.3 : 0.35)) continue;
				aimed = { kind: 'person', seat: i };
				break;
			}
			if (o.userData.table) {
				if (hit.distance > REACH) break;
				aimed = { kind: 'table', table: o.userData.table };
				break;
			}
			if (o.userData.place) {
				if (hit.distance > REACH + 0.5) break;
				aimed = { kind: 'place', place: o.userData.place, spot: o.userData.spot, room: o.userData.room };
				break;
			}
		}
		let text = '';
		if (aimed && aimed.kind === 'table') {
			const s = v.tables.find((x) => x.id === aimed.table.id);
			const full = s.seated.length >= s.max && !s.seated.some((i) => v.players[i] && v.players[i].townie);
			const watching = v.watching === s.id;
			const mine = v.players[v.you] ? v.players[v.you].stack : 0;
			const buy = s.bank ? ` · bets ${s.stakes}` : s.buyIn ? ` · buy in ${Math.min(mine, s.buyIn.max)}${mine > s.buyIn.max ? `, ${mine - s.buyIn.max} stays in your pocket` : ''}` : '';
			if (v.ended) text = `${s.title} · the game is over`;
			else if (shut(v, s)) text = `${s.title} · the casino opens at ${Town.opensAt('casino')}`;
			else if (s.opensAt != null) text = `${s.title} · opens at ${String(s.opensAt).padStart(2, '0')}:00 · ${watching ? 'F · stop watching' : 'F · watch'}`;
			else if (s.buyIn && mine < s.buyIn.min && !v.at) text = `${s.title} · a buy-in of ${s.buyIn.min}–${s.buyIn.max}: you have ${mine} · ${watching ? 'F · stop watching' : 'F · watch'}`;
			else text = `${full ? `${s.title} is full` : `E · sit at ${s.title}${buy}`} · ${watching ? 'F · stop watching' : 'F · watch'}`;
		} else if (aimed && aimed.kind === 'place') {
			const g = aimed.place === 'house' ? (v.house || []).find((x) => x.id === aimed.spot) : null;
			text = g ? `E · ${g.bankerSeat === v.you ? 'your table' : g.open ? `bet at ${g.banker}'s ${g.title}` : `${g.banker}'s table (closed)`}` : PLACE_PROMPT[aimed.place] || '';
			if (aimed.place === 'bed' || aimed.place === 'stash') {
				const H = v.home || {};
				const r = (H.rooms || []).find((x) => x.n === aimed.room);
				text = H.me && H.me.n === aimed.room ? (aimed.place === 'bed' ? (H.me.state === 'out' ? 'Your bed: locked out' : 'E · sleep in your bed') : `E · your lockbox (${H.me.stash})`) : `Room ${aimed.room}${r ? `: ${r.name}'s` : ': to let'}`;
			}
			if (aimed.place === 'motel' && v.home && !v.home.open) text = 'Gus is out until 06:00';
			if (aimed.place === 'cord' && v.you !== v.host) text = 'The cord: the host pulls it';

		}
		else if (aimed && aimed.kind === 'bag') {
			const P = v.jobs && v.jobs.play;
			text = P ? (P.practice ? 'E · grab it: the next lesson' : `E · grab it: ${P.next} come${P.guards.length > 1 ? '' : 's'} for you`) : '';
		}
		else if (aimed && aimed.kind === 'contact') {
			const j = jobFrom(v, aimed.who);
			if (j && j.meet === 'station') text = `E · say hello to ${j.who}`;
			else if (j && leading(contacts.get(j.who))) text = `Follow ${j.who} to the ${Town.shortName(j.place)}`;
			else if (j) text = j.block || (j.practice ? `E · show ${j.who} what you can do` : `E · ${j.big ? 'the big one: ' : ''}${j.title.toLowerCase()} · ${j.hit != null ? `${j.hit} dirty a bag` : 'a share of the box a bag'}, up to ${j.crowds.length} · ${j.energy} energy`);
		} else if (aimed && aimed.kind === 'goon') {
			const g = (v.gang ? v.gang.street : []).find((x) => x.id === aimed.id);
			const pet = !g && (v.gang ? [...(v.gang.pets || []), ...(v.gang.inside || [])] : []).find((x) => x.id === aimed.id);
			const nm = (x) => x.animal || 'goon';
			if (pet) text = pet.mine ? mineOf(v, pet.id) && mineOf(v, pet.id).state === 'jail' ? `E · your ${nm(pet)}, doing time: bail` : `E · your ${nm(pet)}${pet.guard ? ', your bodyguard' : ': send it out, or have it guard you'}` : `${nm(pet)} · ${pet.colour[1]}'s goon`;
			else text = !g ? '' : g.mine ? `E · your ${nm(g)}, at work` : g.loot ? (g.animal === 'gorilla' ? `A gorilla with loot: nobody takes it off a gorilla` : `E · tackle the ${nm(g)} in ${g.colour[1]}`) : `A ${nm(g)} in ${g.colour[1]}`;
		} else if (aimed && aimed.kind === 'person') {
			const p = v.players[aimed.seat];
			text = `E · ${p.name}${p.asleep ? ' (asleep)' : ''}`;
		}
		hud.prompt(text);
	}

	// Every counter and board you can use says so, in the same "key · action" words.
	const PLACE_PROMPT = {
		bank: 'E · the bank counter: pay in, take out, the vault',
		atm: 'E · the cash machine',
		bar: 'E · the bar',
		slots: 'E · the slots: 5 or 20 a pull',
		grocer: 'E · the grocer: coffee, sandwiches, the thermos, lockboxes',
		pawn: 'E · the pawn counter: tools',
		shelves: 'E · the shelves',
		motel: "E · Gus's desk: a room, the rent, your lockbox",
		bed: 'E · sleep',
		stash: 'E · the lockbox',
		cord: 'E · pull the cord: everyone off to town',
		trainseat: 'E · sit down',

		police: 'E · the front desk: the walrus',
		bench: 'E · sleep on the bench',
		beat: 'E · the beat: where the cop stands next',
		square: "E · the square's board: who's open now",
	};


	function buttonUnder(ndc) {
		ray.setFromCamera(ndc, camera);
		ray.far = 4.5;
		return buttons3d.hit(ray);
	}

	function cardUnder(ndc) {
		ray.setFromCamera(ndc, camera);
		ray.far = 4.5;
		return felt3d.cardAt(ray, view.you, view.handNo);
	}

	// ---- sound in the room ----------------------------------------------------------------------
	let listener = null;
	function ensureAudio() {
		if (listener) return true;
		const ctx = audioContext();
		if (!ctx) return false;
		THREE.AudioContext.setContext(ctx);
		listener = new THREE.AudioListener();
		camera.add(listener);
		for (const t of tables) {
			t.audio = new THREE.PositionalAudio(listener);
			t.audio.setRefDistance(2);
			t.audio.setRolloffFactor(1.4);
			t.audio.position.set(t.at.x, 1, t.at.z);
			scene.add(t.audio);
		}
		return true;
	}
	// A table's sounds (chips, dice, cards, a win) come from that table.
	setRoute((name) => {
		if (!['chips', 'dice', 'deal', 'win', 'lose', 'register'].includes(name) || !view || !view.table) return null;
		if (!ensureAudio()) return null;
		const t = tableById(view.table.id);
		return t && t.audio ? t.audio.getOutput() : null;
	});
	addEventListener('pointerdown', () => setTimeout(ensureAudio, 50));

	// ---- fights (fps-fight.js) ------------------------------------------------------------------
	const fights = makeFights({
		interactive,
		flash: (t) => hud.flash(t),
		scene,
		camera,
		solids,
		blocked,
		walk,
		wanted,
		speed: () => vel.length(),
		bob: () => bob,
		copAt: () => copHere(),
		send: hooks.send,
		beat: (m) => hooks.brawl && hooks.brawl(m),
		personAt(i) {
			const o = people.get(i);
			const d = posData.get(i);
			return o && { x: o.fig.base.x, z: o.fig.base.z, ry: d && d.samples.length ? d.samples[d.samples.length - 1].ry : 0 };
		},
		lookOf,
		nameOf: (i) => (view.players[i] ? view.players[i].name.replace(/^Bot /, '') : 'Someone'),
		// The family on their feet or at a table, as you see them: what a bullet can hit.
		targets: () => [...people].filter(([, o]) => o.p && o.place && !o.p.dead && !o.p.townie && !['jail', 'dead'].includes(o.place.kind)).map(([seat, o]) => ({ seat, x: o.fig.base.x, z: o.fig.base.z, h: o.place.lying ? 0.7 : (o.fig.intern ? 1 : 1.75) - (o.fig.lift || 0), holds: o.p.holds })),
		// Where you see goon `id` out on the street, or at its boss's heel.
		goonAt(id) {
			for (const o of goons.values()) if (o.kind !== 'inside' && o.g.id === id) return o.last ? { ...o.last, moving: !!o.moves } : null;
			return null;
		},
		// Your fists come up: the phone and any menu go away.
		putAway() {
			hud.closePlayerMenu();
			hud.closePlaceMenu();
			for (const d of dialogs) if (d && d.open) d.close();
			if (free) setFree(false);
			else if (phone.isUp()) phone.show(false);
		},
	});
	fights.goons((id) => (view && view.gang ? [...view.gang.street, ...view.gang.pets] : []).find((g) => g.id === id));
	// Where the cop is: on his beat, or running to a mugging.
	function copHere() {
		return Gang.copNow(view && view.gang, Date.now() + gangOffset, hNow());
	}

	// ---- each view -----------------------------------------------------------------------------
	const felt3d = new Felt(scene);
	const buttons3d = new TableButtons(scene);
	// Lay your play buttons on the felt, from the 2D action bar, whenever it changes.
	function syncButtons() {
		const t = me.mode === 'seat' && !tween && view && view.legal && view.at === me.table ? tableById(me.table) : null;
		if (!t || felt3d.table !== t) return buttons3d.sync([]);
		const sp = t.seats[me.slot];
		buttons3d.sync(readActions(), (a, r) => felt3d.spot(a, r), t.slotAngle(me.slot), new THREE.Vector3(sp.x, t.eye, sp.z));
	}
	new MutationObserver(() => syncButtons()).observe(document.getElementById('actions'), { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-hk', 'disabled', 'hidden'] });
	let view = null;
	let viewAt = 0;
	let turnKey = '';
	let freedFor = '';
	function freeForTurn() {
		if (!turnKey || turnKey === freedFor || !controls.isLocked || menuOpen() || tween) return;
		freedFor = turnKey;
		setFree(true);
	}
	let unwatchSent = '';
	let boardKey = '';
	function render(v) {
		view = v;
		viewAt = Date.now();
		phone.render(v);
		if (v.gang && v.gang.grab && v.gang.grab.fighting && !v.gang.grab.out && phone.isUp()) phone.show(false);
		burst.render(v);
		// Booze blurs the view for a while.
		const blur = v.town && v.town.me ? v.town.me.blur : 0;
		renderer.domElement.style.filter = blur > 0 ? `blur(${(blur * 3).toFixed(1)}px) saturate(${1 + blur * 0.4})` : '';
		ensureTables(v);
		const p = v.players[v.you];
		const jailed = !!(p && p.jailMs && !v.ended);
		const at = v.ended ? null : v.at;
		const slept = !jailed && v.town && v.town.me && v.town.me.sleep;
		const H = v.home;
		const tk = H ? JSON.stringify(H.trains.map((t) => Math.round(t.inMs / 500))) : '';
		if (H && tk !== trainKey) {
			trainKey = tk;
			town.setTrains(H.trains);
		}
		town.drawRooms(v);
		if (H && H.aboard && me.mode !== 'train' && !tween) boardTrain(v);
		else if (H && !H.aboard && me.mode === 'train') arrive();
		if (jailed && me.mode !== 'jail') goToJail();
		else if (!jailed && me.mode === 'jail') leaveJail();
		else if (slept && me.mode !== 'sleep' && !tween) goToSleep(slept.where);
		else if (!slept && me.mode === 'sleep') wakeUp();

		const detail = v.table && !v.ended ? tableById(v.table.id) : null;
		const slots = new Map(v.tables.map((s) => [s.id, slotsFor(s, tableById(s.id))]));
		if (leftAt && at !== leftAt) leftAt = null;
		if (!jailed && !slept) {
			if (at && at !== leftAt && (me.mode !== 'seat' || me.table !== at)) sitDown(at, slots.get(at));
			else if (!at && me.mode === 'seat') standUp();
		}
		if (pending && !at && v.tables.every((s) => !s.seated.includes(v.you)) && Date.now() - (pending.at ||= Date.now()) > 4000) pending = null;

		// The felt of the table you're at or watching, read from the real hand.
		felt3d.bind(detail);
		let anims = new Map();
		if (detail) {
			const viewer = me.mode === 'seat' ? new THREE.Vector3(detail.seats[me.slot].x, detail.eye, detail.seats[me.slot].z) : camera.position.clone();
			anims = felt3d.render(v, slotsFor(v.tables.find((s) => s.id === detail.id), detail), viewer);
		}
		fights.render(v, me.mode);
		tables.forEach((t, k) => t.update(v.tables[k], t === detail, slots.get(t.id)));
		placePeople(v, anims);
		placeGoons(v);
		placeContacts(v);

		const bk = JSON.stringify([v.standings.slice(0, 4).map((s) => [s.name, s.score, s.seat === v.you]), v.players.filter(Boolean).length, v.ended, v.lastCall]);
		if (bk !== boardKey) {
			boardKey = bk;
			drawBoard(v);
		}
		drawJailSign(v);

		town.drawSlots(v.slot);
		hud.render(v, me);
		syncButtons();
		if (detail && !(v.legal && v.legal.roulette)) detail.light(null);
		// Your turn at the table: let go of the mouse so you can click the buttons (or press 1–9).
		// Once per decision: if the mouse is being taken back just now, as soon as it's back.
		const h = v.hand;
		const r = v.round;
		const mine = v.seats && v.seats[v.you];
		// (Not at the wheel: there you aim at the felt.)
		turnKey = v.legal && !v.legal.roulette && v.at && me.mode === 'seat' ? JSON.stringify([v.at, v.handNo ?? v.roundNo, v.legal, h && [h.phase, h.pot, h.board.length], mine && mine.hole && mine.hole.length, r && [r.phase, r.rolls.length, r.covered]]) : '';
		freeForTurn();
		if (v.watching !== unwatchSent) unwatchSent = '';
	}

	// ---- the loop ------------------------------------------------------------------------------
	const clock = new THREE.Clock();
	let lastSent = { at: 0, key: '' };
	let jailTick = 0;
	let beatTick = 0;
	// The arrow at the top: straight at where you're going, or at the door of the building it's in.
	// goalOf: a place, a table ({ table }) or somebody waiting for you ({ contact }), as
	// { place, x, z, near, name }, or null when there's nothing to go to any more.
	const pointAt = (t) => (target = (t && t.place) || t); // (the story says { place })
	function goalOf(t) {
		if (t.table) {
			const at = Town.TABLES[t.table];
			const s = view.tables.find((x) => x.id === t.table);
			return at && { place: Town.areaAt(at.x, at.z), x: at.x, z: at.z, near: 3.2, name: s ? s.title : 'the table' };
		}
		if (t.contact) {
			const j = jobFrom(view, t.contact);
			if (!j) return null;
			// Opal on the way there: the arrow follows her, and stays on when you're next to her.
			const o = contacts.get(t.contact);
			if (leading(o)) return { place: Town.areaAt(o.walk.x, o.walk.z), x: o.walk.x, z: o.walk.z, near: 3, stay: true, name: `Follow ${t.contact}` };
			return { place: j.place, ...Town.contactAt(j.place), near: 3, stay: j.meet === 'station', name: `${t.contact} · ${Town.PLACES[j.place].name}` };
		}
		// Somebody waiting for you there: straight to them.
		const waits = view.jobs && view.jobs.threads.some((x) => x.job && x.job.goon == null && x.job.place === t);
		return { place: t, ...(waits ? Town.contactAt(t) : Town.spotOf(t)), near: waits ? 3 : 6, name: Town.PLACES[t].name };
	}
	function pointTheWay() {
		const goal = target && view && !(view.home && view.home.aboard) ? goalOf(target) : null;
		if (!goal) return hud.arrow(null);
		const p = camera.position;
		const d = Math.hypot(goal.x - p.x, goal.z - p.z);
		const b = Town.buildingOf(goal.place);
		const inThere = Town.buildingOf(Town.areaAt(p.x, p.z)) === b;
		if (inThere && d < goal.near) {
			if (goal.stay) return hud.arrow(null);
			if (typeof target === 'string') hud.flash(`You're at the ${Town.PLACES[b] ? Town.shortName(b) : 'place'}.`);
			target = null;
			return hud.arrow(null);
		}
		// Playtest 12-22: straight at the building (its door from outside), not road corner to corner.
		// The card room's door is round the back: first the way into the Alley.
		const area = Town.areaAt(p.x, p.z);
		const next = b === 'cardroom' && !inThere && area !== 'alley' ? Town.alleyWay(area) : !inThere && Town.BUILDINGS[b] ? Town.doorOf(b) : goal;
		const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
		const want = Math.atan2(-(next.x - p.x), -(next.z - p.z));
		let a = want - e.y;
		while (a > Math.PI) a -= 2 * Math.PI;
		while (a < -Math.PI) a += 2 * Math.PI;
		hud.arrow(-a, `${goal.name} · ${Math.round(d)} m`);
	}
	renderer.setAnimationLoop(() => {
		const dt = Math.min(clock.getDelta(), 0.05);
		const now = performance.now();

		// A menu opened: let go of the mouse; it closed: take it back.
		const menu = menuOpen();
		if (menu && controls.isLocked) unlockMouse();
		if (menu && !wasMenu) hud.pause(false);
		if (!menu && wasMenu && walkedIn && !hud.paused()) {
			free = false;
			hud.freeCursor(false);
			lockMouse();
		}
		// Closed before you ever walked in (the Bank from the start screen): the cover comes back,
		// or there'd be nothing to click that takes the mouse.
		if (!menu && wasMenu && !walkedIn) hud.pause(true, true);
		wasMenu = menu;

		if (tween) {
			fights.guard(false);
			tween.t = Math.min(1, tween.t + dt / 0.35);
			const e = tween.t * tween.t * (3 - 2 * tween.t);
			camera.position.lerpVectors(tween.p0, tween.p1, e);
			camera.quaternion.slerpQuaternions(tween.q0, tween.q1, e);
			if (tween.t === 1) {
				tween = null;
				controls.enabled = true;
				syncButtons();
				freeForTurn();
			}
		} else if (me.mode === 'walk' && fights.step(dt, now, controls.isLocked)) {
			// The fight moves you.
		} else if (controls.isLocked && me.mode === 'train' && me.trainSeat != null) {
			if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some((k) => keys.has(k))) standOnTrain();
		} else if (controls.isLocked && (me.mode === 'walk' || me.mode === 'train')) {
			walk(dt, fights.reeling() ? 0.35 : 1);

		} else if (controls.isLocked && me.mode === 'jail') {
			// The yard: walk about inside the cell.
			walk(dt);
			camera.position.x = Math.min(J.x1 - 0.3, Math.max(J.x0 + 0.3, camera.position.x));
			camera.position.z = Math.min(J.z1 - 0.3, Math.max(J.z0 + 0.3, camera.position.z));
		}
		// On the train: rolling once the cord is pulled, slowing at the end; then off at the platform.
		if (view && view.home && me.mode === 'train') {
			const H = view.home;
			const left = H.rideMs == null ? null : H.rideMs - (Date.now() - viewAt);
			town.setRolling(H.departed && left != null && left > 2000 ? 1 : 0);
			if (left != null && left <= 0 && !tween) arrive();
		}
		if (fights.held()) {
			aimed = null;
			hud.prompt('');
		} else if (controls.isLocked) aim();

		else hud.prompt('');
		const duel = view && view.challenges.find((c) => c.to === view.you);
		if (fights.held() || (walkedIn && fights.hint())) hud.hint(aimed && aimed.kind === 'bag' ? '' : fights.hint());
		else if (me.mode === 'sleep') hud.hint(view && view.gang && view.gang.grab ? 'Somebody is at your pockets! Any key: wake up' : '');
		else
		hud.hint(!walkedIn ? '' : duel && controls.isLocked ? `${view.players[duel.from] ? view.players[duel.from].name : 'Someone'} wants a coin flip for ${duel.stake}: Y to accept, N to decline` : phone.isUp() ? '' : free ? (me.mode === 'seat' ? 'Click a button or press its number · right-click or a click on the room: look around' : 'A click on the room: look around') : me.mode === 'seat' ? '' : view && view.watching ? 'Q · back to the floor' : '');

		// Walked away from the table you watch: stop watching.
		if (view && view.watching && me.mode === 'walk' && unwatchSent !== view.watching) {
			const t = tableById(view.watching);
			if (t && Math.hypot(camera.position.x - t.at.x, camera.position.z - t.at.z) > 7) {
				unwatchSent = view.watching;
				hooks.send({ t: 'unwatch' });
			}
		}

		// Where you are, for everyone else (about 10 times a second, when it changes).
		if (view && now - lastSent.at > 100) {
			const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
			const p = me.mode === 'seat' && tableById(me.table) ? tableById(me.table).seats[me.slot] : camera.position;
			const msg = [p.x, p.z, Math.round(e.y * 100) / 100, vel.length() > 0.3 && me.mode !== 'seat' ? 1 : 0, me.mode === 'seat' ? me.slot : pending ? pending.slot : -1];
			const key = msg.map((x) => (typeof x === 'number' ? Math.round(x * 50) : x)).join();
			if (key !== lastSent.key || now - lastSent.at > 1000) {
				lastSent = { at: now, key };
				hooks.move(msg);
			}
		}

		for (const t of tables) t.frame(now, dt);
		felt3d.update(dt);
		buttons3d.update(dt);
		movePeople(now);
		moveGoons(now);
		moveContacts(now);
		fights.draw(dt, now);
		town.frame(now, hNow(), copHere());
		if (now - beatTick > 2000) {
			beatTick = now;
			town.drawBeat(hNow());
			if (view) drawBoards(view);
		}
		pointTheWay();
		if (ghostMesh.visible) {
			const g = ghostAt();
			ghostMesh.position.set(g.x, 0.45, g.z);
		}
		phone.tick(); // the ghost table, and noticing you've reached someone who's waiting
		// The cat naps every other half minute.
		const catRow = Math.floor(now / 30000) % 2;
		const catN = catRow ? 9 : 10;
		cat.material.map.offset.set((Math.floor(now / 160) % catN) / 10, 1 - (catRow + 1) / 3);
		if (view && now - jailTick > 1000) {
			jailTick = now;
			drawJailSign(view);
		}
		// The phone's viewfinder, about 15 times a second while it's up.
		const finder = phone.finder();
		if (finder && now - finderAt > 65) {
			finderAt = now;
			drawPhoto(finder.canvas, finder.front, 640);
		}
		draw();
	});

	if (DEBUG_HOOKS) {
		window.fps = {
			camera,
			phone: (app) => phoneUp(true, app),
			me,
			get aimed() { return aimed; },
			people,
			posData,
			get tables() { return tables; },
			felt: felt3d,
			buttons: buttons3d,
			lock: lockMouse,
			unlock: () => setFree(true),
			use,
			watch: watchKey,
			stand: standKey,
			// Stand at (x, z) looking at (lx, ly, lz).
			place(x, z, lx, ly, lz) {
				camera.position.set(x, EYE, z);
				camera.lookAt(lx, ly, lz);
			},
			free: () => free,
			send: (msg) => hooks.send(msg),
			hud,
			hours: () => hNow(),
			fights,
			blocked,
			point: pointAt,
			target: () => target,
			turn: () => ({ turnKey, freedFor, locked: controls.isLocked, tween: !!tween, menu: menuOpen(), free }),
		};
	}

	return { render, positions, brawls: (list) => view && fights.brawls(list, view.you), phone: (app) => phoneUp(true, app), point: pointAt };
}
