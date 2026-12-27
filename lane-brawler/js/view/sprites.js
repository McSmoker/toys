// From a move and a frame number to a baked sprite. Everything is painted once and kept.
import { Canvas, toCanvas, mix, ramp } from './raster.js';
import { paint, BASE, CW, CH } from './rig.js';
import { ANIMS as A0, cycle as C0, still as S0 } from './poses.js';
import { MORE, VCYCLE, VSTILL } from './poses-more.js';
export const ANIMS = { ...A0, ...MORE };
const cycleOf = (look) => (look.moves === 'v' ? VCYCLE : C0), stillOf = (look) => (look.moves === 'v' ? { ...S0, ...VSTILL } : S0);

const lerp = (a, b, t) => { const o = { ...b }; for (const k of ['h', 'a', 'b', 'f', 'g']) { const x = a[k] || BASE[k], y = b[k] || BASE[k]; o[k] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t]; } for (const k of ['l', 'n', 'r', 'w']) o[k] = (a[k] ?? BASE[k]) + ((b[k] ?? BASE[k]) - (a[k] ?? BASE[k])) * t; o.flip = t > 0.5 ? b.flip : a.flip; o.e = t > 0.5 ? b.e : a.e; return o; };
const cv = new Canvas(CW, CH, 115, 146), cv2 = new Canvas(CW, CH, 115, 146);

// The streak a limb leaves on its way from the wind-up to the hit.
const tip = (c, s, p, look) => { const h = s === 'b' ? c.hand2 : s === 'f' ? c.foot : s === 'g' ? c.foot2 : c.hand; if (s === 'w' && look.prop) { const a = ((p.w ?? 60) - (p.r || 0)) * Math.PI / 180, L = look.prop === 'mop' ? 38 : 30; return [h[0] + Math.cos(a) * L, h[1] + Math.sin(a) * L]; } return h; };
const STRAIGHT = new Set(['jab', 'cjab', 'cross', 'barrage', 'sidekick', 'flykick', 'vflick', 'vpalm', 'vkick', 'vtoe', 'vakick', 'vdeal', 'vaflick', 'vwall']);
function smear(look, from, to, s, k, straight) {
	cv2.clear(); paint(look, from, cv2); const a = tip(cv2, s, { ...BASE, ...from }, look); if (from.flip !== to.flip) a[0] *= -1; const b = tip(cv, s, { ...BASE, ...to }, look), foot = s === 'f' || s === 'g', c = foot ? [to.h[0], to.h[1]] : [to.h[0] + 4, to.h[1] + 14];
	let a0 = Math.atan2(a[1] - c[1], a[0] - c[0]), a1 = Math.atan2(b[1] - c[1], b[0] - c[0]); const r0 = Math.max(12, Math.hypot(a[0] - c[0], a[1] - c[1])), r1 = Math.max(12, Math.hypot(b[0] - c[0], b[1] - c[1])); let d = a1 - a0; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
	if (!foot && Math.abs(d) > 2.2 && d > 0 && a[1] > c[1]) d -= Math.PI * 2; if (Math.abs(d) > 3.6) d = Math.sign(d) * 3.6; a0 = a1 - d;
	const w = foot ? 9 : s === 'w' ? 16 : 8, rm = Math.max(r0, r1) + 5, tail = k ? 0.45 : 0;
	const tone = look.smear || [0xfffbe8, 0xffe08a, 0xf0a050];
	if (straight) { // punches and pokes that go straight out leave a straight streak
		const y0 = b[1], x0 = Math.max(a[0], b[0] - 34) + (k ? 14 : 0), th = s === 'w' ? 5 : 6; for (let x = x0; x < b[0] + 3; x++) { const t = (x - x0) / (b[0] + 3 - x0), h = th * t * (k ? 0.6 : 1); for (let y = -h; y <= h; y++) { const X = x, Y = y0 + y; if (cv.get(X, Y) >= 0 && Math.abs(y) < h - 1.4) continue; if (t < 0.35 && ((Math.round(X) + Math.round(Y)) & 1)) continue; cv.set(X, Y, Math.abs(y) > h - 1.6 ? tone[1] : tone[0]); } } return;
	}
	for (let y = -rm; y <= rm; y++) for (let x = -rm; x <= rm; x++) {
		const R = Math.hypot(x, y); if (R < 8 || R > rm) continue; let q = Math.atan2(y, x) - a0; if (d > 0) { while (q < 0) q += Math.PI * 2; } else { while (q > 0) q -= Math.PI * 2; } const t = q / (d || 0.01); if (t < tail || t > 1) continue;
		const rr = r0 + (r1 - r0) * t + 2, th = w * Math.pow((t - tail) / (1 - tail), 0.8) * (k ? 0.6 : 1); if (R > rr || R < rr - th) continue; const px = c[0] + x, py = c[1] + y; if (py < -1) continue; const u = (rr - R) / th; if (cv.get(px, py) >= 0 && u > 0.4) continue; if (t < 0.3 && ((Math.round(px) + Math.round(py)) & 1)) continue; cv.set(px, py, u < 0.35 ? tone[0] : u < 0.7 ? tone[1] : tone[2]);
	}
}

function poseFor(look, key) {
	if (key.endsWith('^')) { const q = poseFor(look, key.slice(0, -1)), up = (p) => p && { ...p, f: [(p.f || BASE.f)[0] * 0.8, (p.f || BASE.f)[1] + 9], g: [(p.g || BASE.g)[0] * 0.8, (p.g || BASE.g)[1] + 5] }; return { ...q, p: up(q.p), from: up(q.from) }; } // a ground pose in the air: feet off the floor
	const [name, part, n] = key.split(':'), A = ANIMS[name], cycle = cycleOf(look), still = stillOf(look);
	if (!A) { if (cycle[name]) return { p: cycle[name](+part / +n) }; return { p: still[name] || still.guard }; }
	const w = { ...BASE, ...A.w }, L = A.loop, h = L ? L[(+n || 0) % L.length] : { ...BASE, ...A.h }, f = A.f ? { ...BASE, ...A.f } : L ? { ...BASE, ...A.w, e: 0 } : { ...BASE, ...lerp(h, BASE, 0.4) };
	switch (part) {
		case 'w0': return { p: lerp(BASE, w, 0.6) }; case 'w': return { p: w }; case 'w1': return { p: lerp(w, { ...w, h: [w.h[0] - 1.5, w.h[1] - 1], l: (w.l || 0) * 1.12 }, 1) };
		case 'p': return { p: lerp(w, h, 0.45) }; case 'h0': return { p: lerp(w, h, 1.07), from: w, s: A.s, k: 0 }; case 'h1': return { p: h, from: w, s: A.s, k: 1 }; case 'h': return { p: lerp(h, f, 0.12) };
		case 'l': return { p: { ...BASE, ...h }, from: L[(+n + L.length - 1) % L.length], s: A.s, k: 0 }; case 'f0': return { p: lerp(h, f, 0.7) }; case 'f': return { p: f }; case 'r': return { p: lerp(f, BASE, 0.6) };
	}
	return { p: BASE };
}
export function render(look, key) { // -> plain pixels, also usable without a browser
	const { p, from, s, k } = poseFor(look, key); cv.clear(); paint(look, p, cv); if (from && s && !(s === 'a' && !cv.hand)) smear(look, { ...BASE, ...from }, { ...BASE, ...p }, s, k, STRAIGHT.has(key.split(':')[0]));
	const b = cv.bake(!!p.flip); b.hand = [Math.round(cv.hand[0]) * (p.flip ? -1 : 1), Math.round(cv.hand[1])]; b.head = Math.round(cv.headAt[1]); return b;
}

const cache = new Map();
export function sprite(look, key) {
	const k = look.key + '|' + key; let s = cache.get(k); if (s) return s;
	const b = render(look, key); s = { w: b.w, h: b.h, ox: b.ox, oy: b.oy, hand: b.hand, head: b.head, c: toCanvas(b.data, b.w, b.h), f: toCanvas(b.white, b.w, b.h) }; cache.set(k, s); return s;
}

// Which frame to show for a move at tick f.
export function moveKey(mv, f) {
	const A = ANIMS[mv.an]; if (!A) return 'guard'; const { su, ac, rc } = mv;
	if (f <= su) return mv.an + (f <= Math.max(1, su * 0.25) ? ':w0' : f >= su && !A.loop && su > 3 ? ':p' : ':w');
	const t = f - su; if (t <= ac) { if (A.loop) { const n = A.once ? Math.min(A.loop.length - 1, Math.floor(((t - 1) * A.loop.length) / ac)) : Math.floor((t - 1) / (A.pace || 3)); return mv.an + ':l:' + (n % A.loop.length); } if (t <= 2) return mv.an + ':h0'; if (t <= 4) return mv.an + ':h1'; return mv.an + ':h'; }
	const q = (t - ac) / rc; return mv.an + (q < 0.18 ? ':f0' : q < 0.55 ? ':f' : ':r');
}
// Paint the common frames ahead of time, a few each animation frame, so nothing hitches in a fight.
const queue = [];
export function prebake(look, moves) {
	for (const [n, k] of [['idle', 8], ['walk', 8], ['back', 8], ['run', 8]]) for (let i = 0; i < k; i++) queue.push([look, n + ':' + i + ':' + k]);
	for (const k of Object.keys(S0)) queue.push([look, k]);
	for (const m of moves) { const A = ANIMS[m.an]; if (!A) continue; for (const p of A.loop ? ['w0', 'w', 'f0', 'f', 'r'] : ['w0', 'w', 'p', 'h0', 'h1', 'h', 'f0', 'f', 'r']) queue.push([look, m.an + ':' + p]); if (A.loop) A.loop.forEach((_, i) => queue.push([look, m.an + ':l:' + i])); }
}
export function bakeSome(ms = 3) { const t = performance.now(); while (queue.length && performance.now() - t < ms) { const [l, k] = queue.shift(); sprite(l, k); } return queue.length; }
