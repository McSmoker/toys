// What a hit reaches with when it is longer than an arm: a tongue, a cable, water, fire, the point of an umbrella.
// Plain rectangles [x, y, w, h, colour], measured from the feet, x to the front and y up, so the page and the film strips
// draw the same. It always ends where the hit ends.
import { INK } from './stage.js';
const THRUST = { poke: 1, pokel: 1, lunge: 1, airpoke: 1, barrage: 1 };
export function reach(mv, f, t = f) {
	const b = mv.box, a = mv.su, z = a + mv.ac; if (!b || !b.length) return null;
	const kind = mv.beam ? (mv.beam === 'fire' ? 'fire' : mv.beam === 2 ? 'burst' : 'water') : mv.an === 'tongue' || mv.an === 'whip' ? mv.an : THRUST[mv.an] && b[1] > 60 ? 'thrust' : ''; if (!kind) return null;
	const back = kind === 'thrust' || kind === 'burst' ? 0 : 7; if (f < a - 2 || f > z + back) return null;
	const out = f <= a ? (f - a + 3) / 3 : f <= z ? 1 : 1 - (f - z) / (back + 1), mid = (b[2] + b[3]) / 2, l = [], R = (x, y, w, h, c) => l.push([Math.round(x), Math.round(y), w, h, c]);
	if (kind === 'tongue') {
		const y0 = 36, x0 = 9, x1 = x0 + (b[1] - 6 - x0) * out, y1 = mv.air ? (b[2] + mid) / 2 : mid + (mv.rh ? Math.sin(t * 0.7) * 16 : 0), at = (x) => y0 + ((y1 - y0) * (x - x0)) / Math.max(1, x1 - x0) + Math.sin(x / 13 + t * 0.6) * 1.5;
		for (let x = x0; x < x1; x += 2) R(x, at(x) - 2, 2, 5, INK); R(x1 - 4, at(x1) - 4, 9, 9, INK); for (let x = x0; x < x1; x += 2) R(x, at(x) - 1, 2, 3, '#e8506e'); R(x1 - 3, at(x1) - 3, 7, 7, '#e8506e'); R(x1 - 2, at(x1), 3, 2, '#ffa0b0');
	} else if (kind === 'whip') {
		const x0 = 22, x1 = x0 + (b[1] - 4 - x0) * out, at = (x) => mid + 4 + Math.sin(((x - x0) / Math.max(1, x1 - x0)) * Math.PI) * 9 * (1 - out * 0.6) + Math.sin(x / 9 + t) * 2;
		for (let x = x0; x < x1; x += 2) R(x, at(x) - 2, 2, 5, INK); for (let x = x0; x < x1; x += 2) R(x, at(x) - 1, 2, 3, ((x >> 1) + t) % 7 < 2 ? '#e8fcff' : '#38b8d8');
		if (f >= a && f <= z) for (let k = 0; k < 4; k++) R(x1 + Math.cos(k * 1.6 + t) * 7 - 1, at(x1) + Math.sin(k * 1.6 + t) * 7 - 1, 3, 3, '#e8fcff');
	} else if (kind === 'thrust') {
		if (f <= a) return null; const n = mv.rh ? (f - a - 1) % mv.rh : f - a - 1, y = mv.rh ? mid + [0, 12, -10, 5, -16][Math.floor((f - a - 1) / mv.rh) % 5] : mv.air ? (b[2] + mid) / 2 : mid + 2, x0 = 34, L = b[1] - x0, h = n < 2 ? 3 : 1;
		for (let k = 0; k < L; k += 3) { const w = Math.max(1, Math.round(h * 2 * (1 - k / L))); if (n > 2 && (k / 3 + n) % 3 < 1) continue; R(x0 + k, y - (w >> 1), 3, w, k < L * 0.7 ? '#ffe8a0' : '#ffffff'); } R(x0 + L - 4, y - 1, 6, 2, '#ffffff');
	} else if (kind === 'burst') {
		if (f <= a) return null; for (let k = 0; k < 9; k++) { const x = b[0] + 8 + ((b[1] - b[0] - 16) * k) / 8, h = (b[3] - 12) * (0.55 + 0.45 * Math.sin(k * 2.3 + t * 0.5)) * Math.min(1, (f - a) / 5); R(x - 4, h, 9, h, '#4aa8e0'); R(x - 2, h, 4, h, '#d8f4ff'); R(x - 6, h + 3, 13, 4, '#d8f4ff'); }
	} else {
		const wet = kind === 'water', x0 = wet ? 38 : 20, x1 = x0 + (b[1] - x0) * out, y0 = wet ? 30 : 38;
		for (let x = x0; x < x1; x += 3) { const q = (x - x0) / (b[1] - x0), w = wet ? 6 + q * 6 : 8 + q * 26, y = y0 - q * q * (wet ? 10 : 12) + Math.sin(x / 7 - t * 0.9) * (1 + q * 2); R(x, y + w / 2, 3, Math.round(w), wet ? '#4aa8e0' : '#f07028'); if ((x + t * 5) % 11 < 7) R(x, y + w / 4, 3, Math.max(1, Math.round(w / 2)), wet ? '#d8f4ff' : '#ffe070'); }
		for (let k = 0; k < 5; k++) R(x1 + ((k * 7 + t * 3) % 12) - 6, y0 - 10 + ((k * 11 + t * 5) % 22) - 8, 3, 3, wet ? '#d8f4ff' : '#ffb040');
	}
	return l;
}
