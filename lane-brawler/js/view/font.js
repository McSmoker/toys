// The one typeface: 5x7 pixels, drawn for this game. Used on the canvas as pixels, and turned into a real font for the menus.
// Each letter is its rows, top to bottom.
const RAW = {
	"A": "01110 10001 10001 11111 10001 10001 10001",
	"B": "11110 10001 10001 11110 10001 10001 11110",
	"C": "01110 10001 10000 10000 10000 10001 01110",
	"D": "11110 10001 10001 10001 10001 10001 11110",
	"E": "11111 10000 10000 11110 10000 10000 11111",
	"F": "11111 10000 10000 11110 10000 10000 10000",
	"G": "01110 10001 10000 10111 10001 10001 01110",
	"H": "10001 10001 10001 11111 10001 10001 10001",
	"I": "111 010 010 010 010 010 111",
	"J": "00111 00010 00010 00010 00010 10010 01100",
	"K": "10001 10010 10100 11000 10100 10010 10001",
	"L": "10000 10000 10000 10000 10000 10000 11111",
	"M": "10001 11011 10101 10101 10001 10001 10001",
	"N": "10001 11001 10101 10011 10001 10001 10001",
	"O": "01110 10001 10001 10001 10001 10001 01110",
	"P": "11110 10001 10001 11110 10000 10000 10000",
	"Q": "01110 10001 10001 10001 10101 10010 01101",
	"R": "11110 10001 10001 11110 10100 10010 10001",
	"S": "01111 10000 10000 01110 00001 00001 11110",
	"T": "11111 00100 00100 00100 00100 00100 00100",
	"U": "10001 10001 10001 10001 10001 10001 01110",
	"V": "10001 10001 10001 10001 10001 01010 00100",
	"W": "10001 10001 10001 10101 10101 11011 10001",
	"X": "10001 10001 01010 00100 01010 10001 10001",
	"Y": "10001 10001 01010 00100 00100 00100 00100",
	"Z": "11111 00001 00010 00100 01000 10000 11111",
	"a": "0000 0000 0110 0001 0111 1001 0111",
	"b": "1000 1000 1110 1001 1001 1001 1110",
	"c": "0000 0000 0111 1000 1000 1000 0111",
	"d": "0001 0001 0111 1001 1001 1001 0111",
	"e": "0000 0000 0110 1001 1111 1000 0111",
	"f": "011 100 110 100 100 100 100",
	"g": "0000 0000 0111 1001 1001 0111 0001 0110",
	"h": "1000 1000 1110 1001 1001 1001 1001",
	"i": "1 0 1 1 1 1 1",
	"j": "01 00 01 01 01 01 01 10",
	"k": "1000 1000 1001 1010 1100 1010 1001",
	"l": "10 10 10 10 10 10 01",
	"m": "00000 00000 11010 10101 10101 10101 10101",
	"n": "0000 0000 1110 1001 1001 1001 1001",
	"o": "0000 0000 0110 1001 1001 1001 0110",
	"p": "0000 0000 1110 1001 1001 1110 1000 1000",
	"q": "0000 0000 0111 1001 1001 0111 0001 0001",
	"r": "000 000 101 110 100 100 100",
	"s": "0000 0000 0111 1000 0110 0001 1110",
	"t": "010 010 111 010 010 010 001",
	"u": "0000 0000 1001 1001 1001 1001 0111",
	"v": "00000 00000 10001 10001 10001 01010 00100",
	"w": "00000 00000 10001 10101 10101 10101 01010",
	"x": "00000 00000 10001 01010 00100 01010 10001",
	"y": "0000 0000 1001 1001 1001 0111 0001 0110",
	"z": "0000 0000 1111 0001 0110 1000 1111",
	"0": "01110 10001 10011 10101 11001 10001 01110",
	"1": "010 110 010 010 010 010 111",
	"2": "01110 10001 00001 00110 01000 10000 11111",
	"3": "11110 00001 00001 01110 00001 00001 11110",
	"4": "00010 00110 01010 10010 11111 00010 00010",
	"5": "11111 10000 11110 00001 00001 10001 01110",
	"6": "01110 10000 10000 11110 10001 10001 01110",
	"7": "11111 00001 00010 00100 01000 01000 01000",
	"8": "01110 10001 10001 01110 10001 10001 01110",
	"9": "01110 10001 10001 01111 00001 00001 01110",
	".": "0 0 0 0 0 0 1",
	",": "00 00 00 00 00 01 01 10",
	"!": "1 1 1 1 1 0 1",
	"?": "01110 10001 00001 00110 00100 00000 00100",
	":": "0 0 1 0 0 0 1",
	";": "00 00 01 00 00 01 01 10",
	"'": "1 1 0 0 0 0 0",
	"\"": "101 101 000 000 000 000 000",
	"-": "000 000 000 111 000 000 000",
	"+": "000 000 010 111 010 000 000",
	"/": "001 001 010 010 010 100 100",
	"(": "01 10 10 10 10 10 01",
	")": "10 01 01 01 01 01 10",
	"%": "11001 11010 00010 00100 01000 01011 10011",
	"$": "00100 01111 10100 01110 00101 11110 00100",
	"&": "01100 10010 10100 01000 10101 10010 01101",
	"*": "000 101 010 101 000 000 000",
	"=": "000 000 111 000 111 000 000",
	"<": "0001 0010 0100 1000 0100 0010 0001",
	">": "1000 0100 0010 0001 0010 0100 1000",
	"#": "01010 01010 11111 01010 11111 01010 01010",
	"_": "0000 0000 0000 0000 0000 0000 1111",
	"[": "11 10 10 10 10 10 11",
	"]": "11 01 01 01 01 01 11",
	"@": "01110 10001 10111 10101 10111 10000 01110",
	"é": "0010 0100 0110 1001 1111 1000 0111",
	"←": "00000 00100 01000 11111 01000 00100 00000",
	"→": "00000 00100 00010 11111 00010 00100 00000",
	"↑": "00100 01110 10101 00100 00100 00100 00000",
	"↓": "00100 00100 00100 10101 01110 00100 00000",
	"…": "00000 00000 00000 00000 00000 00000 10101",
	"▼": "00000 00000 1111111 0111110 0011100 0001000 00000",
	"■": "00000 11111 11111 11111 11111 11111 00000",
	"◆": "00000 00100 01110 11111 01110 00100 00000",
	"●": "00000 01110 11111 11111 11111 01110 00000",
	"×": "00000 10001 01010 00100 01010 10001 00000",
	"•": "00 00 11 11 00 00 00",
	"|": "1 1 1 1 1 1 1",
	"~": "00000 00000 01000 10101 00010 00000 00000"
};
export const GLYPHS = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, v.split(' ')]));
const cache = new Map();
// One little canvas per letter, colour and size.
function glyph(ch, col, sc) { const k = ch + col + sc; let c = cache.get(k); if (c !== undefined) return c; const r = GLYPHS[ch]; if (!r) { cache.set(k, null); return null; } if (cache.size > 6000) cache.clear(); c = document.createElement('canvas'); c.width = r[0].length * sc; c.height = r.length * sc; const g = c.getContext('2d'); g.fillStyle = col; r.forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') g.fillRect(x * sc, y * sc, sc, sc); })); cache.set(k, c); return c; }
export const charW = (ch) => (ch === ' ' ? 4 : (GLYPHS[ch]?.[0].length ?? 4) + 1);
export const textW = (s, sc = 1) => { let n = 0; for (const c of String(s)) n += charW(c); return (n - 1) * sc; };
export function drawText(g, s, x, y, col = '#fff', sc = 1, shadow) { x = Math.round(x); y = Math.round(y); if (shadow) { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]]) drawText(g, s, x + a * (sc > 2 ? 2 : 1), y + b * (sc > 2 ? 2 : 1), shadow, sc); } for (const c of String(s)) { const k = glyph(c, col, sc); if (k) g.drawImage(k, x, y); x += charW(c) * sc; } return x; }
export const center = (g, s, x, y, col, sc = 1, shadow) => drawText(g, s, x - textW(s, sc) / 2, y, col, sc, shadow);
export function wrap(s, w) { const out = []; let line = ''; for (const word of String(s).split(' ')) { const t = line ? line + ' ' + word : word; if (textW(t) > w && line) { out.push(line); line = word; } else line = t; } if (line) out.push(line); return out; }

// Build a TrueType font out of the same pixels, so menus match the game.
export async function installFont(name = 'Overtime') {
	const chars = Object.keys(GLYPHS).filter((c) => c.codePointAt(0) < 65536).sort((a, b) => a.codePointAt(0) - b.codePointAt(0)), U = 128; let b = [];
	const w8 = (v) => b.push(v & 255), w16 = (v) => { w8(v >> 8); w8(v); }, w32 = (v) => { w16(v >>> 16); w16(v & 65535); }, take = () => { const r = b; b = []; return r; }, tables = {};
	const glyf = [], loca = [0], adv = []; const add = (rows) => {
		let len = 0; if (rows) { const rects = []; rows.forEach((row, y) => { for (let x = 0; x < row.length;) { if (row[x] !== '1') { x++; continue; } let e = x; while (row[e] === '1') e++; rects.push([x * U, (6 - y) * U, e * U, (7 - y) * U]); x = e; } });
			if (rects.length) { const xs = rects.flatMap((r) => [r[0], r[2]]), ys = rects.flatMap((r) => [r[1], r[3]]); w16(rects.length); w16(Math.min(...xs)); w16(Math.min(...ys)); w16(Math.max(...xs)); w16(Math.max(...ys)); rects.forEach((_, i) => w16(i * 4 + 3)); w16(0); rects.forEach(() => { for (let i = 0; i < 4; i++) w8(1); }); const pts = rects.flatMap(([a, c, d, e]) => [[a, c], [a, e], [d, e], [d, c]]); let p = 0; for (const q of pts) { w16(q[0] - p); p = q[0]; } p = 0; for (const q of pts) { w16(q[1] - p); p = q[1]; } while (b.length % 4) w8(0); const d = take(); glyf.push(...d); len = d.length; } } loca.push(loca.at(-1) + len);
	};
	add(null); adv.push(5 * U); add(null); adv.push(4 * U); for (const c of chars) { add(GLYPHS[c]); adv.push(charW(c) * U); } const n = chars.length + 2, cps = [32, ...chars.map((c) => c.codePointAt(0))];
	tables.glyf = glyf.length ? glyf : [0]; loca.forEach(w32); tables.loca = take(); adv.forEach((a) => { w16(a); w16(0); }); tables.hmtx = take();
	w16(0); w16(1); w16(3); w16(1); w32(12); const segs = cps.length + 1, sr = 2 ** Math.floor(Math.log2(segs)) * 2; w16(4); w16(16 + segs * 8); w16(0); w16(segs * 2); w16(sr); w16(Math.log2(sr / 2)); w16(segs * 2 - sr); cps.forEach(w16); w16(65535); w16(0); cps.forEach(w16); w16(65535); cps.forEach((c, i) => w16(i + 1 - c)); w16(1); for (let i = 0; i < segs; i++) w16(0); tables.cmap = take();
	w32(0x10000); w32(0x10000); w32(0); w32(0x5f0f3cf5); w16(11); w16(1024); w32(0); w32(0); w32(0); w32(0); w16(0); w16(-256); w16(768); w16(896); w16(0); w16(8); w16(2); w16(1); w16(0); tables.head = take();
	w32(0x10000); w16(1024); w16(-256); w16(0); w16(768); for (let i = 0; i < 3; i++) w16(0); w16(1); for (let i = 0; i < 6; i++) w16(0); w16(0); w16(n); tables.hhea = take();
	w32(0x10000); w16(n); w16(200); w16(50); w16(0); w16(0); w16(1); for (let i = 0; i < 8; i++) w16(0); tables.maxp = take();
	const nm = [[1, name], [2, 'Regular'], [3, name], [4, name], [5, 'Version 1.0'], [6, name]]; w16(0); w16(nm.length); w16(6 + nm.length * 12); let off = 0; for (const [id, s] of nm) { w16(3); w16(1); w16(0x409); w16(id); w16(s.length * 2); w16(off); off += s.length * 2; } for (const [, s] of nm) for (const c of s) w16(c.charCodeAt(0)); tables.name = take();
	w32(0x30000); w32(0); w32(0); w32(0); w32(0); w32(0); w32(0); w32(0); tables.post = take();
	w16(4); w16(500); w16(400); w16(5); w16(0); for (let i = 0; i < 10; i++) w16(100); w16(0); for (let i = 0; i < 10; i++) w8(0); for (let i = 0; i < 4; i++) w32(0); w32(0x20202020); w16(64); w16(32); w16(0x2192); w16(1024); w16(-256); w16(0); w16(1024); w16(256); w32(1); w32(0); w16(640); w16(896); w16(0); w16(32); w16(1); tables['OS/2'] = take();
	const tags = Object.keys(tables).sort(), sum = (d) => { let s = 0; for (let i = 0; i < d.length; i += 4) s = (s + (((d[i] << 24) | ((d[i + 1] || 0) << 16) | ((d[i + 2] || 0) << 8) | (d[i + 3] || 0)) >>> 0)) >>> 0; return s; }; w32(0x10000); w16(tags.length); w16(128); w16(3); w16(tags.length * 16 - 128); let at = 12 + tags.length * 16; for (const t of tags) { for (const c of t) w8(c.charCodeAt(0)); w32(sum(tables[t])); w32(at); w32(tables[t].length); at += (tables[t].length + 3) & ~3; } for (const t of tags) { b = b.concat(tables[t]); while (b.length % 4) w8(0); }
	const face = new FontFace(name, new Uint8Array(b).buffer); await face.load(); document.fonts.add(face);
}
