// What one seat may know. This is the ONLY thing that leaves the host's rules: joiners, computer players and the host's own
// screen are drawn from it. A living seat is not told who drowned, which light or call was fake, or where a fish on its belt
// came from. Lights have a number of their own and no owner; a friend you cannot see is simply not there.
import { can, late, aboard, pullWho } from './night.js';
import { hidden } from './beast.js';

const r2 = (x) => Math.round(x * 100) / 100, FAR = 34, i16 = (x) => Math.max(-32767, Math.min(32767, Math.round(x)));
export const HOOKED = 32, SCARED = 64; // flags on top of a fish's kind
export function viewFor(s, me) {
	const m = s.divers[me], b = s.boat, B = s.beast, ghost = m.mode === 'drowned', dry = m.mode === 'sit' || m.mode === 'deck', near = (o, r) => { const x = o.x - m.x, y = o.y - m.y, z = o.z - m.z; return x * x + y * y + z * z < r * r; }, wait = (at) => (ghost ? Math.max(0, Math.ceil((at - s.tick) / 20)) : 0);
	const f = [], range = dry ? 16 : FAR; for (const x of s.fish) if (x.mode !== 'gone' && near(x, range)) f.push(x.id, x.k + (x.mode === 'hook' ? HOOKED : 0) + (x.mode === 'hide' || x.mode === 'flee' ? SCARED : 0), i16(x.x * 100), i16(x.y * 100), i16(x.z * 100), i16((x.yaw % 6.2832) * 1000));
	const lights = []; for (const d of s.divers) if (d.i !== me && d.light) lights.push([d.light, r2(d.x), r2(d.y), r2(d.z), r2(d.yaw), r2(d.pitch)]); lights.sort((p, q) => p[0] - q[0]);
	return {
		tick: s.tick, phase: s.phase, pt: s.pt, me, late: Math.round(late(s) * 1000) / 1000, horn: s.horn,
		boat: { x: r2(b.x), z: r2(b.z), h: Math.round(b.h * 1000) / 1000, v: r2(b.v), state: b.state, up: r2(b.up), helm: b.helm, steer: r2(b.steer) },
		divers: s.divers.map((d) => (d.i !== me && (d.mode === 'drowned' || !near(d, aboard(d) ? 60 : FAR + 8)) ? null : { m: d.mode, x: r2(d.x), y: r2(d.y), z: r2(d.z), yaw: r2(d.yaw), pitch: r2(d.pitch), v: r2(Math.hypot(d.vx, d.vy, d.vz)), k: r2(d.kick), belt: d.belt.map((q) => q.k), gun: d.gun, hook: d.hook, spear: d.spear ? [r2(d.spear.x), r2(d.spear.y), r2(d.spear.z)] : null, use: d.doing, lx: r2(d.lx), lz: r2(d.lz) })),
		mine: {
			mode: m.mode, air: Math.round((1000 * m.air) / m.kit.lungs) / 1000, gun: m.gun, gt: r2(m.gt), line: r2(m.line), pull: r2(m.pull), hush: m.stage >= 3 && !ghost, hid: m.mode === 'water' && hidden(m), can: can(s, m), did: r2(m.did), kit: m.kit, hose: { on: m.hose.on, out: m.hose.out, cur: r2(m.hose.cur), taut: m.hose.taut, reel: m.hose.reel }, whom: m.mode === 'deck' ? pullWho(s, m) : -1,
			crate: m.crate.map((q) => ({ k: q.k, value: q.value })), left: m.left, fix: m.fix, call: wait(m.callAt), flick: wait(m.flickAt),
		},
		fish: new Int16Array(f), drops: s.drops.filter((q) => near(q, FAR)).map((q) => [q.id, q.k, r2(q.x), r2(q.y), r2(q.z)]), lights,
		beast: near(B, 42) || B.body.some((q) => near(q, 30)) ? { x: r2(B.x), y: r2(B.y), z: r2(B.z), vx: r2(B.vx), vy: r2(B.vy), vz: r2(B.vz), body: B.body.map((q) => [r2(q.x), r2(q.y), r2(q.z)]), held: B.held } : null,
		// every hose anybody can follow from the boat to its end; that nobody is on it, you only see from close by, and never why
		hoses: s.divers.map((d) => (d.hose.out ? [r2(d.hose.x), r2(d.hose.y), r2(d.hose.z), !d.hose.on && near(d.hose, FAR) ? 1 : 0] : null)), crates: s.divers.map((d) => d.crate.reduce((n, q) => n + q.value, 0)),
		day: s.run.day, run: s.end || s.phase === 'out' ? structuredClone({ ...s.run, seed: undefined }) : null, end: s.end,
	};
}
export const eventsFor = (s, me) => s.ev.filter((x) => !x.to || x.to.includes(me)).map(({ to, ...x }) => x);
