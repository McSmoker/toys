// Integer maths for the simulation. One cell is 1024 units; angles are 0..255, 0 = +x, 64 = +y (down the map).
export const C = 1024, HALF = 512;

export function isqrt(n) {
	if (n <= 0) return 0;
	let r = Math.floor(Math.sqrt(n));
	while (r * r > n) r--;
	while ((r + 1) * (r + 1) <= n) r++;
	return r;
}
export const hyp = (dx, dy) => isqrt(dx * dx + dy * dy);
export const div = (a, b) => Math.trunc(a / b);

const SIN = new Int32Array(256);
for (let i = 0; i < 128; i++) {
	const p = i * (128 - i);
	SIN[i] = Math.floor((16 * p * 1024) / (81920 - 4 * p)); // Bhaskara's approximation, integers only
	SIN[i + 128] = -SIN[i];
}
export const sin = (a) => SIN[a & 255];
export const cos = (a) => SIN[(a + 64) & 255];

export function atan2(dy, dx) {
	const ax = Math.abs(dx), ay = Math.abs(dy);
	if (!ax && !ay) return 0;
	const mx = Math.max(ax, ay), mn = Math.min(ax, ay);
	const z = Math.floor((mn * 1024) / mx);
	let a = Math.floor((32 * z + Math.floor((11 * z * (1024 - z)) / 1024) + 512) / 1024);
	if (ay > ax) a = 64 - a;
	if (dx < 0) a = 128 - a;
	if (dy < 0) a = -a;
	return a & 255;
}
// Shortest signed turn from a to b, -128..127.
export const turn = (a, b) => ((b - a + 384) & 255) - 128;
export function rotate(a, b, step) {
	const d = turn(a, b);
	if (Math.abs(d) <= step) return b;
	return (a + (d > 0 ? step : -step)) & 255;
}

// Seeded random: state is one uint32 kept in the holder's .rng
export function rnd(s, n) {
	s.rng = (s.rng + 0x6d2b79f5) >>> 0;
	let t = s.rng;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) % n;
}
