// Messages between players (Dirty Start, 12-22): a thread for every other player in town. Text only,
// and only the two of them see it. Sitting down in the card room writes to everybody for you (announce).
// No DOM, no network. The townies' threads are in jobs.js.
import * as Life from './life.js';

export const MAX_LEN = 200;
export const KEEP = 300; // messages the room remembers, all threads together
export const BURST = { n: 6, ms: 10000 }; // at most this many in this long

const person = (s) => !!s && !s.townie && !Life.isBotSeat(s);
const listOf = (room) => room.chat || (room.chat = { list: [], next: 1 });

export function send(room, i, to, text, now = Date.now()) {
	const s = room.seats[i];
	const o = room.seats[to];
	if (!person(s)) throw new Error('No such seat.');
	if (!person(o) || to === i) throw new Error('Write to whom?');
	const line = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_LEN);
	if (!line) throw new Error('Write something first.');
	const C = listOf(room);
	if (C.list.filter((m) => m.from === i && !m.table && now - m.at < BURST.ms).length >= BURST.n) throw new Error('Slow down a little.');
	C.list.push({ id: C.next++, from: i, to, text: line, at: now, h: Life.hoursNow(room, now) });
	if (C.list.length > KEEP) C.list.splice(0, C.list.length - KEEP);
}
// Seat i sits down in the card room: every other player hears where, once in a while at most. `table`
// makes the line a pointer: tap it and the arrow goes there.
export const ANNOUNCE_MS = 120000;
export function announce(room, i, text, table, now = Date.now()) {
	const s = room.seats[i];
	if (!person(s)) return;
	const C = listOf(room);
	if (C.list.some((m) => m.from === i && m.table === table && now - m.at < ANNOUNCE_MS)) return;
	room.seats.forEach((o, to) => {
		if (person(o) && to !== i) C.list.push({ id: C.next++, from: i, to, text, table, at: now, h: Life.hoursNow(room, now) });
	});
	if (C.list.length > KEEP) C.list.splice(0, C.list.length - KEEP);
}
// A seat was freed: whoever sits in it next mustn't read the old messages.
export function forget(room, i) {
	const C = listOf(room);
	C.list = C.list.filter((m) => m.from !== i && m.to !== i);
}
// Seat `viewer`'s threads: one for every other player, with what they wrote each other.
export function chatView(room, viewer) {
	if (!person(room.seats[viewer])) return [];
	const list = listOf(room).list;
	return room.seats
		.map((s, j) => (person(s) && j !== viewer ? { seat: j, name: s.name, msgs: list.filter((m) => (m.from === viewer && m.to === j) || (m.from === j && m.to === viewer)).map((m) => ({ id: m.id, mine: m.from === viewer, text: m.text, h: m.h, table: m.table || null })) } : null))
		.filter(Boolean);
}
