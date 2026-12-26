// The shelf's room: friends stay connected here while they play in other tabs, and share a notes board.
// The host's tab holds the room { code, players, game } and sends it to everyone.
// players: [{ id, name, host }]. game: null, or { id, code, by }: anyone may start one, and the rest get in with a button.
import { makeCode, cleanCode, hostRoom, joinRoom } from './net.js';
import { MAX_TEXT, MAX_BOARD, newId, cleanNote, missing, kept, keep, when, asText } from './notes.js';
import { openGame, watchGame, hostedCode } from './game-tab.js';

const MAX_PLAYERS = 16;
const MAX_NOTES_EACH = 40; // new notes per connection
const $ = (id) => document.getElementById(id);
function el(tag, cls, text) {
	const e = document.createElement(tag);
	if (cls) e.className = cls;
	if (text != null) e.textContent = text;
	return e;
}
const get = (k, s = localStorage) => { try { return s.getItem(k) || ''; } catch { return ''; } };
const set = (k, v, s = localStorage) => { try { s.setItem(k, v); } catch {} };

const S = { host: false, net: null, busy: false, room: null, id: '', name: '', notes: [], conns: new Map() };
// Who this tab is, so a reload doesn't find its own name taken.
const TAB = get('toys-tab', sessionStorage) || newId();
set('toys-tab', TAB, sessionStorage);

const cleanName = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
const inviteLink = () => location.origin + location.pathname + '?room=' + S.room.code;
const cards = [...document.querySelectorAll('#games a')];
const idOf = (a) => new URL(a.href).pathname.split('/').filter(Boolean).pop();
const nameOf = (a) => a.querySelector('h2').textContent;
const cardOf = (id) => cards.find((a) => idOf(a) === id);
const okGame = (g) => !!g && !!cardOf(g.id) && typeof g.code === 'string' && /^[A-Z]{4}$/.test(g.code);
let invited = cleanCode(new URLSearchParams(location.search).get('room')); // came in by a friend's link
if (invited.length !== 4) invited = '';
const say = (text) => ($('msg').textContent = text || '');

function draw() {
	const { room } = S;
	$('door').hidden = !!room;
	$('room').hidden = !room;
	for (const b of $('door').querySelectorAll('input, button')) b.disabled = S.busy;
	$('join').hidden = !invited;
	$('host').className = invited ? '' : 'main';
	$('host').textContent = invited ? 'Open my own room' : 'Open a room';
	$('door-text').textContent = invited ? "Your friends are waiting. Fill in your name and you're in."
		: 'Playing with friends? Open a room and send one link. Everyone gets into every game from here.';
	if (!room) return;
	$('here').replaceChildren(...room.players.map((p) => {
		const role = [p.id === S.id && 'you', p.host && 'host'].filter(Boolean).join(', ');
		return el('li', '', p.name + (role ? ` (${role})` : ''));
	}));
	const { game } = room;
	const mine = game && game.by === S.id;
	const by = game && room.players.find((p) => p.id === game.by);
	$('now').textContent = !game ? (S.host ? 'Pick a game below and start a room in it. Your friends get a button here to join you.'
			: "You're in. This button takes you into the game as soon as it's open.")
		: mine ? `Your friends can get into ${nameOf(cardOf(game.id))} from here. No need to send its link.`
		: `${by ? by.name : 'A friend'} started ${nameOf(cardOf(game.id))}.`;
	$('get-in').hidden = !game && S.host;
	$('get-in').disabled = !game;
	$('get-in').textContent = game ? (mine ? 'Back to ' : 'Get into ') + nameOf(cardOf(game.id)) : 'Waiting for the host to start a game';
	$('room-hint').textContent = 'Games open in their own tab. Keep this one open' + (S.host ? ': closing it ends the room.' : ' to stay in the room.');
}

function toDoor(text) {
	if (S.net) S.net.close();
	Object.assign(S, { net: null, busy: false, room: null, host: false, id: '', notes: [] });
	S.conns.clear();
	draw();
	drawNotes();
	say(text);
}

// ---------- host ----------

function startHosting(tries = 0) {
	const code = makeCode();
	S.net = hostRoom(code, {
		open() {
			Object.assign(S, { busy: false, host: true, id: 'host', room: { code, players: [{ id: 'host', name: S.name, host: true }], game: null } });
			if (hostedCode()) setGame('host', myGame());
			say('');
			draw();
			drawNotes();
		},
		message(conn, msg) {
			if (msg.t === 'join' && !S.conns.has(conn)) admit(conn, msg);
			else if (msg.t === 'game' && S.conns.has(conn)) setGame(S.conns.get(conn), msg.game);
			else if (msg.t === 'note' && S.conns.has(conn)) noteFrom(conn, msg.note);
			else if (msg.t === 'notes' && S.conns.has(conn)) post(msg.notes);
		},
		leave(conn) {
			const id = S.conns.get(conn);
			if (!S.conns.delete(conn)) return;
			S.room.players = S.room.players.filter((p) => p.id !== id);
			if (S.room.game && S.room.game.by === id) S.room.game = null;
			publish();
		},
		error(text, err) {
			S.net.close();
			if (err && err.type === 'unavailable-id' && tries < 3) startHosting(tries + 1);
			else toDoor(text);
		},
	});
}

let lastId = 0;
const tabs = new Map(); // tab -> conn
function admit(conn, msg) {
	const name = cleanName(msg.name) || 'Player';
	const tab = typeof msg.tab === 'string' ? msg.tab.slice(0, 40) : '';
	const old = S.conns.get(tabs.get(tab)); // the same tab again: its old connection hasn't dropped yet
	if (old) {
		S.conns.delete(tabs.get(tab));
		S.room.players = S.room.players.filter((p) => p.id !== old);
	}
	const { players } = S.room;
	const no = players.length >= MAX_PLAYERS ? 'The room is full.'
		: players.some((p) => p.name.toLowerCase() === name.toLowerCase()) ? 'Someone here already has that name. Pick another, or if it was you, wait a few seconds.'
		: '';
	if (no) {
		S.net.send(conn, { t: 'no', text: no });
		if (old) publish();
		return;
	}
	const id = 'p' + ++lastId;
	S.conns.set(conn, id);
	if (tab) tabs.set(tab, conn);
	players.push({ id, name, host: false });
	S.net.send(conn, { t: 'welcome', id });
	publish();
	if (S.notes.length) S.net.send(conn, { t: 'notes', notes: S.notes });
}

// Someone's game opened its room, or closed. The last one started is the one the button goes to.
function setGame(by, game) {
	if (okGame(game)) S.room.game = { id: game.id, code: game.code, by };
	else if (S.room.game && S.room.game.by === by) S.room.game = null;
	else return;
	publish();
}

function publish() {
	for (const conn of S.conns.keys()) S.net.send(conn, { t: 'room', room: S.room });
	draw();
}

// ---------- friend ----------

function startJoining(code) {
	const net = S.net = joinRoom(code, {
		open() { net.send({ t: 'join', name: S.name, tab: TAB }); },
		message(msg) {
			if (msg.t === 'welcome') {
				S.id = msg.id;
				if (hostedCode()) net.send({ t: 'game', game: myGame() });
			}
			else if (msg.t === 'no') toDoor(msg.text);
			else if (msg.t === 'notes') pin(msg.notes);
			else if (msg.t === 'room') {
				const first = !S.room;
				S.room = msg.room;
				if (!okGame(S.room.game)) S.room.game = null;
				S.busy = false;
				draw();
				if (!first) return;
				say('');
				drawNotes();
				history.replaceState(null, '', '?room=' + S.room.code); // a reload brings you back here
			}
		},
		closed: toDoor,
	});
}

// ---------- games ----------

let playing = ''; // the game in my game tab
const myGame = () => (hostedCode() ? { id: playing, code: hostedCode() } : null);
watchGame(() => {
	if (!S.room) return;
	if (S.host) setGame('host', myGame());
	else S.net.send({ t: 'game', game: myGame() });
});

function play(a) {
	const id = idOf(a);
	const { game } = S.room;
	const code = game && game.id === id && game.by !== S.id ? game.code : '';
	$('note-about').value = nameOf(a); // the next note is likely about it
	if (openGame(id, a.href, code, S.name)) playing = id;
	else say('The browser blocked the game. Allow pop-ups for this page and try again.');
}
for (const a of cards) {
	a.addEventListener('click', (e) => {
		if (!S.room || e.ctrlKey || e.metaKey || e.shiftKey) return; // without a room it is a plain link
		e.preventDefault();
		play(a);
	});
}
$('get-in').addEventListener('click', () => S.room.game && play(cardOf(S.room.game.id)));

// ---------- notes ----------

// Notes for my board; my browser keeps a copy. Returns the ones that were new here.
function pin(list) {
	const fresh = missing(S.notes, list).slice(0, Math.max(0, MAX_BOARD - S.notes.length));
	if (!fresh.length) return fresh;
	S.notes = S.notes.concat(fresh).sort((a, b) => a.at - b.at);
	keep(fresh);
	drawNotes();
	return fresh;
}

// Host: onto everyone's board.
function post(list) {
	const fresh = pin(list);
	if (fresh.length) for (const conn of S.conns.keys()) S.net.send(conn, { t: 'notes', notes: fresh });
}

const written = new WeakMap(); // host: conn -> how many new notes it sent
function noteFrom(conn, raw) {
	const count = (written.get(conn) || 0) + 1;
	written.set(conn, count);
	const note = cleanNote(raw);
	const p = S.room.players.find((x) => x.id === S.conns.get(conn));
	if (note && p && count <= MAX_NOTES_EACH) post([{ ...note, name: p.name }]);
}

const older = () => missing(S.notes, kept());

function writeNote() {
	if (!S.room) return;
	const note = cleanNote({
		id: newId(), name: S.name, about: $('note-about').value, players: S.room.players.length,
		at: Date.now(), text: $('note-text').value,
	});
	if (!note) return $('note-text').focus();
	keep([note]); // first: if the connection drops now, the note isn't lost
	$('note-text').value = '';
	if (S.host) post([note]);
	else S.net.send({ t: 'note', note });
}

function drawNotes() {
	$('notes').replaceChildren(...S.notes.slice().reverse().map((n) => {
		const li = el('li');
		li.append(el('b', '', n.name), el('small', '', ` ${n.about}, ${when(n.at)}`), el('p', '', n.text));
		return li;
	}));
	$('no-notes').hidden = S.notes.length > 0;
	const old = older().length;
	$('notes-back').hidden = !old;
	$('notes-back').textContent = `Show everyone ${old} older note${old === 1 ? '' : 's'}`;
	$('notes-copy').hidden = !kept().length;
}

// ---------- start ----------

$('note-about').append(...['The shelf', ...cards.map(nameOf)].map((n) => new Option(n, n)));
$('note-text').maxLength = MAX_TEXT;
$('name').value = get('toys-name');

function connect(how) {
	if (S.busy) return;
	S.name = cleanName($('name').value);
	if (!S.name) {
		say('Pick a name first.');
		return $('name').focus();
	}
	set('toys-name', S.name);
	S.busy = true;
	draw();
	say(how === 'join' ? 'Connecting…' : 'Opening a room…');
	if (how === 'join') startJoining(invited);
	else startHosting();
}
$('host').addEventListener('click', () => connect('host'));
$('join').addEventListener('click', () => connect('join'));
$('name').addEventListener('keydown', (e) => {
	if (e.key === 'Enter') connect(invited ? 'join' : 'host');
});
$('copy').addEventListener('click', async () => {
	try {
		await navigator.clipboard.writeText(inviteLink());
		say('Link copied. Paste it in the call.');
	} catch {
		say(inviteLink());
	}
});
$('note-form').addEventListener('submit', (e) => {
	e.preventDefault();
	writeNote();
});
$('note-text').addEventListener('keydown', (e) => {
	if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
	e.preventDefault();
	writeNote();
});
$('notes-back').addEventListener('click', () => {
	if (S.host) post(older());
	else S.net.send({ t: 'notes', notes: older() });
});
$('notes-copy').addEventListener('click', async () => {
	const all = kept();
	try {
		await navigator.clipboard.writeText(asText(all));
		say(`Copied ${all.length} note${all.length === 1 ? '' : 's'}: everything this browser has kept.`);
	} catch {
		say("The browser wouldn't copy the notes. Click the page and try again.");
	}
});
addEventListener('beforeunload', (e) => {
	if (S.room && (hostedCode() || (S.host && S.room.players.length > 1))) e.preventDefault();
});
addEventListener('pagehide', () => S.net && S.net.close()); // so the others notice at once
draw();
drawNotes();
