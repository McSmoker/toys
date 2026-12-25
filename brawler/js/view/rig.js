// A jointed coworker. Give it a look and a pose and it paints one sprite.
// Pose: h hip [forward, up], l lean, n head tilt, a / b near and far hand from the shoulder, f / g near and far foot from the
// ground point, r whole-body turn about the hip, e face, w weapon angle, flip facing. Angles in degrees, forward is positive.
import { Canvas, INK, ramp, mix, hex } from './raster.js';
import { HEADS, OVERS } from './heads.js';

const D = Math.PI / 180;
export const BASE = { h: [0, 21], l: 8, n: 0, a: [13, -5], b: [17, 0], f: [-10, 0], g: [9, 0], r: 0, e: 0, w: 60, flip: 0, sx: 100 };

const HAIR = 'bcdef', SKIN = 'ghiknoq';
const headCache = new Map();
// Build a head grid (numbers, -1 is empty) for a look and a face. 0 calm, 1 shout, 2 hurt, 3 out cold, 4 smug, 5 tongue out
function head(look, face) {
	const key = look.id + '/' + (look.skin2 || '') + (look.over || '') + '/' + face; let g = headCache.get(key); if (g) return g;
	const src = HEADS[look.head || 'anne'], pal = src.pal.split(' ').map(hex), W = 40, H = 44, PX = 6, PY = 9; g = Array.from({ length: H }, () => new Array(W).fill(-1));
	const own = look.head && !look.recolor, hr = ramp(look.hair || '491f22'), sk = ramp(look.skin || 'fbceaf'), S = { h: sk[1], k: mix(sk[1], sk[0], 0.35), n: mix(sk[1], sk[0], 0.15), i: mix(sk[1], sk[0], 0.7), o: mix(sk[1], 0xe05040, 0.4), q: mix(sk[1], sk[0], 0.6), g: mix(sk[0], 0x7a2418, 0.45) }, HC = { b: mix(hr[1], hr[2], 0.35), c: hr[1], d: mix(hr[1], hr[0], 0.55), e: hr[2], f: mix(hr[0], 0x1a1020, 0.5) };
	src.rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === '.') return; const i = c.charCodeAt(0) - 97; let v = pal[i]; if (!own) { if (HC[c]) v = HC[c]; else if (S[c]) v = S[c]; else if (c === 'j' && look.eye) v = hex(look.eye); } g[y + PY][x + PX] = v === 0 ? INK : v; }));
	const put = (x, y, c) => { if (y + PY >= 0 && y + PY < H && x + PX >= 0 && x + PX < W) g[y + PY][x + PX] = c; }, at = (x, y) => g[y + PY]?.[x + PX] ?? -1, box = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); };
	const cells = (f) => src.rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') f(x, y, c); }));
	const blob = (cx, cy, rx, ry, R) => { for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2, d2 = ((x - cx) / (rx + 1)) ** 2 + ((y - cy) / (ry + 1)) ** 2; if (d <= 1) { const l = -(y - cy) / ry * 0.8 - (x - cx) / rx * 0.6; put(x, y, l > 0.4 ? R[2] : l < -0.35 ? R[0] : R[1]); } else if (d2 <= 1) put(x, y, INK); } };
	for (const o of look.hat || []) {
		const [t, c1, c2] = o.split(':'), R = c1 ? ramp(c1) : hr;
		if (t === 'bald') cells((x, y, c) => { if ((HAIR.includes(c) || c === 'g') && y < 13 && (y < 9 || x > 6)) { const l = -(y - 9) / 9 - (x - 12) / 26; put(x, y, l > 0.55 ? sk[2] : x > 21 ? S.k : sk[1]); } });
		if (t === 'cap') { cells((x, y, c) => { if (c !== 'a' && y < 11) { const l = -(y - 6) / 9 - (x - 12) / 24; put(x, y, l > 0.45 ? R[2] : x > 20 || y > 9 ? R[0] : R[1]); } }); box(0, 11, 30, 1, INK); box(12, 9, 18, 2, R[0]); box(12, 8, 17, 1, R[1]); box(12, 7, 18, 1, INK); put(30, 9, INK); put(30, 10, INK); if (c2) { box(16, 3, 5, 3, hex(c2)); } }
		if (t === 'helmet') { cells((x, y, c) => { if (c !== 'a' && y < 12) { const l = -(y - 6) / 9 - (x - 12) / 24; put(x, y, l > 0.42 ? R[2] : x > 20 ? R[0] : R[1]); } }); for (const x of [8, 13, 18]) for (let y = 2; y < 8; y++) put(x, y, R[0]); for (let y = 11; y < 22; y++) put(6, y, INK); box(0, 11, 26, 1, INK); if (c2) box(1, 9, 23, 2, hex(c2)); }
		if (t === 'chef') { blob(6, -3, 6, 5, R); blob(18, -3, 6, 5, R); blob(12, -4, 7, 6, R); box(3, 0, 19, 5, R[1]); box(3, 4, 19, 1, R[0]); for (let y = -1; y < 5; y++) { put(2, y, INK); put(22, y, INK); } box(2, 5, 21, 1, INK); }
		if (t === 'bun') blob(5, -2, 6, 5, R);
		if (t === 'puff') { blob(4, 1, 8, 8, R); blob(12, -1, 8, 7, R); blob(1, 9, 5, 6, R); cells((x, y, c) => { if (HAIR.includes(c) && y < 9 && (x * 7 + y * 5) % 6 === 0) put(x, y, R[2]); }); }
		if (t === 'mohawk') for (let x = 3; x < 20; x++) { const h = 5 - Math.abs(x - 11) / 3; for (let y = -h; y < 3; y++) put(x, Math.round(y), y < -h + 1 ? INK : (x % 4 === 0 ? R[0] : R[1])); }
		if (t === 'pony') { for (const [a, b, r] of [[-1, 8, 4], [-3, 13, 4], [-2, 18, 3], [-1, 22, 2]]) blob(a, b, r, 4, R); }
		if (t === 'bob') { blob(2, 14, 4, 8, R); blob(3, 19, 4, 4, R); }
		if (t === 'fedora') { blob(12, 1, 9, 6, R); box(-3, 5, 32, 3, R[1]); box(-3, 4, 32, 1, INK); box(-3, 8, 32, 1, INK); box(4, 2, 17, 2, c2 ? hex(c2) : R[0]); }
		if (t === 'band') cells((x, y, c) => { if (c !== 'a' && (y === 7 || y === 8)) put(x, y, y === 7 ? R[2] : R[1]); });
		if (t === 'glasses') { const c = c1 ? hex(c1) : INK; for (const [x, w] of [[8, 7], [17, 6]]) { box(x, 13, w, 1, c); box(x, 18, w, 1, c); for (let y = 13; y < 19; y++) { put(x, y, c); put(x + w - 1, y, c); } put(x + 1, 14, 0xe8f4ff); put(x + 2, 14, 0xe8f4ff); } box(14, 14, 4, 1, c); box(3, 14, 5, 1, c); }
		if (t === 'shades') { const c = c1 ? hex(c1) : INK; box(8, 14, 7, 4, c); box(17, 14, 6, 4, c); box(3, 14, 20, 1, c); put(9, 15, 0x8090b0); put(10, 15, 0x8090b0); put(18, 15, 0x8090b0); }
		if (t === 'beard') { cells((x, y, c) => { if (y > 17 && (SKIN.includes(c)) && !(y === 20 && x > 13 && x < 20)) put(x, y, y > 19 ? R[1] : (x < 9 || x > 20 ? R[1] : at(x, y))); }); box(12, 19, 9, 1, R[0]); }
		if (t === 'tache') { box(12, 18, 10, 2, R[1]); box(12, 18, 10, 1, R[2]); put(11, 20, R[0]); put(22, 20, R[0]); }
		if (t === 'mask') { cells((x, y, c) => { if (y > 17 && c !== 'a') put(x, y, x > 18 ? R[0] : R[1]); }); }
		if (t === 'phones') { box(0, 0, 0, 0, 0); blob(5, 15, 4, 5, R); for (let x = 4; x < 20; x++) { const y = Math.round(-1 + ((x - 12) / 8) ** 2 * 3); put(x, y, R[1]); put(x, y - 1, INK); } put(9, 21, INK); for (let i = 0; i < 6; i++) put(8 + i, 21 + (i > 3 ? 0 : 0), INK); box(13, 20, 3, 2, R[0]); }
		if (t === 'crown') { box(4, -2, 17, 5, R[1]); for (const x of [4, 9, 14, 19]) { box(x, -5, 2, 3, R[2]); } box(4, 2, 17, 1, R[0]); box(3, 3, 19, 1, INK); }
		if (t === 'bang') { for (let y = 8; y < 14; y++) for (let x = 13; x < 24 - (y - 8); x++) if (at(x, y) >= 0 && at(x, y) !== INK) put(x, y, x % 3 ? R[1] : R[0]); }
		if (t === 'square') { cells((x, y, c) => { if (y > 17 && c === 'a' && (x < 11 || x > 19)) return; }); box(3, 21, 18, 3, sk[1]); box(3, 24, 18, 1, INK); for (let y = 18; y < 25; y++) { put(3, y, INK); put(21, y, INK); } box(4, 23, 17, 1, S.i); box(14, 20, 5, 1, S.g); }
		if (t === 'wrinkle') { put(7, 18, S.i); put(8, 19, S.i); put(23, 18, S.i); box(12, 12, 4, 1, S.i); }
	}
	const ov = OVERS[look.over]; if (ov) { for (let y = 0; y < ov.top + PY; y++) g[y].fill(-1); ov.rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') put(x + ov.x, y + ov.y, hex(ov.pal[c])); })); }
	// The face, over whatever was there
	const fx = look.head === 'anna' || look.head === 'ribbit' ? 1 : 0, fy = look.head === 'ribbit' ? 4 : 0, sk1 = own && !look.skin ? 0xfbceaf : sk[1], shade = look.hat?.some((h) => h.startsWith('shades'));
	if (face) {
		const eye = (x, y) => box(x + fx, y + fy, 5, 4, sk1);
		if (face === 2 || face === 3) { if (!shade) { eye(9, 14); eye(18, 14); const pts = face === 2 ? [[[9, 14], [10, 15], [11, 16], [10, 17], [9, 18]], [[21, 14], [20, 15], [19, 16], [20, 17], [21, 18]]] : [[[9, 14], [10, 15], [11, 16], [12, 17], [12, 14], [11, 15], [10, 16], [9, 17]], [[18, 14], [19, 15], [20, 16], [21, 17], [21, 14], [20, 15], [19, 16], [18, 17]]]; pts.flat().forEach(([x, y]) => put(x + fx, y + fy, INK)); } }
		if (face === 1 || face === 2 || face === 5) { box(13 + fx, 18 + fy, 6, 4, INK); box(14 + fx, 19 + fy, 4, 2, 0x8a2030); if (face === 1) box(14 + fx, 19 + fy, 4, 1, 0xfcf4e8); if (face === 5) box(15 + fx, 20 + fy, 5, 2, 0xf07088); }
		if (face === 1 && !shade) { put(9 + fx, 12 + fy, INK); put(10 + fx, 13 + fy, INK); put(11 + fx, 13 + fy, INK); put(12 + fx, 14 + fy, INK); put(21 + fx, 13 + fy, INK); put(20 + fx, 13 + fy, INK); put(18 + fx, 14 + fy, INK); }
		if (face === 4) { box(15 + fx, 20 + fy, 4, 1, INK); put(19 + fx, 19 + fy, INK); }
	}
	headCache.set(key, g); return g;
}
export const headGrid = head;
// Middle of the skull inside the padded grid: what the neck holds on to.
const PIV = { anne: [18, 24], anna: [19, 24], ribbit: [19, 28] };

const ik = (a, b, l1, l2, bend) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.01, L = l1 + l2; if (d >= L * 0.995) return [a[0] + dx * 0.5, a[1] + dy * 0.5]; const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c)) * bend, ux = dx / d, uy = dy / d; return [a[0] + l1 * (ux * c - uy * s), a[1] + l1 * (uy * c + ux * s)]; };
const lim = (a, b, max) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); return d <= max ? b : [a[0] + (dx / d) * max, a[1] + (dy / d) * max]; };

export const CW = 230, CH = 180;
export function paint(look, p0, cv = new Canvas(CW, CH, 115, 146)) {
	const p = { ...BASE, ...p0 }, b = { w: 8, t: 17, arm: 10, leg: 11, ar: 3.2, lr: 3.9, ...look.body }, big = b.leg / 11;
	const hip = [p.h[0], p.h[1] * big], r = p.r * D, rot = (v, c = hip, k = r) => { const x = v[0] - c[0], y = v[1] - c[1], cs = Math.cos(k), sn = Math.sin(k); return [c[0] + x * cs + y * sn, c[1] - x * sn + y * cs]; };
	const la = (p.l + p.r) * D, up = [Math.sin(la), Math.cos(la)], fw = [Math.cos(la), -Math.sin(la)], ch = [hip[0] + up[0] * b.t, hip[1] + up[1] * b.t], along = (o, u, f) => [o[0] + up[0] * u + fw[0] * f, o[1] + up[1] * u + fw[1] * f];
	const sn = along(ch, -3, -b.w * 0.42), sf = along(ch, -3, b.w * 0.5), rel = (s, v) => { const q = rot([s[0] + v[0] * b.arm / 10, s[1] + v[1] * b.arm / 10], s); return lim(s, q, b.arm * 2 * 1.45); };
	const ha = rel(sn, p.a), hb = rel(sf, p.b), foot = (v) => rot([v[0] * (big > 1.15 ? 1.25 : 1), v[1] * big + 3.4]), fn = foot(p.f), ff = foot(p.g), hn = along(hip, 0, -b.w * 0.28), hf = along(hip, 0, b.w * 0.32);
	const cloth = ramp(look.top || '3c3a4f'), dark = (R) => R.map((c) => mix(c, 0x20102a, 0.28)), sleeve = look.sleeve ? ramp(look.sleeve) : cloth, pants = ramp(look.pants || '3a5f8f'), shoe = ramp(look.shoe || 'd8dbe6'), skin = ramp(look.skin || 'fbceaf'), glove = look.glove ? ramp(look.glove) : skin;
	const leg = (h, f, far, a) => { f = lim(h, f, b.leg * 2 * 1.35); const k = ik(h, f, b.leg, b.leg, 1), P = far ? dark(pants) : pants, Z = far ? dark(shoe) : shoe, lo = look.skirt || look.shorts ? (far ? dark(skin) : skin) : P; cv.limb(h[0], h[1], k[0], k[1], b.lr + 0.7, b.lr - 0.2, look.skirt ? lo : P); cv.limb(k[0], k[1], f[0], f[1], b.lr - 0.2, b.lr - 1, lo); if (look.spats) cv.limb(f[0] + (k[0] - f[0]) * 0.36, f[1] + (k[1] - f[1]) * 0.36, f[0], f[1], b.lr - 0.7, b.lr - 0.4, far ? dark(ramp(look.spats)) : ramp(look.spats)); const air = a[1] > 5 && !p.flat, dx = f[0] - k[0], dy = f[1] - k[1], d = Math.hypot(dx, dy) || 1, t = air ? [-dy / d, dx / d] : [Math.cos(r), -Math.sin(r)]; if (air && t[0] < 0 && Math.abs(p.r) < 60) { t[0] *= -1; t[1] *= -1; } cv.limb(f[0] - t[0] * 1.5, f[1] - t[1] * 1.5 - (air ? 0 : 0.3), f[0] + t[0] * 5.4, f[1] + t[1] * 5.4 - (air ? 0 : 0.8), 3.4, 2.9, Z); if (look.skates) { cv.blob(f[0] - 1, f[1] - 4, 1.7, 1.7, 0, ramp('e8506a')); cv.blob(f[0] + 5, f[1] - 4, 1.7, 1.7, 0, ramp('e8506a')); } };
	const arm = (s, h, far) => { const e = ik(s, h, b.arm, b.arm, p.el || -1), A = far ? dark(sleeve) : sleeve, G = far ? dark(glove) : glove, bare = look.bare ? (far ? dark(skin) : skin) : A; cv.limb(s[0], s[1], e[0], e[1], b.ar + 0.5, b.ar, A); cv.limb(e[0], e[1], h[0], h[1], b.ar, b.ar - 0.5, bare); cv.blob(h[0], h[1], b.ar + 0.7, b.ar + 0.6, 0, G); };
	const weapon = (h) => { if (!look.prop || p.nw) return; const W = WEAPONS[look.prop]; if (W) { const a = (p.w - p.r) * D; W(cv, h, [Math.cos(a), Math.sin(a)], p); } };
	if (look.cape) cv.poly([along(ch, 0, -2), along(ch, -2, -b.w - 3), [hip[0] - b.w - 12 - p.l * 0.2, 3], [hip[0] - 4, 5]], ramp(look.cape));
	// A long coat over the shoulders, open, with a lining. It hangs with the body, trails when leaning and never goes under the floor.
	if (look.coat) { const k = (p.r + p.l * 0.35) * D, lo = (d, f) => { const q = [hip[0] - Math.sin(k) * d + Math.cos(k) * f - p.l * 0.12, hip[1] - Math.cos(k) * d - Math.sin(k) * f]; return [q[0], Math.max(2, q[1])]; }, w = b.w; cv.poly([along(ch, 1, w * 0.5), along(ch, 2, -w * 0.6), along(ch, -3, -w - 3), lo(4, -w - 5), lo(15, -w - 9), lo(17, -w - 2), lo(15, w * 0.2), lo(16, w + 4), lo(3, w + 2)], ramp(look.coat)); if (look.lining) cv.poly([lo(-3, -w * 0.5), lo(3, -w - 1), lo(13, -w - 4), lo(14, -w), lo(12, w * 0.2), lo(13, w + 1), lo(2, w)], ramp(look.lining), -1); }
	if (look.wheel) { cv.blob(hip[0] - 4, 9, 9, 9, 0, ramp('3a3640')); }
	arm(sf, hb, true);
	if (!look.nolegs) { leg(hf, ff, true, p.g); leg(hn, fn, false, p.f); }
	// Torso: a rounded wedge from the hip to the shoulders, belly if there is one
	const bw = b.w, tp = [along(hip, -3, -bw * 0.62), along(hip, -3, bw * 0.66), along(hip, b.t * 0.45, bw * (0.72 + (b.belly || 0))), along(ch, -2, bw * 0.95), along(ch, 2, bw * 0.4), along(ch, 2, -bw * 0.5), along(ch, -2, -bw * 0.98), along(hip, b.t * 0.45, -bw * 0.75)];
	cv.poly(tp, cloth);
	if (look.skirt) cv.poly([along(hip, 3, -bw * 0.8), along(hip, 3, bw * 0.85), [hip[0] + bw + 3, hip[1] - 11], [hip[0] - bw - 2, hip[1] - 11]], ramp(look.skirt));
	if (look.apron) cv.poly([along(ch, -5, -1), along(ch, -5, bw * 0.8), along(hip, -4, bw * 0.95), [hip[0] + bw * 0.8, hip[1] - 10], [hip[0] - 2, hip[1] - 10]], ramp(look.apron));
	if (look.vest) { cv.poly([along(ch, 1, -bw * 0.6), along(ch, 0, bw * 0.1), along(hip, -2, bw * 0.05), along(hip, -2, -bw * 0.6)], ramp(look.vest)); }
	if (look.shirt) cv.poly([along(ch, 2, bw * 0.05), along(ch, 1, bw * 0.75), along(hip, b.t * 0.3, bw * 0.55)], ramp(look.shirt), -1);
	if (look.tie) { const T = ramp(look.tie); cv.poly([along(ch, 1, bw * 0.28), along(ch, 1, bw * 0.6), along(hip, 4, bw * 0.75), along(hip, 1, bw * 0.55), along(hip, 4, bw * 0.3)], T, -1); }
	if (look.stripe) for (const o of [-0.62, -0.22]) { const s = along(ch, -3, bw * o), q = along(hip, 0, bw * o * 0.85); cv.line(s[0], s[1], q[0], q[1], hex(look.stripe)); }
	if (look.lapel) { const c = hex(look.lapel), m = along(hip, b.t * 0.42, bw * 0.42), s = along(ch, 1, -bw * 0.05), t = along(ch, 0, bw * 0.85); cv.line(s[0], s[1], m[0], m[1], c); cv.line(t[0], t[1], m[0], m[1], c); }
	if (look.chain) { const c = hex(look.chain), s = along(hip, 5, -bw * 0.1), m = along(hip, 2.5, bw * 0.2), q = along(hip, 5, bw * 0.55); cv.line(s[0], s[1], m[0], m[1], c); cv.line(m[0], m[1], q[0], q[1], c); }
	if (look.string) { for (const o of [0.15, 0.55]) { const s = along(ch, -1, bw * o), q = along(ch, -6, bw * (o + 0.05)); cv.line(s[0], s[1], q[0], q[1], 0xcccad5); } const pk = along(hip, 3, bw * 0.1); cv.line(pk[0] - 2, pk[1] + 3, pk[0] + 5, pk[1] + 3, cloth[0]); }
	if (look.badge) { const s = along(ch, -8, bw * 0.3); cv.rect(Math.round(s[0]), Math.round(s[1]) - 2, 3, 4, hex(look.badge), -1); }
	if (look.belt) { const s = along(hip, 0, -bw * 0.6), q = along(hip, 0, bw * 0.7); cv.line(s[0], s[1], q[0], q[1], hex(look.belt)); cv.line(s[0], s[1] + 1, q[0], q[1] + 1, hex(look.belt)); }
	if (look.bag) { cv.line(...along(ch, 0, bw * 0.6), ...along(hip, 2, -bw), 0x6b4a2a); const s = along(hip, 0, -bw - 2); cv.blob(s[0], s[1], 6, 7, 0, ramp(look.bag)); }
	// Head
	const hk = (p.l * 0.3 + p.n + p.r) * D, nk = along(ch, 1, 1.5), hc = [nk[0] + Math.sin(hk) * 10.5, nk[1] + Math.cos(hk) * 10.5], pv = PIV[look.head || 'anne'];
	if (look.tails) for (const [o, s] of [[-7, 1], [8, 0.85]]) { const t0 = [hc[0] + o * Math.cos(hk), hc[1] - 6 - o * Math.sin(hk)], sw = -p.l * 0.12 - (p.sway || 0); cv.limb(t0[0], t0[1], t0[0] + sw * 0.6 - 1, t0[1] - 11 * s, 3, 2.4, ramp('4680ab')); cv.limb(t0[0] + sw * 0.6 - 1, t0[1] - 11 * s, t0[0] + sw * 1.5 - 1, t0[1] - 19 * s, 2.4, 1, ramp('4680ab')); }
	cv.limb(ch[0], ch[1], nk[0] + Math.sin(hk) * 3, nk[1] + Math.cos(hk) * 3, 3, 3, dark(skin));
	cv.stamp(head(look, p.e), hc[0], hc[1], pv[0], pv[1], hk, look.hs || 1);
	if (look.collar) { const s = along(ch, 1, 0); cv.limb(s[0] - 4 * fw[0], s[1] - 4 * fw[1], s[0] + 5 * fw[0], s[1] + 5 * fw[1], 1.8, 1.8, ramp(look.collar)); }
	const two = look.prop && WEAPONS[look.prop]?.two; if (p.behind) arm(sn, ha, false); weapon(ha); if (!p.behind) arm(sn, ha, false);
	cv.hand = ha; cv.hand2 = hb; cv.foot = fn; cv.foot2 = ff; cv.headAt = hc; cv.two = two;
	return cv;
}

const rod = (cv, h, d, back, len, r, R) => cv.limb(h[0] - d[0] * back, h[1] - d[1] * back, h[0] + d[0] * len, h[1] + d[1] * len, r, r, R);
export const WEAPONS = {
	umbrella(cv, h, d, p) { const R = ramp('b03050'), t = [h[0] + d[0] * 30, h[1] + d[1] * 30], n = [-d[1], d[0]]; rod(cv, h, d, 10, 34, 1.1, ramp('6b4a3a')); if (p.open) { const c = [h[0] + d[0] * 20, h[1] + d[1] * 20]; cv.poly([[c[0] + n[0] * 26, c[1] + n[1] * 26], [t[0] + n[0] * 14, t[1] + n[1] * 14], [t[0] + d[0] * 4, t[1] + d[1] * 4], [t[0] - n[0] * 14, t[1] - n[1] * 14], [c[0] - n[0] * 26, c[1] - n[1] * 26], [c[0] + d[0] * 5, c[1] + d[1] * 5]], R); } else cv.poly([[h[0] + d[0] * 4 + n[0] * 3.5, h[1] + d[1] * 4 + n[1] * 3.5], [t[0], t[1]], [h[0] + d[0] * 4 - n[0] * 3.5, h[1] + d[1] * 4 - n[1] * 3.5]], R); cv.blob(h[0] - d[0] * 11, h[1] - d[1] * 11, 2.4, 2.4, 0, ramp('d8a040')); },
	mop(cv, h, d) { rod(cv, h, d, 22, 30, 1.3, ramp('c89058')); const t = [h[0] + d[0] * 33, h[1] + d[1] * 33], n = [-d[1], d[0]]; for (const o of [-6, -3, 0, 3, 6]) cv.limb(t[0] + n[0] * o * 0.6, t[1] + n[1] * o * 0.6, t[0] + n[0] * o + d[0] * 9, t[1] + n[1] * o + d[1] * 9 - 2, 2.2, 1.6, ramp(o % 2 ? 'c8d4dc' : 'e6ecef')); cv.limb(t[0] - n[0] * 5, t[1] - n[1] * 5, t[0] + n[0] * 5, t[1] + n[1] * 5, 1.8, 1.8, ramp('3f7fae')); },
	club(cv, h, d) { rod(cv, h, d, 5, 30, 0.9, ramp('b8c0cc')); const t = [h[0] + d[0] * 31, h[1] + d[1] * 31]; cv.limb(t[0], t[1], t[0] - d[1] * 6, t[1] + d[0] * 6, 2.4, 2.8, ramp('707888')); },
	pan(cv, h, d) { rod(cv, h, d, 2, 10, 1.3, ramp('3a3440')); cv.blob(h[0] + d[0] * 17, h[1] + d[1] * 17, 8, 5, Math.atan2(d[1], d[0]), ramp('565064')); },
	cane(cv, h, d) { rod(cv, h, d, 8, 32, 1.2, ramp('2a2030')); cv.blob(h[0] - d[0] * 9, h[1] - d[1] * 9, 3.2, 3.2, 0, ramp('f0c040')); },
	gavel(cv, h, d) { rod(cv, h, d, 4, 22, 1.3, ramp('8a5a34')); const t = [h[0] + d[0] * 24, h[1] + d[1] * 24]; cv.limb(t[0] + d[1] * 7, t[1] - d[0] * 7, t[0] - d[1] * 7, t[1] + d[0] * 7, 5, 5, ramp('a86c3c')); },
	horn(cv, h, d) { const n = [-d[1], d[0]]; cv.poly([[h[0] + n[0] * 2, h[1] + n[1] * 2], [h[0] + d[0] * 16 + n[0] * 8, h[1] + d[1] * 16 + n[1] * 8], [h[0] + d[0] * 16 - n[0] * 8, h[1] + d[1] * 16 - n[1] * 8], [h[0] - n[0] * 2, h[1] - n[1] * 2]], ramp('e85048')); },
	shield(cv, h, d) { cv.poly([[h[0] + 2, h[1] + 20], [h[0] + 8, h[1] + 17], [h[0] + 9, h[1] - 14], [h[0] + 3, h[1] - 19], [h[0] - 1, h[1] - 14], [h[0] - 1, h[1] + 16]], ramp('5a7fa8')); cv.line(h[0] + 3, h[1] + 14, h[0] + 3, h[1] - 12, 0xbfe0f4); },
	folder(cv, h) { cv.rect(Math.round(h[0]) - 1, Math.round(h[1]) - 5, 9, 11, ramp('e8c878')); cv.line(h[0] + 1, h[1] + 2, h[0] + 5, h[1] + 2, 0x8a6a34); },
	cable(cv, h, d) { for (let i = 0; i < 3; i++) cv.blob(h[0] + 2, h[1] - 3 - i, 5 - i, 4, 0, ramp(i === 1 ? '3088d0' : '2068a8')); },
	cup(cv, h) { cv.poly([[h[0] - 2, h[1] + 8], [h[0] + 6, h[1] + 8], [h[0] + 5, h[1] - 1], [h[0] - 1, h[1] - 1]], ramp('f4ece0')); cv.line(h[0] - 1, h[1] + 4, h[0] + 5, h[1] + 4, 0x3f8f5f); },
	stapler(cv, h, d) { cv.limb(h[0], h[1] + 1, h[0] + d[0] * 10, h[1] + d[1] * 10 + 1, 2.4, 1.8, ramp('d04848')); },
	dumbbell(cv, h, d) { cv.limb(h[0] - d[1] * 8, h[1] + d[0] * 8, h[0] + d[1] * 8, h[1] - d[0] * 8, 1.4, 1.4, ramp('b0b4c0')); for (const k of [-9, 9]) cv.blob(h[0] + d[1] * k, h[1] - d[0] * k, 4.4, 4.4, 0, ramp('4a4654')); },
	exting(cv, h, d) { cv.limb(h[0] + d[0] * 2, h[1] + d[1] * 2, h[0] + d[0] * 20, h[1] + d[1] * 20, 4.6, 4.6, ramp('d83c3c')); cv.limb(h[0], h[1], h[0] + d[0] * 3, h[1] + d[1] * 3, 2, 2, ramp('26222e')); },
	phone(cv, h) { cv.rect(Math.round(h[0]), Math.round(h[1]) - 1, 4, 8, ramp('30304a')); cv.line(h[0] + 1, h[1] + 4, h[0] + 2, h[1] + 4, 0x80d0f0); },
	mug(cv, h) { cv.rect(Math.round(h[0]) + 1, Math.round(h[1]) - 1, 6, 7, ramp('f0f0f4')); },
};
