// A pier with a gate: a 4-letter code, a join link, four seats kept by name. After one-shot-dive (js/net/room.js).
import { makeCode, hostRoom, joinRoom } from './net.js';
import { Host } from './host.js';
import { openIn } from './pack.js';
const PREFIX = 'offthepier-v1-';
function loadPeer() { if (window.Peer) return Promise.resolve(); return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = new URL('../../vendor/peerjs.min.js', import.meta.url).href; s.onload = ok; s.onerror = () => fail(new Error('Could not load the connection library.')); document.head.append(s); }); }
export const cleanName = (n) => String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 12);
export class Room {
	// h: msg(m), snap(buf), change(), note(text), closed(text)
	constructor(h) { this.h = h; this.isHost = true; this.online = false; this.code = ''; this.me = 0; this.seats = [null, null, null, null]; this.conns = new Map(); this.bye = () => this.net && this.net.close(); addEventListener('pagehide', this.bye); }
	get link() { const q = new URLSearchParams(location.search), p = q.get('peer'); return location.origin + location.pathname + '?room=' + this.code + (p ? '&peer=' + p : ''); }
	begin(sim, name, cls) {
		this.seats[0] = { name: cleanName(name) || 'Host' };
		this.host = new Host(sim, { send: (i, m) => { if (i === 0) this.h.msg(m); else for (const [c, q] of this.conns) if (q.seat === i) this.net.send(c, m); }, fast: (who, bufs) => { if (who === -1) for (const b of bufs) this.h.snap(b); else for (const [c, q] of this.conns) if (q.seat >= 0) for (const b of bufs) this.net.fast(c, b); } });
		this.host.sit(0, this.seats[0].name, cls);
	}
	async open() { await loadPeer(); this.code = makeCode(); return new Promise((ok, fail) => { this.net = hostRoom(PREFIX, this.code, { open: () => { this.online = true; ok(this.code); this.h.change(); }, message: (c, m) => this.fromClient(c, m), fast: (c, d) => { const q = this.conns.get(c), m = openIn(d); if (q && m) this.host.input(q.seat, m); }, leave: (c) => this.left(c), error: (text) => { if (!this.online) fail(new Error(text)); else this.h.note(text); } }); }); }
	all(m) { for (const c of this.conns.keys()) this.net.send(c, m); }
	names() { return this.seats.map((s) => s && { name: s.name, away: !!s.away }); }
	sync() { this.all({ t: 'seats', seats: this.names() }); this.h.change(); }
	note(m) { this.all({ t: 'note', m }); this.h.note(m); }
	fromClient(conn, m) {
		const q = this.conns.get(conn); if (m.t === 'a') { if (q) this.host.act(q.seat, m); return; } if (m.t !== 'hello' || q) return;
		const deny = (text) => this.net.send(conn, { t: 'deny', text }); let name = cleanName(m.name) || 'Guest', i = this.seats.findIndex((s) => s && s.key && s.key === m.key);
		if (i >= 0 && !this.seats[i].away) { const old = [...this.conns].find(([, x]) => x.seat === i); if (old) { this.conns.delete(old[0]); this.net.send(old[0], { t: 'deny', text: 'You came back in another tab.' }); this.host.stand(i); } }
		if (i < 0) { const had = this.seats.findIndex((s) => s && s.away && s.name.toLowerCase() === name.toLowerCase()); i = had >= 0 ? had : this.seats.findIndex((s) => !s); if (i < 0) i = this.seats.findIndex((s) => s.away); if (i < 0) return deny('The pier is full. It holds four.'); }
		while (this.seats.some((s, k) => k !== i && s && s.name.toLowerCase() === name.toLowerCase())) name = name.slice(0, 10) + ' 2';
		const back = this.seats[i] && this.seats[i].away; this.seats[i] = { name, key: m.key }; this.conns.set(conn, { seat: i, name }); this.net.send(conn, { t: 'welcome', seat: i }); this.host.sit(i, name, m.cls); this.sync(); this.note(name + (back ? ' is back.' : ' is here.'));
	}
	left(conn) { const q = this.conns.get(conn); if (!q) return; this.conns.delete(conn); this.seats[q.seat].away = true; this.host.stand(q.seat); this.note(q.name + ' is gone. The same link brings them back.'); this.sync(); }
	act(m) { if (this.isHost) this.host.act(0, { ...m, host: 1 }); else this.net.send({ t: 'a', ...m }); }
	input(m, pack) { if (this.isHost) this.host.input(0, m); else this.net.fast(pack(m)); }
	async join(code, name, key, cls) {
		await loadPeer(); this.isHost = false; this.code = code;
		return new Promise((ok, fail) => { let inside = false; const wait = []; this.net = joinRoom(PREFIX, code, {
			open: () => this.net.send({ t: 'hello', name, key, cls }), fast: (d) => { if (inside) this.h.snap(d); },
			message: (m) => { if (m.t === 'welcome') { inside = true; this.online = true; this.me = m.seat; ok(); } else if (m.t === 'deny') { this.net.close(); if (inside) this.h.closed(m.text); else fail(new Error(m.text)); } else if (m.t === 'seats') { this.seats = m.seats; this.h.change(); } else if (m.t === 'note') this.h.note(m.m); else this.h.msg(m); },
			closed: (text) => { if (inside) this.h.closed(text); else fail(new Error(text)); } }); });
	}
	close() { removeEventListener('pagehide', this.bye); if (this.host) this.host.close(); if (this.net) this.net.close(); }
}
