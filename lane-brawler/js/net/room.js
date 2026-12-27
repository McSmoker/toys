// Two people and a link. The host's copy is the real one. Whoever has the code sits in the second seat; while nobody does, the computer
// plays it. Cut down from ../one-shot-brawler.
import { hostRoom, joinRoom, loadPeer, makeCode, cleanCode } from './net.js';
import { Session, ints } from './session.js';
import { newFight } from '../sim/flow.js';
import { G, F, fb, pack, unpack } from '../sim/core.js';
const PREFIX = 'lane-brawler-', parm = (k) => new URLSearchParams(location.search).get(k), pick = (v) => (+v === 1 ? 1 : 0);
export class Room {
	// h: change(), started(session), closed(text), say(text). pid tells a returning tab from a stranger.
	constructor(h, pid) { this.h = h; this.pid = pid; this.isHost = true; this.online = false; this.code = ''; this.ch = [0, 1]; this.friend = 0; this.friendPid = ''; this.session = null; this.net = null; this.epoch = 0; this.phase = 'lobby'; }
	get link() { return location.origin + location.pathname + '?room=' + this.code + (parm('peer') ? '&peer=' + parm('peer') : ''); }
	get mine() { return this.isHost ? 0 : 1; }
	// ---- being the host
	async host(ch) {
		this.ch = [ch, 1 - ch]; try { await loadPeer(); } catch (e) { this.h.say(e.message); return; } if (this.dead) return;
		const open = (tries) => { this.code = makeCode(); this.net = hostRoom(PREFIX, this.code, {
			open: () => { this.online = true; this.h.say(''); this.h.change(); }, error: (t, type) => { if (type === 'unavailable-id' && tries) { this.net.close(); open(tries - 1); return; } if (type !== 'peer-unavailable') this.h.say(t); },
			join() {}, leave: (id) => this.left(id), message: (id, m) => this.heard(id, m), fast: (id, b) => this.session?.onFast(id, b, performance.now()) }); }; open(3);
	}
	heard(id, m) {
		const s = this.session;
		if (m.t === 'join') {
			const pid = String(m.pid || '').slice(0, 24);
			if (this.friend && this.friend !== id) { if (pid !== this.friendPid) { this.net.send(id, { t: 'deny', text: 'Somebody is already playing the other lane.' }); return; } const old = this.friend; this.friend = 0; s?.dropClient(old); this.net.kick(old); }
			const back = this.phase === 'game'; this.friend = id; this.friendPid = pid; if (!back) this.ch[1] = pick(m.ch); this.h.say(back ? 'Your friend is here and takes over.' : 'Your friend is in.'); this.tell(); if (s) { s.seat(1, 'remote', id); s.q[1] = null; this.welcome(id); } return;
		}
		if (id !== this.friend) return;
		if (m.t === 'pick' && this.phase === 'lobby') { this.ch[1] = pick(m.ch); this.tell(); } else if (m.t === 'hash') s?.onHash(id, m);
	}
	left(id) { this.session?.dropClient(id); if (id !== this.friend) return; this.friend = 0; if (this.session) this.session.seat(1, 'bot'); this.h.say(this.session ? 'Your friend dropped out. The computer takes over until they come back.' : 'Your friend left.'); this.h.change(); }
	tell() { if (this.friend) this.net?.send(this.friend, { t: 'lobby', ch: this.ch, phase: this.phase }); this.h.change(); }
	choose(ch) { this.ch[this.mine] = ch; if (this.isHost) { if (!this.friend) this.ch[1] = 1 - ch; this.tell(); } else { this.net?.send({ t: 'pick', ch }); this.h.change(); } }
	start() { if (!this.isHost) return; this.phase = 'game'; this.launch(newFight({ mode: 'coop', ch: this.ch, seed: (Math.random() * 0x7fffffff) | 1 })); this.tell(); }
	launch(st) { // a new epoch: both start from exactly this state
		this.epoch = (this.epoch % 60000) + 1; const s = (this.session = new Session({ host: true, sendFast: (id, b) => this.net?.fast(id, b), sendState: (id, m) => this.net?.send(id, m) })), id = this.friend; s.last = performance.now(); s.load(st, this.epoch);
		s.seat(0, 'local'); s.seat(1, id ? 'remote' : 'bot', id || -1); if (id) { s.delay = 1; s.addClient(id); this.net.send(id, { t: 'go', e: this.epoch, n: st[G.tick], d: new Uint8Array(pack(st).buffer) }); } this.h.started(s);
	}
	welcome(id) { const s = this.session, f = s.snapshot(); s.addClient(id); s.clients.get(id).ack = [f.n, f.n]; s.delay = 1; this.net.send(id, { t: 'go', e: this.epoch, n: f.n, d: f.d }); }
	// ---- being the friend
	async join(code, ch) {
		this.isHost = false; this.code = cleanCode(code); this.ch = [1 - ch, ch]; try { await loadPeer(); } catch (e) { this.h.closed(e.message); return; } if (this.dead) return;
		this.net = joinRoom(PREFIX, this.code, { open: () => this.net.send({ t: 'join', pid: this.pid, ch: this.ch[1] }), closed: (t) => this.h.closed(t), fast: (b) => this.session?.onFast(0, b, performance.now()), message: (m) => {
			if (m.t === 'lobby') { this.online = true; this.ch = m.ch.map(pick); this.phase = m.phase; this.h.say(''); this.h.change(); }
			else if (m.t === 'go') { const s = (this.session = new Session({ host: false, sendFast: (_, b) => this.net.fast(b), sendState: (_, x) => this.net.send(x) })), st = unpack(ints(m.d)); s.last = performance.now(); s.load(st, m.e, m.n); s.seat(0, 'remote'); s.seat(1, 'local'); this.phase = 'game'; this.ch = [0, 1].map((i) => st[fb(i) + F.ch]); this.h.started(s); }
			else if (m.t === 'fix') this.session?.onFix(m); else if (m.t === 'deny') { this.net.close(); this.h.closed(m.text); } } });
	}
	close() { this.dead = true; this.net?.close(); this.net = null; this.session = null; }
}
