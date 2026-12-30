// Where everything is, as shorts: one packet, 20 times a second. A complete picture each time, so a lost one is no problem.
import { LOOSE, HELD } from '../sim/zombies.js';
import { HELP } from '../data/numbers.js';
const P = 1000, lim = (x) => Math.max(-32767, Math.min(32767, Math.round(x))), ang = (a) => lim((Math.atan2(Math.sin(a), Math.cos(a)) / Math.PI) * 32767);
export const MODES = ['walk', 'fly', 'held', 'swim'];
export function packSnap(g) {
	const ps = g.players.filter(Boolean), zs = [...g.zombies.values()], n = zs.reduce((k, z) => k + (z.st === LOOSE ? 9 : 5), 0), a = new Int16Array(5 + ps.length * 17 + n + g.props.length * 8); let k = 0;
	a[k++] = g.tick & 0x7fff; a[k++] = (g.tick >> 15) & 0x7fff; a[k++] = ps.length; a[k++] = zs.length; a[k++] = g.props.length; const q4 = (q) => { a[k++] = lim(q.x * 32767); a[k++] = lim(q.y * 32767); a[k++] = lim(q.z * 32767); a[k++] = lim(q.w * 32767); };
	for (const p of ps) {
		a[k++] = p.i | (MODES.indexOf(p.mode) << 2) | (p.ep << 4); a[k++] = lim(p.x * P); a[k++] = lim(p.y * P); a[k++] = lim(p.z * P); a[k++] = lim(p.vx * P); a[k++] = lim(p.vy * P); a[k++] = lim(p.vz * P); a[k++] = ang(p.in.yaw); a[k++] = lim(p.in.pitch * 10000);
		a[k++] = lim(Math.ceil(p.hp)); a[k++] = p.ammo | (p.reload ? 256 : 0); a[k++] = (p.down ? 1 : 0) | (p.on ? 2 : 0) | (p.wet ? 4 : 0) | (p.fish ? 8 : 0) | (p.hosing ? 16 : 0) | (p.slick ? 32 : 0) | (g.tick < p.immune ? 64 : 0) | (p.helping ? 128 : 0); a[k++] = p.hold ? p.hold.id : 0; a[k++] = p.held ? p.held.id : 0; a[k++] = lim((p.help / HELP.need) * 1000); a[k++] = Math.min(p.age, 32000); a[k++] = lim(p.tank);
	}
	for (const z of zs) { const b = z.st === LOOSE ? z.body.translation() : z; a[k++] = z.id; a[k++] = lim(b.x * P); a[k++] = lim(b.y * P); a[k++] = lim(b.z * P); a[k++] = ((ang(z.yaw) >> 8) << 8) | z.st | (z.hat ? 8 : 0) | (z.wet ? 16 : 0) | (z.hp > 0 ? 32 : 0); if (z.st === LOOSE) q4(z.body.rotation()); }
	for (const t of g.props) { a[k++] = t.id; a[k++] = lim(t.x * P); a[k++] = lim(t.y * P); a[k++] = lim(t.z * P); q4(t.body.rotation()); } return a.buffer;
}
export function openSnap(buf) {
	const a = new Int16Array(buf); let k = 0; const s = { tick: a[k++] | (a[k++] << 15), players: [], zombies: [], props: [] }, n = a[k++], m = a[k++], o = a[k++], q4 = () => ({ x: a[k++] / 32767, y: a[k++] / 32767, z: a[k++] / 32767, w: a[k++] / 32767 });
	for (let j = 0; j < n; j++) { const h = a[k++], p = { i: h & 3, mode: MODES[(h >> 2) & 3], ep: (h >> 4) & 255, x: a[k++] / P, y: a[k++] / P, z: a[k++] / P, vx: a[k++] / P, vy: a[k++] / P, vz: a[k++] / P, yaw: (a[k++] / 32767) * Math.PI, pitch: a[k++] / 10000, hp: a[k++] }, r = a[k++], f = a[k++]; Object.assign(p, { ammo: r & 255, reload: !!(r & 256), down: !!(f & 1), on: !!(f & 2), wet: !!(f & 4), fish: !!(f & 8), hosing: !!(f & 16), slick: !!(f & 32), immune: !!(f & 64), helping: !!(f & 128), hold: a[k++], held: a[k++], help: a[k++] / 1000, age: a[k++], tank: a[k++] }); s.players.push(p); }
	for (let j = 0; j < m; j++) { const z = { id: a[k++], x: a[k++] / P, y: a[k++] / P, z: a[k++] / P }, f = a[k++]; z.yaw = ((f >> 8) / 128) * Math.PI; z.st = f & 7; z.hat = !!(f & 8); z.wet = !!(f & 16); z.alive = !!(f & 32); if (z.st === LOOSE) z.q = q4(); s.zombies.push(z); }
	for (let j = 0; j < o; j++) s.props.push({ id: a[k++], x: a[k++] / P, y: a[k++] / P, z: a[k++] / P, q: q4() }); return s;
}
const N = 14;
export function packIn(m) { const a = new Int16Array(N), own = m.x !== undefined; a[0] = m.seq & 0x7fff; a[1] = lim(m.mx * 1000); a[2] = lim(m.mz * 1000); a[3] = ang(m.yaw); a[4] = lim(m.pitch * 10000); a[5] = (m.hose ? 1 : 0) | (m.help ? 2 : 0) | (own ? 4 : 0) | (m.on ? 8 : 0); a[6] = m.jn & 255; if (own) { a[7] = m.ep; a[8] = lim(m.x * P); a[9] = lim(m.y * P); a[10] = lim(m.z * P); a[11] = lim(m.vx * P); a[12] = lim(m.vy * P); a[13] = lim(m.vz * P); } return a.buffer; }
export function openIn(buf) {
	if (ArrayBuffer.isView(buf)) buf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); if (!(buf instanceof ArrayBuffer) || buf.byteLength !== N * 2) return null; const a = new Int16Array(buf), f = a[5], m = { seq: a[0], mx: a[1] / 1000, mz: a[2] / 1000, yaw: (a[3] / 32767) * Math.PI, pitch: a[4] / 10000, hose: !!(f & 1), help: !!(f & 2), jn: a[6] };
	if (f & 4) Object.assign(m, { on: !!(f & 8), ep: a[7], x: a[8] / P, y: a[9] / P, z: a[10] / P, vx: a[11] / P, vy: a[12] / P, vz: a[13] / P }); return m;
}
