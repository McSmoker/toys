// Draws one frame of the simulation. Reads the state, changes nothing.
import { G, P, E, T, ST, SC, FULL, MODE, NP, NE, pb, eb, B } from '../sim/core.js';
import { MOVES, FIGHTERS, allMoves } from '../sim/moves.js';
import { reach } from './reach.js';
import { ENEMIES, ELITES, PROPS, SHOTS, PICKS, EK } from '../sim/things.js';
import { HAZ, FLG } from '../sim/body.js';
import { roomOf, themeOf } from '../sim/flow.js';
import { sprite, moveKey, prebake, bakeSome } from './sprites.js';
import { fighterLook, foeLook, HUMAN } from './looks.js';
import { propArt, shotArt, pickArt, botArt, tinted } from './art.js';
import { buildRoom, drawBack, drawFront, HORIZON, FLOOR0, W, H, INK } from './stage.js';
import { Fx, PCOL } from './fx.js';
import { drawText, center, textW } from './font.js';
import { drawHud, drawScene } from './hud.js';

export { PCOL };
const ELCOL = ['', '#ffb020', '#8aa0ff', '#ffe850', '#ff5030', '#c080ff'];
const flook = new Map(), elook = new Map(), HELD1 = { stapler: 'stapler', exting: 'exting', club: 'club', dumbbell: 'dumbbell' };
export const lookOf = (ch, skin, item) => { const k = ch + '_' + skin + (item || ''); let l = flook.get(k); if (!l) { l = fighterLook(ch, skin); if (item) l = { ...l, prop: HELD1[item], key: l.key + '+' + item }; flook.set(k, l); } return l; };
export const foeLookOf = (id, pal) => { const k = id + (pal & 3); let l = elook.get(k); if (!l) elook.set(k, (l = foeLook(id, pal & 3))); return l; };

export class View {
	constructor(canvas) { this.c = canvas; canvas.width = W; canvas.height = H; this.g = canvas.getContext('2d', { alpha: false }); this.g.imageSmoothingEnabled = false; this.fx = new Fx(); this.mem = Array.from({ length: NE }, () => ({ id: 0, x: 0, z: 0, ph: 0, hp: 0, lag: 0, show: 0 })); this.room = null; this.key = ''; this.t = 0; this.lagHp = [0, 0, 0, 0]; }
	setRoom(s) {
		const q = roomOf(s), key = [s[G.mode], s[G.floor], s[G.room], s[G.route], s[G.arena], s[G.endless], s[G.t4]].join(); if (key === this.key) return; this.key = key;
		this.room = this.fx.room = buildRoom(themeOf(s), Math.max(640, s[G.rw] >> 8), 1 + s[G.floor] * 31 + s[G.room] * 7 + s[G.route] * 3 + (s[G.seed] & 255), !!s[G.scroll]); this.fx.clear();
		// Whoever could show up here gets painted early.
		for (let i = 0; i < NP; i++) if (s[pb(i)]) this.ready(s[pb(i) + P.ch], s[pb(i) + P.skin]);
		const ids = new Set(); (q.waves || []).forEach((w) => w.split(',').forEach((x) => ids.add(x.trim().split(' ')[0]))); (q.boss || '').split(',').forEach((x) => x && ids.add(x)); for (const id of ids) if (HUMAN(id)) prebake(foeLookOf(id, 0), ENEMIES[EK[id]].moves);
	}
	ready(ch, skin) { const k = 'r' + ch + '_' + skin; if (!flook.has(k)) { flook.set(k, 1); prebake(lookOf(ch, skin), allMoves(ch)); } }
	events(list, s, names = []) { for (const e of list) this.fx.event(e, s, names); }

	// A guess about a friend was wrong: slide them to where they really are instead of teleporting.
	nudge(a, b) { for (let n = 0; n < NE; n++) { const e = eb(n); if (!b[e] || a[e] !== b[e] || a[e + E.k] !== b[e + E.k]) continue; const dx = (a[e + E.x] - b[e + E.x]) / 256, dz = (a[e + E.z] - b[e + E.z]) / 256, dy = (a[e + E.y] - b[e + E.y]) / 256, m = this.mem[n]; if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < 1.5 || Math.abs(dx) > 120) continue; m.ox = (m.ox || 0) + dx; m.oy = (m.oy || 0) + dy; m.oz = (m.oz || 0) + dz; } }
	keyFor(s, n, e, look) {
		const st = s[e + E.st], f = s[e + E.f], m = this.mem[n], t = this.t, type = s[e];
		switch (st) {
			case ST.walk: { if (s[e + E.it] && PROPS[s[e + E.it] - 1].lift === 2) return 'carry:' + (Math.floor(m.ph * 8) & 7) + ':8'; return 'walk:' + (Math.floor(m.ph * 8) & 7) + ':8'; }
			case ST.run: return (look.skates ? 'skate:' : 'run:') + (Math.floor((look.skates ? t / 34 : m.ph / 2) * 8) & 7) + ':8';
			case ST.jump: return s[e + E.vy] > -60 ? 'jumpup' : 'jumpdn';
			case ST.attack: { const mv = MOVES[s[e + E.mv]]; return mv ? moveKey(mv, f, mv.foe) : 'guard'; }
			case ST.hurt: return (s[e + E.sn] ^ n) & 1 ? 'hurt1' : 'hurt2';
			case ST.air: if (s[e + E.fl] & FLG.safe) return 'jumpdn'; return s[e + E.vy] > 280 ? 'air0' : s[e + E.vy] > -160 ? 'air1' : 'air2';
			case ST.down: return 'down'; case ST.ko: return 'ko'; case ST.getup: return f < 8 ? 'getup' : 'land'; case ST.block: return 'block';
			case ST.dodge: { const D = type === T.fighter ? FIGHTERS[s[e + E.k]].dash : 0, air = s[e + E.ad] && s[e + E.y] > 0; return air ? 'flykick:p' : !D || D.an === 'ball' ? 'ball:l:' + ((f >> 2) & 3) : D.an + ':h'; } case ST.hold: return 'hold'; case ST.held: return s[e + E.y] > 256 * 14 ? 'air1' : 'held:' + ((t >> 2) & 7) + ':8';
			case ST.dizzy: return 'dizzy:' + ((t >> 3) & 7) + ':8'; case ST.revive: return 'revive'; case ST.search: return 'search'; case ST.land: return 'land'; case ST.spawn: return 'spawn';
			case ST.taunt: return type === T.enemy ? 'skill:' + ((t >> 2) & 7) + ':8' : 'taunt'; case ST.win: return 'win:' + ((t >> 3) & 3) + ':4'; case ST.ride: return 'ride:h'; case ST.flee: return 'flee:' + (Math.floor(m.ph / 2 * 8) & 7) + ':8';
		}
		if (s[e + E.it] && PROPS[s[e + E.it] - 1].lift === 2) return 'lift'; return 'idle:' + (((t + n * 13) >> 3) % 6) + ':6';
	}
	blit(sp, x, y, fc, mode, col) { const g = this.g, img = mode === 1 ? sp.f : mode === 2 ? tinted(sp, col) : sp.c; if (fc >= 0) g.drawImage(img, x - sp.ox, y - sp.oy); else { g.save(); g.translate(x + 1, 0); g.scale(-1, 1); g.drawImage(img, -sp.ox, y - sp.oy); g.restore(); } }
	body(s, n, e, cam, o) {
		const g = this.g, type = s[e], st = s[e + E.st], m = this.mem[n], q = type === T.enemy ? ENEMIES[s[e + E.k]] : null, i = n < NP ? n : -1; if (st === ST.out) return;
		const mx = m.ox || 0, my = m.oy || 0, mz = m.oz || 0; let x = Math.round(s[e + E.x] / 256 + mx) - cam, y = Math.round(FLOOR0 + s[e + E.z] / 256 + mz - Math.max(0, s[e + E.y] / 256 + my)); const fc = s[e + E.fc], hs = s[e + E.hs], hurt = st === ST.hurt || st === ST.air || st === ST.held; if (x < -120 || x > 760) return;
		if (hs > 0 && hurt) x += this.t & 1 ? 2 : -1; let sp;
		const item = s[e + E.it] ? PROPS[s[e + E.it] - 1] : null, el = s[e + E.el];
		if (q && !HUMAN(q.id)) { const atk = st === ST.attack && MOVES[s[e + E.mv]] && s[e + E.f] < MOVES[s[e + E.mv]].su; sp = botArt(q.id, (this.t >> 2) & 3, atk ? 1 : st === ST.dizzy || s[e + E.hp] <= 0 ? 2 : 0); if (st === ST.idle && q.fly) y += Math.round(Math.sin(this.t / 14 + n) * 3); }
		else { const look = i >= 0 ? lookOf(s[pb(i) + P.ch], s[pb(i) + P.skin], item && HELD1[item.id] ? item.id : '') : foeLookOf(q.id, s[e + E.pal]); sp = sprite(look, this.keyFor(s, n, e, look)); }
		// Shadow, player ring
		const sh = Math.max(4, (q ? q.hw : 13) + 3 - (s[e + E.y] >> 13)), sy = Math.round(FLOOR0 + s[e + E.z] / 256 + mz); g.fillStyle = '#15101c'; g.globalAlpha = 0.35; g.fillRect(x - sh, sy - 2, sh * 2, 4); g.fillRect(x - sh + 3, sy - 3, sh * 2 - 6, 6); g.globalAlpha = 1;
		if (i >= 0) this.ring(x, sy, i, st);
		const blink = s[e + E.iv] > 14 && st !== ST.attack && st !== ST.dodge && this.t & 4; if (blink && !o.calm) g.globalAlpha = 0.45;
		if (el) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.blit(sp, x + a, y + b, fc, 2, this.t & 8 ? ELCOL[el] : '#ffffff');
		if (i >= 0 && s[pb(i) + P.meter] >= FULL && this.t & 8) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.blit(sp, x + a, y + b, fc, 2, PCOL[i]);
		if (st === ST.dodge && !o.calm) { g.globalAlpha = 0.3; this.blit(sp, x - (s[e + E.vx] >> 6), y, fc, 2, i >= 0 ? PCOL[i] : '#fff'); g.globalAlpha = 1; }
		const white = hs > 0 && hurt && (o.calm ? false : hs > 3) && m.show > 116; this.blit(sp, x, y, fc, white ? 1 : 0);
		if (st === ST.attack) { const l = MOVES[s[e + E.mv]] && reach(MOVES[s[e + E.mv]], s[e + E.f], this.t); if (l) for (const [a, b, w, h, c] of l) { g.fillStyle = c; g.fillRect(fc >= 0 ? x + a : x - a - w + 1, y - b, w, h); } }
		const tint = s[e + E.sl] > 0 ? '#80d0ff' : s[e + E.br] > 0 ? '#ff7020' : s[e + E.sh] > 0 && this.t & 2 ? '#c0f8ff' : s[e + E.wt] > 0 ? '#3080e0' : s[e + E.bf] > 0 && this.t & 8 ? '#ffd040' : ''; if (tint) { g.globalAlpha = s[e + E.wt] > 0 && !s[e + E.sl] ? 0.2 : 0.38; this.blit(sp, x, y, fc, 2, tint); } g.globalAlpha = 1;
		if (s[e + E.br] > 0 && this.t % 5 === 0) this.fx.add({ k: 'fire', x: x + cam + Math.random() * 20 - 10, y: (s[e + E.y] >> 8) + Math.random() * 40, z: s[e + E.z] >> 8, l: 16, s: 0.7 }); if (s[e + E.wt] > 0 && this.t % 11 === 0) this.fx.add({ k: 'sweat', x: x + cam + Math.random() * 20 - 10, y: (s[e + E.y] >> 8) + 30, z: s[e + E.z] >> 8, l: 16, g: 0.1, c: '#80c8f0' });
		if (item && item.lift === 2 && i >= 0) { const a = propArt(item.id, 0); g.drawImage(a.c, x - a.ox + (st === ST.attack ? fc * 14 : 0), y - (st === ST.attack ? 40 : (sp.head || 50) + 14) - a.oy); }
		const top = y - (q ? q.hh : 66) - 10;
		if (st === ST.dizzy) for (let k = 0; k < 3; k++) { const a = this.t / 9 + k * 2.1; g.fillStyle = INK; g.fillRect(Math.round(x + Math.cos(a) * 15) - 2, Math.round(top + 6 + Math.sin(a) * 4) - 2, 5, 5); g.fillStyle = '#ffd050'; g.fillRect(Math.round(x + Math.cos(a) * 15) - 1, Math.round(top + 6 + Math.sin(a) * 4) - 1, 3, 3); }
		if (st === ST.block) { g.fillStyle = '#a0d8ff'; for (let k = -10; k < 11; k++) g.fillRect(x + fc * Math.round(18 + Math.sqrt(100 - k * k) * 0.5), y - 36 + k * 2, 2, 2); }
		if (q) { // the tell
			if (st === ST.attack) { const mv = MOVES[s[e + E.mv]], f = s[e + E.f]; if (mv && f < mv.su) { if (mv.line && mv.su > 26) { const w = Math.min(640, (mv.far || 200)), a = 0.12 + 0.12 * ((f >> 2) & 1); g.fillStyle = '#ff3040'; g.globalAlpha = a; g.fillRect(fc > 0 ? x : x - w, sy - 9, w, 18); g.globalAlpha = 1; } if ((q.boss || q.tok > 1 || mv.su >= 28) && f & 4) { const bx = x - 4; g.fillStyle = INK; g.fillRect(bx - 1, top - 7, 9, 14); g.fillStyle = '#ff5040'; g.fillRect(bx + 1, top - 5, 5, 6); g.fillRect(bx + 1, top + 3, 5, 3); } } }
			if (m.show > 0 && !q.boss && !q.dummy && s[e + E.hp] > 0) { g.fillStyle = INK; g.fillRect(x - 13, top, 26, 4); g.fillStyle = '#ff5a4a'; g.fillRect(x - 12, top + 1, Math.max(1, Math.round((24 * s[e + E.hp]) / s[e + E.mhp])), 2); }
			if (el) center(g, ELITES[el].name, x, top - 9, ELCOL[el], 1, INK);
			if (q.shield && s[e + E.fl] & FLG.broken) { /* shield gone: nothing extra */ }
			if (s[G.env] === 100 + n) this.env(x, top - 14);
		} else {
			if (s[G.env] === i + 1) this.env(x, top - 20);
			if (st === ST.ko) { const w = 30; g.fillStyle = INK; g.fillRect(x - w / 2 - 1, y - 25, w + 2, 6); g.fillStyle = '#80f080'; g.fillRect(x - w / 2, y - 24, Math.round((w * Math.min(100, s[e + E.rv])) / 100), 4); if (this.t & 16) center(g, 'HELP', x, y - 36, '#ff8070', 1, INK); }
			else if (!o.hideTags) { const name = (o.names && o.names[i]) || 'P' + (i + 1), c = PCOL[i]; center(g, name, x, top - 6, c, 1, INK); this.mark(x, top + 4, i); }
			if (st === ST.held) center(g, 'MASH!', x, top - 16, '#fff', 1, INK);
		}
	}
	ring(x, y, i, st) { const g = this.g; g.fillStyle = PCOL[i]; const n = 26; for (let k = 0; k < n; k++) { if (i === 1 && k & 1) continue; if (i === 2 && k % 6 < 2) continue; if (i === 3 && k % 3 === 0) continue; const a = (k / n) * 6.283; g.fillRect(Math.round(x + Math.cos(a) * 18) - 1, Math.round(y + Math.sin(a) * 6), 2, 1); } }
	// Shape as well as colour: arrow, square, diamond, circle.
	mark(x, y, i) { const g = this.g, R = [[7, 5, 3, 1], [5, 5, 5, 5], [1, 3, 5, 3, 1], [3, 5, 5, 3]][i]; g.fillStyle = INK; R.forEach((w, k) => g.fillRect(x - (w >> 1) - 1, y + k - 1, w + 2, 3)); g.fillStyle = PCOL[i]; R.forEach((w, k) => g.fillRect(x - (w >> 1), y + k, w, 1)); }
	env(x, y) { const a = pickArt('envelope'), b = Math.round(Math.sin(this.t / 10) * 2); this.g.drawImage(tinted(a, '#ffd050'), x - a.ox - 1, y - a.oy + b); this.g.drawImage(tinted(a, '#ffd050'), x - a.ox + 1, y - a.oy + b); this.g.drawImage(a.c, x - a.ox, y - a.oy + b); }

	ell(x, y, rx, ry, col, a = 1) { const g = this.g; g.globalAlpha = a; g.fillStyle = col; for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.5)) ** 2)); g.fillRect(x - w, y + j, w * 2, 1); } g.globalAlpha = 1; }
	warn(y, h = 32) { const g = this.g; g.globalAlpha = this.t & 8 ? 0.35 : 0.18; g.fillStyle = '#ff4040'; g.fillRect(0, y - (h >> 1), W, h); g.globalAlpha = 1; }
	hazFlat(s, e, cam) {
		const g = this.g, k = s[e + E.k], x = Math.round(s[e + E.x] / 256) - cam, z = Math.round(FLOOR0 + s[e + E.z] / 256), t = s[e + E.f], life = s[e + E.life], temp = life > 0;
		switch (k) {
			case HAZ.belt: { const d = s[e + E.a1], o = (t * d * 0.82) % 22; g.save(); g.beginPath(); g.rect(x - 110, FLOOR0 - 6, 220, 116); g.clip(); g.fillStyle = '#3a3a48'; g.fillRect(x - 110, FLOOR0 - 6, 220, 116); g.fillStyle = '#50505f'; for (let i = -1; i < 12; i++) for (let j = 0; j < 116; j++) { const a = Math.abs(j - 58) * 0.16 * -d; g.fillRect(Math.round(x - 110 + i * 22 + o + a), FLOOR0 - 6 + j, 7, 1); } g.fillStyle = '#f0c030'; g.fillRect(x - 110, FLOOR0 - 6, 220, 2); g.fillRect(x - 110, FLOOR0 + 108, 220, 2); g.fillStyle = '#26222e'; g.fillRect(x - 110, FLOOR0 - 6, 3, 116); g.fillRect(x + 107, FLOOR0 - 6, 3, 116); g.restore(); break; }
			case HAZ.zap: { const c = temp ? 130 - life : (t + (s[e + E.x] >> 8)) % 240, on = c > 70 && c < 125, w = c > 44 && c <= 70 && this.t & 4; g.globalAlpha = 0.85; g.fillStyle = on ? (this.t & 2 ? '#d0fcff' : '#50d0f0') : w ? '#c0a030' : '#26304a'; g.fillRect(x - 38, FLOOR0 - 4, 76, 112); g.globalAlpha = 1; g.fillStyle = on ? '#ffffff' : '#465a80'; for (let i = 0; i < 6; i++) g.fillRect(x - 38, FLOOR0 - 4 + i * 20, 76, 1); for (let i = 0; i < 5; i++) g.fillRect(x - 38 + i * 18, FLOOR0 - 4, 1, 112); if (on) { g.fillStyle = '#fff'; let px = x - 36, py = FLOOR0 + ((this.t * 37) % 100); for (let i = 0; i < 16; i++) { g.fillRect(px, py, 5, 2); px += 4; py += ((i * 7 + this.t) % 11) - 5; } } break; }
			case HAZ.oil: this.ell(x, z, 46, 17, '#1c1826', 0.8); this.ell(x - 10, z - 4, 16, 4, '#5a4a78', 0.7); this.ell(x + 14, z + 5, 9, 2, '#4a7888', 0.7); break;
			case HAZ.water: this.ell(x, z, 34, 12, '#4090d0', Math.min(0.55, life / 60)); this.ell(x - 8, z - 3, 12, 3, '#c0ecfc', Math.min(0.6, life / 60)); break;
			case HAZ.soup: this.ell(x, z, 34, 12, '#d86028', Math.min(0.85, life / 60)); this.ell(x - 6, z - 2, 14, 4, '#f8a050', Math.min(0.9, life / 60)); if (this.t % 24 === e % 24) this.fx.add({ k: 'puff', x: x + cam, y: 4, z: s[e + E.z] >> 8, vy: 0.6, l: 26, c: '#f8e0c0' }); break;
			case HAZ.steam: { g.fillStyle = INK; g.fillRect(x - 17, z - 7, 34, 14); g.fillStyle = '#707888'; for (let i = 0; i < 6; i++) g.fillRect(x - 15 + i * 5, z - 5, 3, 10); break; }
			case HAZ.tile: case HAZ.stamp: case HAZ.bombs: if (temp) { const r = s[e + E.a1], f = Math.max(0, life - 8) / 62; this.ell(x, z, r, Math.round(r * 0.75), k === HAZ.stamp ? '#c02838' : '#201824', 0.18 + 0.4 * (1 - f)); g.fillStyle = this.t & 4 ? '#ff5040' : '#ffd050'; for (let i = 0; i < 28; i++) { const a = i * 0.2244; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(z + Math.sin(a) * r * 0.75), 2, 1); } } break;
			case HAZ.fork: { const c = t % 460; if (c >= 60 && c <= 130) this.warn(z, 30); break; }
			case HAZ.cars: if (temp && t < 60) this.warn(z, 32); break;
			case HAZ.clock: { const a = (s[e + E.a3] * Math.PI) / 180, on = t >= 40; this.ell(x, z, 132, 62, '#f4e4b8', 0.25); g.fillStyle = '#ffe098'; for (let i = 0; i < 12; i++) g.fillRect(Math.round(x + Math.sin(i * 0.5236) * 124) - 2, Math.round(z - Math.cos(i * 0.5236) * 58) - 1, 4, 3); g.fillStyle = on ? '#e83848' : '#a08050'; for (let k2 = 8; k2 < 130; k2++) g.fillRect(Math.round(x + Math.cos(a) * k2) - 2, Math.round(z + Math.sin(a) * k2 * 0.5) - 2, 5, 4); break; }
		}
	}
	hazTall(s, e, cam) {
		const g = this.g, k = s[e + E.k], x = Math.round(s[e + E.x] / 256) - cam, z = Math.round(FLOOR0 + s[e + E.z] / 256), t = s[e + E.f], life = s[e + E.life];
		if (k === HAZ.laser) { const c = t % 210; for (const y of [FLOOR0 - 6, FLOOR0 + 112]) { g.fillStyle = INK; g.fillRect(x - 5, y - 74, 10, 76); g.fillStyle = '#707888'; g.fillRect(x - 4, y - 73, 8, 74); g.fillStyle = c > 95 && c < 190 ? '#ff4050' : '#8a2030'; for (let i = 0; i < 4; i++) g.fillRect(x - 2, y - 66 + i * 18, 4, 4); } if (c > 96 && c < 190) { const on = c > 110; for (let i = 0; i < 4; i++) { const y0 = FLOOR0 - 6 - 64 + i * 18; g.fillStyle = on ? '#ff3048' : '#ff304860'; for (let j = 0; j < 118; j++) if (on || (j + this.t) & 4) g.fillRect(x - (on ? 1 : 0), y0 + j, on ? 3 : 1, 1); if (on) { g.fillStyle = '#ffd0d8'; g.fillRect(x, y0, 1, 118); } } } }
		if (k === HAZ.steam) { const c = t % 200; if (c > 60 && c < 160) { const on = c > 100; for (let i = 0; i < (on ? 11 : 3); i++) { const q = ((this.t * (on ? 3 : 1) + i * 17) % 100) / 100, w = Math.round((on ? 12 : 5) * (0.6 + q)); g.globalAlpha = (1 - q) * 0.75; g.fillStyle = '#f4f8fc'; g.fillRect(Math.round(x + Math.sin(i * 5 + this.t / 9) * 9 - w / 2), Math.round(z - q * (on ? 92 : 24) - w / 2), w, w); } g.globalAlpha = 1; } }
		if ((k === HAZ.tile || k === HAZ.stamp || k === HAZ.bombs) && life > 0) { const fall = Math.max(0, life - 8), y = z - fall * (k === HAZ.stamp ? 5 : 4.4); g.fillStyle = INK; if (k === HAZ.tile) { g.fillRect(x - 19, y - 7, 38, 8); g.fillStyle = '#e4dfd4'; g.fillRect(x - 18, y - 6, 36, 6); g.fillStyle = '#b8b4a8'; g.fillRect(x - 12, y - 4, 4, 1); g.fillRect(x + 4, y - 3, 5, 1); } else if (k === HAZ.stamp) { g.fillRect(x - 22, y - 15, 44, 16); g.fillStyle = '#c83848'; g.fillRect(x - 21, y - 14, 42, 14); g.fillStyle = INK; g.fillRect(x - 7, y - 44, 14, 30); g.fillStyle = '#a86c3c'; g.fillRect(x - 6, y - 43, 12, 29); g.fillStyle = '#c88a50'; g.fillRect(x - 5, y - 43, 3, 29); } else { const a = shotArt('parcel'); g.drawImage(a.c, x - a.ox, y - a.oy); } }
		if (k === HAZ.fork) { const c = t % 460; if (c > 130 && c < 290) { const a = botArt('forklift'), fx = Math.round(s[e + E.a2] / 256) - cam, d = s[e + E.a1]; this.ell(fx, z + 1, 40, 5, '#15101c', 0.4); this.blit(a, fx, z, d); } }
		if (k === HAZ.cars && life > 0 && t > 60) { const a = botArt('car', s[e + E.pal] & 3); this.ell(x, z + 1, 54, 6, '#15101c', 0.4); this.blit(a, x, z, 1); g.globalAlpha = 0.22; g.fillStyle = '#fff4b0'; g.beginPath(); g.moveTo(x - 50, z - 18); g.lineTo(x - 170, z - 34); g.lineTo(x - 170, z + 6); g.closePath(); g.fill(); g.globalAlpha = 1; }
	}
	prop(s, e, cam) {
		const g = this.g, q = PROPS[s[e + E.k]], x = Math.round(s[e + E.x] / 256) - cam + (s[e + E.hs] > 0 ? (this.t & 1 ? 2 : -2) : 0), y = Math.round(FLOOR0 + s[e + E.z] / 256 - s[e + E.y] / 256); if (x < -60 || x > 700) return;
		if (q.wall) { const y0 = FLOOR0 - 8, hurt = s[e + E.hp] < s[e + E.mhp]; for (let j = 0; j < 118; j += 1) { const px = x + 0; if (j % 2 === 0) { g.globalAlpha = 0.2; g.fillStyle = '#a8e4f8'; g.fillRect(px - 2, y0 - 122 + j, 4, 122); } } g.globalAlpha = 1; g.fillStyle = INK; g.fillRect(x - 4, y0 - 126, 8, 5); g.fillStyle = '#c0d8e4'; g.fillRect(x - 3, y0 - 125, 6, 3); g.fillStyle = '#e8fcff'; for (const [a, b, l] of [[-1, 20, 40], [1, 70, 60], [0, 120, 30]]) g.fillRect(x + a, y0 - 122 + b, 1, l); g.fillStyle = '#c0d8e4'; g.fillRect(x - 3, FLOOR0 + 106, 7, 5); if (hurt) { g.fillStyle = '#fff'; for (let i = 0; i < 22; i++) g.fillRect(x - 3 + ((i * 7) % 7), y0 - 60 + ((i * 29) % 70), 2, 3); } return; }
		const a = propArt(q.id, s[e + E.pal] & 3); this.ell(x, Math.round(FLOOR0 + s[e + E.z] / 256), q.hw + 2, 3, '#15101c', 0.35); g.drawImage(s[e + E.hs] > 2 ? a.f : a.c, x - a.ox, y - a.oy); if (q.secret && this.t % 90 < 6) { g.fillStyle = '#fff'; g.fillRect(x + 6, y - 22, 1, 5); g.fillRect(x + 4, y - 20, 5, 1); }
	}
	boxes(s, cam) { // training and debug: what can hit and what can be hit
		const g = this.g; for (let n = 0; n < NE; n++) { const e = eb(n), t = s[e]; if (t !== T.fighter && t !== T.enemy && t !== T.shot) continue; const x = (s[e + E.x] >> 8) - cam, y = FLOOR0 + (s[e + E.z] >> 8) - (s[e + E.y] >> 8), rect = (x0, y0, w, h, c) => { g.globalAlpha = 0.25; g.fillStyle = c; g.fillRect(x0, y0, w, h); g.globalAlpha = 1; g.fillRect(x0, y0, w, 1); g.fillRect(x0, y0 + h, w, 1); g.fillRect(x0, y0, 1, h); g.fillRect(x0 + w, y0, 1, h); }; if (t === T.shot) { const r = SHOTS[s[e + E.k]].r; rect(x - r, y - r, r * 2, r * 2, '#ff4040'); continue; } const hw = t === T.enemy ? ENEMIES[s[e + E.k]].hw : 13, hh = s[e + E.hh] || 60; rect(x - hw, y - hh, hw * 2, hh, s[e + E.iv] > 0 ? '#4080ff' : '#40e060'); if (s[e + E.st] === ST.attack) { const mv = MOVES[s[e + E.mv]], f = s[e + E.f]; if (mv && mv.box && f > mv.su && f <= mv.su + mv.ac) { const [a, b, c, d] = mv.box, fc = s[e + E.fc]; rect(fc > 0 ? x + a : x - b, y - d, b - a, d - c, '#ff4040'); } } }
	}
	// Effects run on a 60 a second clock of their own, whatever the screen does. Zero means nothing new to draw.
	due(now) { if (!this.at || now - this.at > 400) this.at = now - 17; const n = Math.floor((now - this.at) / (1000 / 60) + 0.15); this.at += (n * 1000) / 60; return n; }
	frame(s, o = {}) {
		const steps = o.steps ?? 1;
		const g = this.g; this.t += steps; this.fx.calm = !!o.calm; this.setRoom(s); bakeSome(o.bake ?? 3); for (let i = 0; i < steps; i++) this.fx.tick(); this.fx.cam = s[G.cam] >> 8;
		// Remember where feet were, so they don't slide.
		for (let n = 0; n < NE; n++) { const e = eb(n), t = s[e], m = this.mem[n]; if (m.ox || m.oy || m.oz) { m.ox *= 0.8; m.oy *= 0.8; m.oz *= 0.8; if (Math.abs(m.ox) + Math.abs(m.oy) + Math.abs(m.oz) < 0.5) m.ox = m.oy = m.oz = 0; } if (t !== T.fighter && t !== T.enemy) { m.id = m.ox = m.oy = m.oz = 0; continue; } const id = t * 100 + s[e + E.k] + 1, x = s[e + E.x], z = s[e + E.z]; if (m.id !== id) { m.id = id; m.x = x; m.z = z; m.hp = s[e + E.hp]; m.show = 0; m.ph = n * 0.17; } const dx = x - m.x, dz = z - m.z; if (Math.abs(dx) < 4000) m.ph += (Math.abs(dx) > Math.abs(dz) ? dx * s[e + E.fc] : Math.abs(dz) * 1.1) / (44 * 256); if (m.ph < 0) m.ph += 8; m.x = x; m.z = z; if (s[e + E.hp] < m.hp) m.show = 120; else if (m.show > 0) m.show--; m.hp = s[e + E.hp]; }
		const sk = this.fx.shake * (o.shake ?? 1), ox = Math.round((Math.random() * 2 - 1) * sk + this.fx.kick * (o.shake ?? 1)), oy = Math.round((Math.random() * 2 - 1) * sk * 0.6), cam = Math.round(s[G.cam] / 256) - ox, scrollv = (s[G.scroll] ? s[G.floort] : 0) * (s[G.scroll] / 10);
		g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = INK; g.fillRect(0, 0, W, H); g.translate(0, oy); drawBack(g, this.room, cam, this.t, scrollv, o.calm);
		const list = []; for (let n = 0; n < NE; n++) { const e = eb(n), t = s[e]; if (!t) continue; if (t === T.hazard) this.hazFlat(s, e, cam); if (t === T.fighter && !s[pb(n)]) continue; let z = s[e + E.z]; if (t === T.hazard) z = s[e + E.k] === HAZ.laser ? 30000 : z; if (t === T.prop && PROPS[s[e + E.k]].wall) z = 14000; if (t === T.fighter && s[e + E.gr]) z += 90; list.push([z, n, e, t]); }
		list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
		for (const [, n, e, t] of list) {
			if (t === T.fighter || t === T.enemy) this.body(s, n, e, cam, o); else if (t === T.prop) this.prop(s, e, cam); else if (t === T.hazard) this.hazTall(s, e, cam);
			else if (t === T.pick) { const k = PICKS[s[e + E.k]], x = Math.round(s[e + E.x] / 256) - cam, z = Math.round(FLOOR0 + s[e + E.z] / 256), y = z - (s[e + E.y] >> 8) - (k.id === 'envelope' ? 4 + Math.round(Math.sin(this.t / 10) * 2) : 0); if (s[e + E.f] > 700 && s[e + E.k] < 2 && this.t & 4) continue; const a = pickArt(k.id, k.id === 'coin' ? ((this.t + e) >> 2) & 3 : 0); this.ell(x, z, 8, 2, '#15101c', 0.35); if (k.id === 'envelope') { g.globalAlpha = 0.25; g.fillStyle = '#ffe080'; for (let i = 0; i < 60; i += 1) g.fillRect(x - 12 + (i >> 3), z - i, 24 - (i >> 2), 1); g.globalAlpha = 1; } g.drawImage(a.c, x - a.ox, y - a.oy); }
			else if (t === T.shot) { const x = Math.round(s[e + E.x] / 256) - cam, z = Math.round(FLOOR0 + s[e + E.z] / 256), y = z - (s[e + E.y] >> 8), q = SHOTS[s[e + E.k]]; this.ell(x, z, 7, 2, '#15101c', 0.3); const a = s[e + E.a1] ? propArt(PROPS[s[e + E.a1] - 1].id, 0) : shotArt(q.art || q.id); if (q.cloud) g.globalAlpha = 0.6; if (s[e + E.a1] || ['frog', 'duck', 'parcel', 'crate', 'gavel', 'bomb', 'bucket'].includes(q.art || q.id)) { g.save(); g.translate(x, y - (s[e + E.a1] ? 10 : 6)); g.scale((s[e + E.fc] || 1) * (q.size || 1), q.size || 1); g.rotate((Math.floor(s[e + E.f] / 4) * Math.PI) / (q.id === 'frog' ? 40 : 4)); g.drawImage(a.c, -Math.round(a.w / 2), -Math.round(a.h / 2)); g.restore(); } else if (q.size) g.drawImage(a.c, Math.round(x - (a.w * q.size) / 2), Math.round(y - (a.h * q.size) / 2), Math.round(a.w * q.size), Math.round(a.h * q.size)); else this.blit(a, x, y, s[e + E.fc]); g.globalAlpha = 1; }
		}
		this.fx.draw(g, cam); drawFront(g, this.room, cam); if (o.boxes) this.boxes(s, cam);
		if (this.fx.flash > 0) { g.fillStyle = 'rgba(255,250,230,0.28)'; g.fillRect(0, -10, W, H + 20); }
		if (s[G.slow] > 0 && s[G.boss] >= 2) { g.fillStyle = 'rgba(255,240,200,0.12)'; g.fillRect(0, -10, W, H + 20); }
		this.fx.words(g, cam); g.setTransform(1, 0, 0, 1, 0, 0);
		if (s[G.fade] > 0) { g.fillStyle = INK; const h = Math.min(360, s[G.scroll] ? s[G.fade] * 4 : s[G.fade] * 14); g.globalAlpha = Math.min(1, s[G.fade] / (s[G.scroll] ? 100 : 26)); g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
		if (!o.hideTags) drawHud(this, s, o); drawScene(this, s, o);
	}
}
