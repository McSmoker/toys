// What just happened in the match, turned into tracers, splinters, paper, words and sounds.
import { C as COL, SPLINTER, rgb } from './fx.js';
import { RULES, SQUADS, SHELLS, PROPS, TEAMS } from '../data/rules.js';

const K = 1 / 1024, R = Math.random, HOT = rgb(0xffa31a);
const teamRGB = TEAMS.map((t) => rgb(t.color));
// the look of a shot, by who fires it (or by weapon, for the crew around a gun)
const SHOT = {
	temps: { c: COL.white, len: 0.8, v: 44, w: 1.2 }, stapler: { c: COL.white, len: 0.8, v: 44, w: 1.2 }, closers: { c: COL.yellow, len: 0.45, v: 38, w: 1 }, baristas: { c: COL.white, len: 0.25, v: 24, w: 1.8, quiet: 1 }, sugar: { c: COL.white, len: 0.25, v: 24, w: 1.8, quiet: 1 },
	handymen: { c: COL.fire, len: 0.9, v: 50, w: 1.7, big: 1 }, labelers: { c: COL.paper, len: 1.5, v: 48, w: 2.4, big: 1 }, cart: { c: COL.red, len: 0.6, v: 40, w: 1.6 },
};

// sound(name, x, z, extra); word(text, x, z, kind, squad id)
export function happen(V, s, sound, word) {
	const fx = V.fx; let downs = 0;
	for (const e of s.ev) {
		const x = e.x * K, z = e.y * K;
		switch (e.t) {
			case 'shot': shot(V, s, e, x, z, sound, word); break;
			case 'down': {
				downs++;
				const a = V.anim.get(e.m), tm = s.players[e.o].t, d = (e.a * Math.PI) / 128, w = SQUADS[e.k].wheels;
				V.ghosts.push({ k: e.k, v: e.m & 3, tm, x, z, f: a ? a.f : 0, vx: Math.cos(d) * 2.6, vz: Math.sin(d) * 2.6, vy: w ? 1 : 3.2, y: 0.32, t: 0, spin: 0, wheels: w });
				V.anim.delete(e.m);
				fx.papers(5, x, 0.7, z, 1.8); fx.flash(x, 0.7, z, 0.9, COL.white, 0.09); fx.ring(x, z, 0.9, teamRGB[tm], 0.3); sound('down', x, z);
				if (w) { fx.burst(26, x, 0.6, z, 4, [COL.steel, COL.box, COL.paper, COL.dark], { up: 5, s: 0.16 }); fx.papers(24, x, 1, z, 3); fx.flash(x, 0.8, z, 3, COL.fire, 0.16); if (V.inView(x, z)) fx.kick(0.8); sound('burst', x, z); }
				break;
			}
			case 'break': {
				if (e.k === 'glass') { fx.burst(26, x, 0.8, z, 2.4, SPLINTER.glass, { up: 3.2, s: 0.1 }); fx.flash(x, 0.8, z, 1, COL.white, 0.08); if (V.inView(x, z)) fx.kick(0.25); sound('glass', x, z); break; }
				const big = PROPS[e.k].cov === 2;
				fx.burst(big ? 20 : 11, x, 0.5, z, 2.6, SPLINTER[e.k] || [COL.wood], { up: 3.4, s: 0.15 }); fx.papers(big ? 10 : 3, x, 0.8, z); fx.dust(big ? 8 : 4, x, z, 1.4);
				if (V.inView(x, z)) fx.kick(big ? 0.3 : 0.15);
				sound(big ? 'crash' : 'crunch', x, z); break;
			}
			case 'toss':
				sound('toss-' + e.k, x, z);
				if (e.k === 'paperweight') { fx.flash(x + 0.3, 1.2, z, 0.9, COL.white, 0.09); for (let i = 0; i < 5; i++) fx.puff(x + 0.3, 1.1, z, { vy: 1 + R(), vx: R() - 0.5, vz: R() - 0.5, s: 0.1, gr: 0.5, l: 0.6, c: COL.steam }); }
				break;
			case 'burst': {
				const cof = e.k === 'coffee', r = SHELLS[e.k].r * K;
				fx.flash(x, 0.4, z, r * 1.1, cof ? COL.fire : COL.white, 0.12); fx.ring(x, z, r, cof ? COL.coffee : COL.teal, 0.45);
				fx.burst(cof ? 22 : 16, x, 0.3, z, 3.6, cof ? [COL.coffee, COL.coffee, COL.white] : [COL.teal, COL.white, COL.steel], { up: 4, s: 0.12 }); fx.papers(7, x, 0.5, z, 2.4); fx.dust(9, x, z, 2.2, cof ? COL.steam : COL.dust);
				if (cof) for (let i = 0; i < 12 * fx.scale; i++) { const a = R() * 6.28, q = R() * r; fx.puff(x + Math.cos(a) * q, 0.15, z + Math.sin(a) * q, { vy: 0.7 + R() * 0.6, s: 0.12, gr: 0.4, l: 0.9 + R() * 0.7, c: COL.steam }); }
				if (V.inView(x, z)) { fx.kick(0.75); V.stop = 0.05; }
				sound('burst', x, z, e.k); break;
			}
			case 'pinned': word('PINNED', x, z, 'pin', e.id); sound('pinned', x, z); fx.ring(x, z, 1.8, HOT, 0.4); break;
			case 'flee': word('RUN!', x, z, 'run', e.id); fx.dust(6, x, z, 1.4); fx.papers(6, x, 0.6, z); sound('flee', x, z); break;
			case 'ready': V.pops.set(e.id, V.time); sound(e.k === 'urn' ? 'gurgle' : 'thunk', x, z); fx.ring(x, z, 1.5, COL.white, 0.35); fx.dust(6, x, z, 1.3); word({ ambush: 'HIDDEN', urn: 'COFFEE!' }[e.k] || 'READY', x, z, 'set', e.id); if (e.k === 'urn') V.shook.set('b' + ((e.y >> 10) * s.w + (e.x >> 10)), 1); break;
			case 'setting': sound(e.k === 'urn' ? 'tape' : 'wind', x, z); break;
			case 'sprung': word('AMBUSH!', x, z, 'flank', e.id); sound('sprung', x, z); fx.ring(x, z, 2.6, teamRGB[s.players[e.o].t], 0.4); fx.papers(8, x, 0.8, z, 2.6); if (V.inView(x, z)) { fx.kick(0.4); V.stop = 0.05; } break;
			case 'spilled': fx.burst(18, x, 0.5, z, 3, [COL.coffee, COL.coffee, COL.steel], { up: 3.5, s: 0.12 }); fx.ring(x, z, 1.8, COL.coffee, 0.45); sound('crash', x, z); break;
			case 'wind': sound('wind', x, z); break;
			case 'hammer': sound('tape', x, z); break;
			case 'built': fx.dust(5, x, z, 1); sound('thud', x, z); V.shook.set('b' + ((e.y >> 10) * s.w + (e.x >> 10)), 1); break;
			case 'joined': fx.ring(x, z, 0.7, COL.green, 0.4); break;
			case 'rank': for (let i = 0; i < 10; i++) fx.puff(x, 0.8, z, { vx: Math.cos(i * 0.63) * 1.2, vz: Math.sin(i * 0.63) * 1.2, vy: 1.6, s: 0.06, l: 0.7, c: COL.yellow }); word(RULES.rankNames[e.r].toUpperCase() + '!', x, z, 'rank', e.id); break;
			case 'taken': fx.ring(x, z, 3.4, teamRGB[e.tm], 0.8); fx.ring(x, z, 2.4, COL.white, 0.6); for (let i = 0; i < 14; i++) fx.bit(x + R() - 0.5, 2.4, z + R() - 0.5, { vx: (R() - 0.5) * 4, vz: (R() - 0.5) * 4, vy: 2.5, s: 0.15, paper: 1, c: i & 1 ? teamRGB[e.tm] : COL.white }); break;
			case 'lost': for (let i = 0; i < 8; i++) fx.puff(x, 0.4, z, { vx: Math.cos(i) * 1.1, vz: Math.sin(i) * 1.1, vy: 0.6, s: 0.12, gr: 0.4, l: 0.8, c: COL.dust }); break;
		}
	}
	if (downs > 1) { fx.kick(0.45); V.stop = Math.max(V.stop, 0.04); }
}

function shot(V, s, e, x, z, sound, word) {
	const fx = V.fx, tx = e.tx * K, tz = e.ty * K, d = Math.hypot(tx - x, tz - z) || 1, ux = (tx - x) / d, uz = (tz - z) / d, an = V.anim.get(e.m), L = SHOT[e.w] || SHOT.temps;
	if (an) an.kick = 1;
	sound(e.w, x, z);
	if (!V.inView(x, z) && !V.inView(tx, tz)) return;
	const gun = e.w === 'labelers', reach = gun ? 1.35 : e.w === 'cart' ? 0.75 : 0.85, y0 = gun ? 0.6 : e.w === 'cart' ? 1.3 : 0.55, mx = x + ux * reach, mz = z + uz * reach;
	if (!L.quiet) fx.flash(mx, y0, mz, L.big ? 0.62 : 0.36, COL.yellow, 0.07);
	if (gun && R() < 0.35) fx.bit(x, 0.8, z, { vx: -uz + R() - 0.5, vz: ux + R() - 0.5, vy: 2, s: 0.13, paper: 1 });
	// a hit lands on somebody; a miss goes past, or into whatever they hide behind
	const P = e.p !== undefined ? s.props[e.p] : null; let ex = tx, ez = tz, ey = 0.55;
	if (P) { const D = PROPS[P.k]; ex = P.x + D.w / 2 - ux * 0.35 + (R() - 0.5) * 0.7; ez = P.y + D.h / 2 - uz * 0.35 + (R() - 0.5) * 0.7; ey = 0.35 + R() * 0.5; } else if (!e.hit) { const o = 1.2 + R() * 1.6; ex += ux * o + (R() - 0.5) * 0.9; ez += uz * o + (R() - 0.5) * 0.9; ey = 0.1 + R() * 0.7; }
	fx.shot([mx, y0, mz], [ex, ey, ez], L, () => {
		if (e.hit) {
			const a = V.anim.get(e.to); if (a) { a.hurt = 1; a.hx = ux; a.hz = uz; }
			fx.burst(L.big ? 2 : 1, ex, 0.6, ez, 1.2, [COL.paper, COL.white, COL.yellow], { paper: 1, up: 2.4, s: 0.15, dx: ux, dz: uz }); fx.flash(ex, 0.6, ez, 0.3, COL.white, 0.06); sound('hit', ex, ez);
		} else if (P) {
			fx.burst(L.big ? 3 : 2, ex, ey, ez, 1.5, SPLINTER[P.k] || [COL.wood], { up: 2.6, s: 0.085, dx: -ux * 1.4, dz: -uz * 1.4 }); V.shook.set(e.p, 1); if (R() < 0.5) fx.puff(ex, ey, ez, { s: 0.07, gr: 0.4, l: 0.35 }); sound('chip', ex, ez, P.k);
		} else { fx.puff(ex, 0.08, ez, { s: 0.05, gr: 0.35, l: 0.3 }); if (R() < 0.3) fx.bit(ex, 0.1, ez, { vy: 1.5, vx: ux, vz: uz, s: 0.05, c: COL.steel }); if (R() < 0.12) sound('ric', ex, ez); }
	});
	if (e.side && e.hit) word('FLANKED', tx, tz, 'flank', e.fo);
}
