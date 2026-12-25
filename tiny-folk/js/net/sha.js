// SHA-256 on a short text. crypto.subtle is missing on plain http pages, so this is written out.
const K = [], H0 = [];
{ let c = 0; const frac = (x) => ((x - Math.floor(x)) * 0x100000000) | 0; for (let n = 2; c < 64; n++) { let p = true; for (let f = 2; f * f <= n; f++) if (n % f === 0) { p = false; break; } if (p) { if (c < 8) H0.push(frac(n ** (1 / 2))); K.push(frac(n ** (1 / 3))); c++; } } }
export function sha(text) {
	const b = [...new TextEncoder().encode(text)], bits = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0);
	b.push(0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255);
	const h = H0.slice(), w = new Int32Array(64), rr = (x, n) => (x >>> n) | (x << (32 - n));
	for (let o = 0; o < b.length; o += 64) {
		for (let i = 0; i < 16; i++) w[i] = (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3];
		for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = (w[i - 16] + (rr(x, 7) ^ rr(x, 18) ^ (x >>> 3)) + w[i - 7] + (rr(y, 17) ^ rr(y, 19) ^ (y >>> 10))) | 0; }
		let [a, c, d, e, f, g, i, j] = h;
		for (let k = 0; k < 64; k++) { const t1 = (j + (rr(f, 6) ^ rr(f, 11) ^ rr(f, 25)) + ((f & g) ^ (~f & i)) + K[k] + w[k]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0; j = i; i = g; g = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0; }
		[a, c, d, e, f, g, i, j].forEach((x, k) => { h[k] = (h[k] + x) | 0; });
	}
	return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
export function nonce() { return [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''); }
export const commit = (day, seat, split, non) => sha(`${day}|${seat}|${split.join(',')}|${non}`);
