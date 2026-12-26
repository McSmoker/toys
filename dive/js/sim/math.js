// Small helpers for the rules. The random generator is the one from one-shot-rts: state is one uint32 in the holder's .rng
export function rnd(s) { // 0..1
	s.rng = (s.rng + 0x6d2b79f5) >>> 0;
	let t = s.rng;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (s, a, b) => a + (b - a) * rnd(s);
export const below = (s, n) => Math.floor(rnd(s) * n);
export const chance = (s, p) => rnd(s) < p;
export const pick = (s, list) => list[below(s, list.length)];
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const PI = Math.PI;
export const turn = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; }; // shortest signed turn from a to b
// Looking: yaw 0 is towards -z (the deep), + is to the left; pitch + is up. The same as a Three.js camera.
export const dirOf = (yaw, pitch) => { const c = Math.cos(pitch); return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c }; };
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
export const pitchTo = (dx, dy, dz) => Math.atan2(dy, Math.hypot(dx, dz));
export const dist = (a, b) => { const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return Math.sqrt(x * x + y * y + z * z); };
export const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const xyz = (p) => ({ x: p.x, y: p.y, z: p.z });
// shortest distance from p to the piece a-b
export function toSegment(p, a, b) {
	const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz, k = l ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l, 0, 1) : 0;
	return len(p.x - a.x - dx * k, p.y - a.y - dy * k, p.z - a.z - dz * k);
}
