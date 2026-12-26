// Seeded random and hashing on whole numbers. State is one uint32 kept in the holder's .rng.
export function rnd(s, n) {
	s.rng = (s.rng + 0x6d2b79f5) >>> 0;
	let t = s.rng;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) % n;
}
export const pick = (s, list) => list[rnd(s, list.length)];
export const seeded = (...parts) => ({ rng: hash(parts) });
// FNV-1a over nested arrays of whole numbers
export function hash(x, h = 0x811c9dc5) {
	if (Array.isArray(x)) { h = mix(h, x.length); for (const y of x) h = hash(y, h); return h; }
	return mix(h, x | 0);
}
function mix(h, v) { for (let i = 0; i < 4; i++) { h = Math.imul(h ^ (v & 255), 0x01000193) >>> 0; v >>= 8; } return h; }
// The whole part of a square root. The guess is corrected in whole numbers, so every browser agrees.
export function root(n) { let r = Math.floor(Math.sqrt(n)); while (r * r > n) r--; while ((r + 1) * (r + 1) <= n) r++; return r; }
