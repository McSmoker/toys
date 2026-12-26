// Lobby, host/player wiring, the floor, the table screen and the side panel (with the host's block).
import * as R from './room.js';
import * as B from './bank.js';
import { makeCode, cleanCode, hostTable, joinTable } from './net.js';
import { $, el, fmt, toast, startCards, endCards, refit } from './ui.js';
import { renderPoker, resetPokerActions } from './ui-poker.js';
import { renderDice, resetDiceActions } from './ui-dice.js';
import { renderCasino, resetCasinoActions } from './ui-casino.js';
import { renderHustle } from './ui-bar.js';
import { decide, isBot, BOT_NAMES } from './bot.js';
import { LOOKS, LOOK_NAMES, person, avatar, intern } from './sprites.js';
import { drawTown } from './lobby-town.js';
import { play, isMuted, setMuted } from './sound.js';
import { showCrimes, washPop, mugshot } from './ui-crime.js';
import * as F from './floor3d.js';
import * as Town from './town.js';
import * as Life from './life.js';
import * as Gang from './gang.js';
import * as Home from './home.js';
import * as Jobs from './jobs.js';
import * as Story from './story.js';

// One renderer per game; `table` is the id of its markup in index.html. Stud draws on the Hold'em table;
// the casino's bank games have only their buttons and a line of text (the world draws the rest).
const SCREENS = {
	poker: { table: 'poker-table', deal: 'p-deal', render: renderPoker, reset: resetPokerActions },
	holdem: { table: 'poker-table', deal: 'p-deal', render: renderPoker, reset: resetPokerActions },
	stud: { table: 'poker-table', deal: 'p-deal', render: renderPoker, reset: resetPokerActions },
	dice: { table: 'dice-table', deal: 'd-deal', render: renderDice, reset: resetDiceActions },
	draw: { table: 'poker-table', deal: 'p-deal', render: renderPoker, reset: resetPokerActions },
	bj: { table: 'poker-table', deal: 'p-deal', render: renderPoker, reset: resetPokerActions },
	roulette: { table: 'poker-table', deal: 'p-deal', render: renderCasino, reset: resetCasinoActions },
	twentyone: { table: 'poker-table', deal: 'p-deal', render: renderCasino, reset: resetCasinoActions },
};

const app = {
	mode: null, // 'host' | 'client'
	code: '',
	room: null, // host only
	net: null,
	seatOf: new Map(), // host: conn -> seat
	mySeat: -1,
	view: null,
	shownTable: null,
	deals: new Map(), // host: table id -> the dealer's timeout { handle, at }
	jailWake: 0,
	jailHandle: null,
	lastCallHandle: null,
	bots: new Map(), // seat -> { timer, mem }
	challengeTo: -1, // the player picked on the floor
};

// ---------- lobby ----------

const store = {
	get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
	set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

const params = new URLSearchParams(location.search);

// The game is first person only: a computer with a mouse and WebGL.
function canWebGL() {
	try {
		return !!document.createElement('canvas').getContext('webgl2');
	} catch {
		return false;
	}
}
if (params.has('fpsdebug')) window.app = app; // for tests
if (!(matchMedia('(pointer: fine)').matches && canWebGL()) && !params.has('fpsdebug')) {
	$('needs-computer').hidden = false;
	for (const b of [$('host'), $('join')]) b.disabled = true;
}
$('name').value = store.get('casinonight-name') || store.get('pokernight-name');
if (params.get('room')) {
	$('code').value = cleanCode(params.get('room'));
	$('host-box').classList.add('quiet');
}
$('code').addEventListener('input', (e) => (e.target.value = cleanCode(e.target.value)));

// Pick your look: one of the coworkers. The picked one cheers; it's sent with the join.
app.look = LOOKS.includes(store.get('casinonight-look')) ? store.get('casinonight-look') : LOOKS[Math.floor(Math.random() * LOOKS.length)];
function renderLooks() {
	const box = $('looks');
	box.replaceChildren();
	for (const look of LOOKS) {
		const on = look === app.look;
		const b = el('button', 'look' + (on ? ' on' : ''));
		b.type = 'button';
		b.setAttribute('aria-pressed', on);
		const pane = el('span', 'pane');
		pane.append(person(look, on ? 'cheer' : 'still', 'lobby', 'loop'));
		b.append(pane, el('span', 'who', LOOK_NAMES[look]));
		b.addEventListener('click', () => {
			app.look = look;
			store.set('casinonight-look', look);
			renderLooks();
			box.querySelector('.on').focus();
		});
		box.append(b);
	}
}
renderLooks();
drawTown($('lobby-town'));
// ui.js first fits the page before the looks and the font are in: fit it again.
refit();
document.fonts?.ready.then(refit);

function lobbyMsg(text) {
	$('lobby-msg').textContent = text || '';
	for (const b of [$('host'), $('join')]) b.disabled = false;
}

function readName() {
	const name = $('name').value.trim();
	if (!name) {
		lobbyMsg('Pick a name first.');
		$('name').focus();
		return null;
	}
	store.set('casinonight-name', name);
	return name;
}

$('host').addEventListener('click', () => {
	const name = readName();
	if (!name) return;
	lobbyMsg('Opening a room…');
	$('host').disabled = $('join').disabled = true;
	startHosting(name, 0);
});

$('join').addEventListener('click', () => {
	const name = readName();
	if (!name) return;
	const code = cleanCode($('code').value);
	if (code.length !== 4) {
		lobbyMsg('The room code has four letters.');
		$('code').focus();
		return;
	}
	lobbyMsg('Connecting…');
	$('host').disabled = $('join').disabled = true;
	startJoining(name, code);
});

for (const id of ['name', 'code']) {
	$(id).addEventListener('keydown', (e) => {
		if (e.key === 'Enter') (cleanCode($('code').value).length === 4 ? $('join') : $('host')).click();
	});
}

function enterRoom() {
	$('lobby').hidden = true;
	$('game').hidden = false;
	$('room-code').textContent = app.code;
	const keep = ['fpsdebug'].filter((k) => params.has(k)).map((k) => `&${k}${params.get(k) ? '=' + params.get(k) : ''}`).join('');
	history.replaceState(null, '', '?room=' + app.code + keep);
	startFirstPerson();
}

// ---------- first person ----------

// The 3D world (js/fps-world.js) draws the views and sends the messages. The table screens still
// render underneath, hidden: the 3D view borrows their action bar and Hustle cards as its
// overlays. Money, jobs and the rest live on the phone (js/phone.js).
async function startFirstPerson() {
	document.body.classList.add('fps');
	try {
		const { startWorld } = await import('./fps-world.js');
		app.fps = await startWorld({
			send,
			isHost: () => app.mode === 'host',
			move: sendPos,
			brawl: sendBrawl,
			leaveRoom,
			code: () => app.code,

		});
	} catch (e) {
		console.error(e);
		showOverlay("The 3D world didn't load. Check your connection and reload the page.");
		return;
	}
	if (app.view) app.fps.render(app.view);
	if (app.posList) app.fps.positions(app.posList);
}

function leaveRoom() {
	if (app.mode === 'host' && !confirm('Leave the room? You are the host: closing it ends the night for everyone.')) return;
	app.leaving = true;
	location.href = location.pathname;
}

// Where everyone stands and which way they face, for the first-person view. It isn't part of the
// room's state: each player sends their own about 10 times a second, and the host passes all of them
// on (its own and the walking bots' too) as often. A seated player also names their seat at the
// table.
app.pos = new Map(); // host: seat -> [x, z, facing, moving, slot]
app.walkers = new Map(); // host: bot seat -> its walk round the town
const num = (x, lo, hi) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : 0);
function cleanPos(p) {
	if (!Array.isArray(p)) return null;
	return [num(p[0], -180, 80), num(p[1], -40, 60), num(p[2], -10, 10), p[3] ? 1 : 0, Math.round(num(p[4], -1, 16))];
}

// Where seat i stands, for the rules (the host's room.where): its last position, or its table's.
function whereIs(i) {
	const room = app.room;
	const t = room && R.tableOf(room, i);
	if (t) return F.potSpotOf(t.id); // at a table: beside it
	const p = app.pos.get(i);
	return p ? { x: p[0], z: p[1], ry: p[2] } : null;
}

function sendPos(p) {
	const c = cleanPos(p);
	if (!c) return;
	if (app.mode === 'host') app.pos.set(app.mySeat, c);
	else if (app.net) app.net.send({ t: 'pos', p: c });
}

// How your fight stands (fps-fight.js), about 10 times a second: beside the views, like where you stand.
function sendBrawl(m) {
	if (app.mode === 'host') Gang.beat(app.room, app.mySeat, m);
	else if (app.net) app.net.send({ ...m, t: 'brawl' });
}
// The host passes every fight on, and once more when the last one is over.
function shareBrawls() {
	const list = Gang.brawls(app.room);
	const key = JSON.stringify(list);
	if (key === (app.brawlKey || '[]')) return;
	app.brawlKey = key;
	for (const conn of app.seatOf.keys()) app.net.send(conn, { t: 'brawls', p: list });
	if (app.fps) app.fps.brawls(list);
}

// The bots walk the town: where their plans take them (a goto), or between places open at this
// hour. Seated ones stay in their seats; asleep ones lie where they sleep.
function walkBots(dt) {
	const room = app.room;
	for (const s of app.walkers.keys()) if (!isBot(room.seats[s])) {
		app.walkers.delete(s);
		app.pos.delete(s);
	}
	room.seats.forEach((s, i) => {
		if (!isBot(s)) return;
		const t = R.tableOf(room, i);
		const busy = t || R.watching(room, i) || B.jailed(s) || s.dead;
		let w = app.walkers.get(i);
		if (busy) {
			if (t) app.walkers.set(i, { seatedAt: t.id });
			else app.walkers.delete(i);
			app.pos.delete(i);
			return;
		}
		// On the train (All Aboard): sat in the carriage until it's in, then off at the platform.
		if (Home.aboard(s, Date.now())) {
			const seat = Town.CARRIAGE_SEATS[i % Town.CARRIAGE_SEATS.length];
			app.walkers.set(i, { onTrain: true });
			app.pos.set(i, [seat.x, seat.z, seat.z < 12 ? Math.PI : 0, 0, -1]);
			return;
		}
		if (w && w.onTrain) w = null;
		if (!w || w.seatedAt) {
			// Up from a table: start at that table; new in town: on the street.
			const k = w ? room.tables.findIndex((x) => x.id === w.seatedAt) : -1;
			const P = Town.PLATFORM;
			const from = k >= 0 ? F.potSpotOf(w.seatedAt) : room.town.train ? { x: P.x + (Math.random() - 0.5) * 1.5, z: P.z + (Math.random() - 0.5) * 3 } : { x: Town.SPAWN.x + (Math.random() - 0.5) * 6, z: Town.SPAWN.z + Math.random() };
			w = F.newWalker(from);
			app.walkers.set(i, w);
		}
		if (s.sleep) {
			// Asleep: to a bed at the motel; on a bench, it lies where it is.
			if (s.sleep.where === 'motel' && w.goal !== 'motel-bed') F.goTo(w, 'motel-bed', [...app.walkers.values()].filter((x) => x !== w && x.goal === 'motel-bed' && !x.path.length), s.home ? s.home.n : 0);
		} else if (w.goal === 'motel-bed') w.goal = null;
		// Nothing planned for a while: wander again.
		if (w.goal && !s.sleep && F.arrived(w) && Date.now() - (w.since || 0) > 20000) w.goal = null;
		if (!Jobs.playing(room, i)) F.stepWalker(w, dt, Life.hoursNow(room));
		app.pos.set(i, [w.x, w.z, w.ry, w.moving ? 1 : 0, -1]);
	});
}

setInterval(() => {
	if (app.mode !== 'host') return;
	const room = app.room;
	walkBots(0.1);
	// Goons walk, work and come home on the host's clock; anything that changes goes out at once.
	const goons = Gang.step(room);
	// A fight on a job that went quiet is lost.
	if (Jobs.watch(room) || goons) publish();
	shareBrawls();
	for (const s of app.pos.keys()) if (!room.seats[s]) app.pos.delete(s);
	const list = [...app.pos].map(([s, p]) => [s, ...p.map((x, k) => (k < 3 ? Math.round(x * 100) / 100 : x))]);
	const key = JSON.stringify(list);
	// Send when something moved, and every two seconds anyway for anyone who just came in.
	if (key === app.posKey && Date.now() - (app.posAt || 0) < 2000) return;
	app.posKey = key;
	app.posAt = Date.now();
	const msg = { t: 'pos', p: list };
	for (const conn of app.seatOf.keys()) app.net.send(conn, msg);
	app.posList = list;
	if (app.fps) app.fps.positions(list);
}, 100);

function inviteLink() {
	return location.origin + location.pathname + '?room=' + app.code;
}

// ---------- host ----------

function startHosting(name, tries) {
	const code = makeCode();
	const net = hostTable(code, {
		open() {
			app.mode = 'host';
			app.code = code;
			app.room = R.newRoom({ where: whereIs, townies: R.TOWNIES, train: true });
			app.mySeat = R.addPlayer(app.room, 'host', name, app.look);
			app.room.host = app.mySeat;
			enterRoom();
			setupHost();
			window.addEventListener('beforeunload', (e) => {
				if (app.leaving) return; // already said yes in the 3D pause menu
				e.preventDefault();
				e.returnValue = '';
			});
			publish();
		},
		message: onHostMessage,
		leave(conn) {
			const seat = app.seatOf.get(conn);
			app.seatOf.delete(conn);
			if (seat == null) return;
			R.disconnect(app.room, seat);
			publish();
		},
		error(text, err) {
			if (app.mode === 'host') return toast(text);
			net.close();
			if (err && err.type === 'unavailable-id' && tries < 3) startHosting(name, tries + 1);
			else lobbyMsg(text);
		},
	});
	app.net = net;
}

function onHostMessage(conn, msg) {
	const seat = app.seatOf.get(conn);
	if (msg.t === 'pos') {
		if (seat != null && app.room.seats[seat]) {
			const p = cleanPos(msg.p);
			if (p) app.pos.set(seat, p);
		}
		return;
	}
	if (msg.t === 'brawl') {
		if (seat != null && app.room.seats[seat]) Gang.beat(app.room, seat, msg);
		return;
	}
	try {
		if (msg.t === 'join') {
			if (seat != null) return;
			const s = R.addPlayer(app.room, conn.peer, msg.name, msg.look);
			app.seatOf.set(conn, s);
			app.net.send(conn, { t: 'welcome', seat: s, code: app.code });
		} else if (seat == null || !R.request(app.room, seat, msg)) return;
	} catch (e) {
		app.net.send(conn, { t: 'error', text: e.message });
		return;
	}
	publish();
}

function hostDo(fn) {
	try {
		fn();
	} catch (e) {
		toast(e.message);
		return;
	}
	publish();
}

// Sends every seat its own view, then draws ours.
function publish() {
	const room = app.room;
	R.tick(room);
	R.tidy(room);
	// Bots that were asked to go leave once they're out of their hand.
	room.seats.forEach((s, i) => isBot(s) && !s.connected && R.removeSeat(room, i));
	manageTimers();
	for (const [conn, seat] of app.seatOf) app.net.send(conn, { t: 'view', view: R.viewFor(room, seat) });
	render(R.viewFor(room, app.mySeat));
	runBots();
}

// ---------- bots (host only) ----------

function addBot(tableId) {
	const room = app.room;
	const taken = new Set(room.seats.filter(Boolean).map((s) => s.name));
	const name = BOT_NAMES.find((n) => !taken.has(n)) || 'Bot ' + (room.seats.filter(Boolean).length + 1);
	const n = (app.botNo = (app.botNo || 0) + 1);
	const seat = R.addPlayer(room, 'bot:' + n, name);
	app.bots.set(seat, { timer: null, mem: { placed: !!tableId } });
	if (tableId) R.sit(room, seat, tableId);
}

// Bots leave like a player whose connection drops; their seats free up after their hand.
function removeBots() {
	app.room.seats.forEach((s, i) => {
		if (!isBot(s) || s.townie) return; // the townies live here
		R.leave(app.room, i);
		R.disconnect(app.room, i);
		R.removeSeat(app.room, i);
	});
}

// A bot's walk to a place (or up to a person), for its plans.
function walkBotTo(seat, place, toSeat, at) {
	const w = app.walkers.get(seat);
	if (!w || w.seatedAt) return;
	if (at) {
		if (w.goal === place) return;
		w.goal = place;
		w.path = Town.route(w, at);
	} else if (toSeat != null) {
		const p = app.pos.get(toSeat);
		if (!p) return;
		w.goal = 'seat:' + toSeat;
		w.path = Town.route(w, { x: p[0] + 0.6, z: p[1] });
	} else F.goTo(w, place, [...app.walkers.values()].filter((x) => x !== w && x.goal === place));
	w.since = Date.now();
}

// Each bot looks at its own view and, if it has something to do, does it after a short pause.
function runBots() {
	const room = app.room;
	for (const [seat, b] of app.bots) if (!isBot(room.seats[seat]) || !room.seats[seat].connected) {
		clearTimeout(b.timer);
		app.bots.delete(seat);
	}
	room.seats.forEach((s, seat) => {
		if (!isBot(s) || !s.connected) return;
		const b = app.bots.get(seat) || { timer: null, mem: {} };
		app.bots.set(seat, b);
		if (b.timer) return;
		// Look first on a copy of the bot's notes: if it has nothing to do, keep what it noted
		// (when it started walking, waiting to deal); if it does, decide again when it acts.
		const probe = { ...b.mem };
		if (!decide(R.viewFor(room, seat), { mem: probe })) {
			b.mem = probe;
			return;
		}
		b.timer = setTimeout(() => {
			b.timer = null;
			if (room.seats[seat] !== s) return;
			const msg = decide(R.viewFor(room, seat), { mem: b.mem });
			if (!msg) return;
			if (msg.t === 'goto') return walkBotTo(seat, msg.place, null, msg.at);
			try {
				R.request(room, seat, msg);
			} catch (e) {
				console.warn(s.name, msg, e.message);
				return;
			}
			publish();
		}, 600 + Math.random() * 900);
	});
}
// Bots also wait on the clock (walking over, giving friends time to offer a loan).
setInterval(() => app.mode === 'host' && app.bots.size && runBots(), 3000);

function manageTimers() {
	const room = app.room;
	// Redraw when someone gets out of jail.
	const out = B.nextRelease(room);
	if (out !== app.jailWake) {
		app.jailWake = out;
		clearTimeout(app.jailHandle);
		if (out) app.jailHandle = setTimeout(() => { app.jailWake = 0; publish(); }, out - Date.now() + 50);
	}
	// The town clock: on the hour, sleepers wake, places open and close, the stakes step
	// up at night and the rent falls due at dawn, even when nobody acts.
	const tick = R.nextTick(room);
	if (tick !== app.tickWake) {
		app.tickWake = tick;
		clearTimeout(app.tickHandle);
		if (tick) app.tickHandle = setTimeout(() => { app.tickWake = 0; publish(); }, Math.max(0, tick - Date.now()) + 50);
	}
	// Somebody has something to say to someone, or a train comes in.
	const ring = Jobs.nextWake(room);
	const trainAt = Math.min(...(room.town.trains || []).map((x) => x.arrive).filter((x) => x > Date.now()), Infinity);
	const wake = Math.min(ring || Infinity, trainAt, Story.nextWake(room) || Infinity, R.nextStop(room) || Infinity);
	if (wake !== app.ringWake) {
		app.ringWake = wake;
		clearTimeout(app.ringHandle);
		if (wake < Infinity) app.ringHandle = setTimeout(() => { app.ringWake = 0; publish(); }, Math.max(0, wake - Date.now()) + 50);
	}
	// Last call ends on its own if a table never deals its last hand.
	clearTimeout(app.lastCallHandle);
	const lc = room.lastCall || room.closing;
	if (lc) app.lastCallHandle = setTimeout(publish, Math.max(0, lc.at + R.LAST_CALL_MS - Date.now()) + 50);

	// No turn timers: only the dealers wait on a clock, between hands.
	for (const t of room.tables) {
		const ms = R.dealIn(room, t);
		const due = app.deals.get(t.id);
		// Sooner than it was (everyone at the wheel says Spin): the dealer moves up.
		if (due && (ms < 0 || Date.now() + ms < due.at - 100)) {
			clearTimeout(due.handle);
			app.deals.delete(t.id);
		}
		if (ms >= 0 && !app.deals.has(t.id)) {
			const handle = setTimeout(() => {
				app.deals.delete(t.id);
				if (R.dealIn(room, t) >= 0) hostDo(() => R.deal(room, t.id));
			}, ms);
			app.deals.set(t.id, { handle, at: Date.now() + ms });
		}
	}
}

// ---------- the side panel ----------

// The side panel's pieces live in the pause menu's tabs (fps-hud.js); the panel itself stays shut.
$('side').hidden = true;
$('panel-btn').hidden = true;

function syncMute() {
	const b = $('mute-btn');
	b.textContent = isMuted() ? '🔇' : '🔊';
	b.setAttribute('aria-pressed', String(isMuted()));
	b.title = isMuted() ? 'Sound off: click to turn it on' : 'Sound on: click to mute';
}
syncMute();
$('mute-btn').addEventListener('click', () => {
	setMuted(!isMuted());
	syncMute();
	play('chips');
});

// The host's block at the bottom of the side panel.
function setupHost() {
	$('host-box-panel').hidden = false;
	const sel = $('cut');
	for (const x of [0, 0.02, 0.05, 0.1, 0.15, 0.2]) sel.append(new Option(Math.round(x * 100) + '%', x));
	sel.value = String(app.room.bank.settings.garnish);
	sel.addEventListener('change', () => send({ t: 'garnish', value: Number(sel.value) }));
	const bc = $('bot-crime');
	for (const [v, t] of [['off', 'nobody'], ['victimless', 'other bots only (standard)'], ['everyone', 'anyone, you too']]) bc.append(new Option(t, v));
	bc.value = app.room.bank.settings.botCrime;
	bc.addEventListener('change', () => send({ t: 'botcrime', value: bc.value }));
	const tw = $('townies');
	for (const [v, t] of [[R.TOWNIES, 'they gamble their day\'s pay (standard)'], [0, 'they stay away: friends only']]) tw.append(new Option(t, v));
	tw.value = String(app.room.townies);
	tw.addEventListener('change', () => send({ t: 'townies', value: Number(tw.value) }));
	$('add-bot').addEventListener('click', () => hostDo(() => addBot($('bot-table').value || null)));
	$('remove-bots').addEventListener('click', () => hostDo(removeBots));
	$('end-night').addEventListener('click', () => {
		if (app.view.ended) send({ t: 'resume' });
		else if (confirm('End the game? The hands going on finish, then everyone sees the final standings.')) send({ t: 'end' });
	});
	$('skip-hour').addEventListener('click', () => send({ t: 'skip' }));
}

$('copy-link').addEventListener('click', async () => {
	try {
		await navigator.clipboard.writeText(inviteLink());
		toast('Invite link copied.');
	} catch {
		toast(inviteLink(), 8000);
	}
});

function renderHost(v) {
	if (app.mode !== 'host') return;
	const sel = $('bot-table');
	const keep = sel.value;
	sel.replaceChildren(new Option('Wherever it likes', ''), ...v.tables.map((t) => new Option(`${t.title} (${t.seated.length}/${t.max})`, t.id)));
	sel.value = [...sel.options].some((o) => o.value === keep) ? keep : '';
	$('remove-bots').disabled = !v.players.some((p) => p && p.bot);
	$('cut').value = String(v.bank.garnish);
	$('bot-crime').value = v.bank.botCrime || 'victimless';
	$('townies').value = String(v.townies ?? R.TOWNIES);
	const end = $('end-night');
	end.textContent = v.ended ? 'Keep playing' : v.lastCall ? 'The game is ending' : 'End the game';
	end.disabled = v.lastCall;
	$('skip-hour').disabled = v.ended || !!v.lastCall;
	$('end-note').textContent = v.ended
		? 'The game is over. Keep playing to open the town again.'
		: v.lastCall
			? 'Every table is playing its last hand.'
			: 'Every table plays one more hand, then everyone sees the final standings. Skip an hour moves the town clock on.';
}

// ---------- player ----------

function startJoining(name, code) {
	let joinError = '';
	const net = joinTable(code, {
		open() {
			net.send({ t: 'join', name, look: app.look });
		},
		message(msg) {
			if (msg.t === 'welcome') {
				app.mode = 'client';
				app.code = code;
				app.mySeat = msg.seat;
				enterRoom();
			} else if (msg.t === 'view' && app.mode === 'client') {
				render(msg.view);
			} else if (msg.t === 'pos' && app.mode === 'client') {
				app.posList = msg.p;
				if (app.fps) app.fps.positions(msg.p);
			} else if (msg.t === 'brawls' && app.mode === 'client') {
				if (app.fps) app.fps.brawls(msg.p);
			} else if (msg.t === 'error') {
				if (app.mode === 'client') toast(msg.text);
				else {
					joinError = msg.text;
					net.close();
					lobbyMsg(joinError);
				}
			}
		},
		closed(text) {
			if (app.mode === 'client') showOverlay(text);
			else lobbyMsg(joinError || text);
		},
	});
	app.net = net;
}

// ---------- actions from this page ----------

function send(msg) {
	if (app.mode === 'host') hostDo(() => R.request(app.room, app.mySeat, msg));
	else app.net.send(msg);
}

const ctx = () => ({
	isHost: app.mode === 'host',
	act: (move, amount, extra) => send({ t: 'game', table: app.view.at, move, amount, ...extra }),
	removeSeat: (i) => hostDo(() => R.removeSeat(app.room, i)),
});

$('leave-table').addEventListener('click', () => {
	const v = app.view;
	if (v.watching) send({ t: 'unwatch' });
	else if (v.table && v.table.leaving) send({ t: 'stay' });
	else send({ t: 'leave' });
});

// ---------- rendering ----------

// Up or down on the start stack, for the colour of a score.
const upDown = (v, p) => (p.score > v.startStack ? 'up' : p.score < v.startStack ? 'down' : '');
const nameOf = (v, i) => (v.players[i] ? v.players[i].name : 'Someone');

function render(v) {
	app.view = v;
	const t = v.ended ? null : v.table;
	$('table-view').hidden = !t;
	renderTopbar(v);
	renderBanner(v);
	if (t) renderTable(v);
	else {
		app.shownTable = null;
		document.title = 'Casino Night';
	}
	renderPeople(v);
	renderStandings(v);
	// Broke at a table: say once what to do.
	const broke = !!(v.bank && v.bank.me && v.bank.me.broke);
	if (broke && !app.wasBroke && t) toast("You're out of cash. Tab for your phone: see who's written, or take a loan (Bank).", 6000);
	app.wasBroke = broke;
	showFlips(v);
	showCrimes(v);
	showNews(v);
	sounds(v);
	renderFinal(v);
	renderHost(v);
	refit();
	if (app.fps) app.fps.render(v);
}

const floorHandlers = {
	sit: (id) => send({ t: 'sit', table: id }),
	pick(i) {
		app.challengeTo = i;
		renderPeople(app.view);
		const box = $('challenge-box');
		box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
		const inp = box.querySelector('input');
		if (inp) inp.focus();
	},
};

// Dirty chips: drawn grimy, with what's left to wash.
export function dirtyTag(n, cls = 'dirty-pill') {
	const t = el('span', cls);
	t.append(el('i', 'chip c-g grimy'), ` ${fmt(n)}`);
	t.title = 'Dirty money: bet it at a table, a won pot washes it';
	return t;
}

function renderTopbar(v) {
	const me = v.players[v.you];
	const dirty = me ? me.dirty : 0;
	$('my-cash').textContent = `💵 ${fmt(me ? me.stack - dirty : 0)}`;
	const d = $('my-dirty');
	d.hidden = !dirty;
	d.replaceChildren(el('i', 'chip c-g grimy'), ` Dirty ${fmt(dirty)}`);
	$('my-bank').textContent = `🏦 ${fmt(me ? me.banked : 0)}`;
	$('my-bank').hidden = !(me && me.banked);
	renderDebt(v);
	const leave = $('leave-table');
	const t = v.ended ? null : v.table;
	leave.hidden = !t;
	if (t) leave.textContent = v.watching ? '← Back to the floor' : t.leaving ? 'Stay seated' : '← Leave table';
	$('where').textContent = !t ? (v.ended ? 'The night is over' : 'On the floor') : v.watching ? `Watching ${t.title} from the rail` : t.leaving ? `${t.title} · you stand up after this hand` : `${t.title} · ${t.stakes}`;
}

// What you owe, always in sight while you owe anything. It shakes when it grows, and a win's cut
// floats off it as it goes to the lender.
function renderDebt(v) {
	const pill = $('my-debt');
	const me = v.players[v.you];
	const owes = me ? me.owes : 0;
	const was = app.owed ?? owes;
	app.owed = owes;
	pill.hidden = !owes;
	if (!owes) return;
	pill.replaceChildren(el('span', 'lbl', 'You owe'), el('b', '', fmt(owes)));
	if (owes === was) return;
	pill.classList.remove('grew', 'paid');
	void pill.offsetWidth; // restart the animation
	pill.classList.add(owes > was ? 'grew' : 'paid');
	const bit = el('span', 'debt-bit ' + (owes > was ? 'up' : 'down'), (owes > was ? '+' : '−') + fmt(Math.abs(owes - was)));
	pill.append(bit);
	if (owes > was) play('lose');
}
$('my-debt').addEventListener('click', () => app.fps && app.fps.phone('bank'));

// Last call, and coin-flip challenges for you or from you.
function renderBanner(v) {
	const box = $('banner');
	box.replaceChildren();
	if (v.lastCall) box.append(el('span', 'call', 'Last call: every table plays one more hand, then the night is over.'));
	for (const c of v.challenges) {
		const span = el('span', 'duel');
		if (c.to === v.you) {
			span.append(`${nameOf(v, c.from)} challenges you to a coin flip for ${fmt(c.stake)}. `);
			const yes = el('button', 'primary small', 'Accept');
			yes.addEventListener('click', () => send({ t: 'answer', id: c.id, yes: true }));
			const no = el('button', 'small', 'Decline');
			no.addEventListener('click', () => send({ t: 'answer', id: c.id, yes: false }));
			span.append(yes, ' ', no);
		} else {
			span.append(`You challenged ${nameOf(v, c.to)} to a coin flip for ${fmt(c.stake)}. Waiting… `);
			const no = el('button', 'small', 'Withdraw');
			no.addEventListener('click', () => send({ t: 'answer', id: c.id, yes: false }));
			span.append(no);
		}
		box.append(span);
	}
	box.hidden = !box.childElementCount;
}

function whereText(v, p) {
	if (p.dead) return 'dead';
	if (p.jailMs) return 'in jail';
	if (p.at) return 'at ' + v.tables.find((t) => t.id === p.at).title;
	if (p.watching) return 'watching ' + v.tables.find((t) => t.id === p.watching).title;
	if (p.asleep) return p.asleep === 'bench' ? 'asleep on a bench' : 'asleep in their room';
	if (p.playing) return 'up to something';
	if (p.place) return { street: 'on the street', casino: 'in the casino', bar: 'at the bar', bank: 'at the bank', police: 'at the police station', motel: "at Gus's", market: 'at the market', cardroom: 'in the card room', alley: 'in the Alley', square: 'in the square', park: 'in the park', station: 'at the station' }[p.place] || 'in town';
	return 'in town';
}

const canChallenge = (v) => !v.ended && !v.lastCall;

// The coin-flip form for the player you picked (from the list or the floor).
function renderPeople(v) {
	const box = $('challenge-box');
	const p = v.players[app.challengeTo];
	const open = canChallenge(v) && p && app.challengeTo !== v.you;
	// Keep the form as it is while you're typing a stake: bots redraw the screen all the time.
	const key = open ? String(app.challengeTo) : '';
	if (open && box.dataset.key === key && box.contains(document.activeElement)) return;
	box.dataset.key = key;
	box.replaceChildren();
	if (!open) return;
	const form = el('div', 'challenge');
	const me = v.players[v.you];
	const clean = me.stack - me.dirty; // dirty chips don't flip: only a pot washes them
	const stake = el('input', 'num');
	Object.assign(stake, { type: 'number', min: 1, max: clean, step: 10, id: 'flip-stake', inputMode: 'numeric' });
	stake.value = app.flipStake = Math.min(app.flipStake || 100, clean) || 1;
	stake.setAttribute('aria-label', 'Stake');
	stake.addEventListener('input', () => (app.flipStake = Math.max(1, Math.floor(Number(stake.value) || 1))));
	const go = el('button', 'primary small', `Flip ${p.name}`);
	go.disabled = clean < 1;
	go.addEventListener('click', () => {
		send({ t: 'challenge', to: app.challengeTo, stake: app.flipStake });
		app.challengeTo = -1;
		renderPeople(app.view);
	});
	const cancel = el('button', 'small', 'Cancel');
	cancel.addEventListener('click', () => {
		app.challengeTo = -1;
		renderPeople(app.view);
	});
	form.append(el('span', '', `Coin flip with ${p.name} for`), stake, go, cancel);
	form.append(el('small', 'hint', 'If they accept, the coin flips at once: the winner takes both stakes.'));
	box.append(form);
}

// Everyone in the room, best night first: where they are, their money, how they're doing, and a
// Flip button. (Who's here and the standings used to be two boxes.)
function renderStandings(v) {
	const list = $('standings');
	list.replaceChildren();
	// Rows keep the Flip button's place empty when it isn't there, so every number lines up.
	const flippable = (p) => p.seat !== v.you && canChallenge(v) && v.players[p.seat] && v.players[p.seat].connected && !p.dead;
	const anyFlip = v.standings.some(flippable);
	for (const p of v.standings) {
		const i = p.seat;
		const pl = v.players[i];
		if (!pl) continue;
		const li = el('li', i === v.you ? 'me' : '');
		const nameBox = el('span', 'who');
		nameBox.append(el('span', 'nm', p.name + (i === v.you ? ' (you)' : '') + (pl.connected ? '' : ' · away')));
		if (i === v.leader) nameBox.append(el('small', 'badge lead', 'chip leader'));
		if (p.owes) nameBox.append(el('small', 'badge debt', `owes ${fmt(p.owes)}`));
		const line = el('small', 'line', `${whereText(v, pl)}${!p.dead && p.stack === 0 && !p.banked && !pl.jailMs ? ' · broke' : ''} · 💵 ${fmt(p.stack - p.dirty)}`);
		if (p.banked) line.append(' ', el('span', 'banked', `🏦 ${fmt(p.banked)}`));
		if (p.dirty) line.append(' ', dirtyTag(p.dirty, 'dirty-tag'));
		const right = el('span', 'right');
		right.append(el('span', 'net ' + upDown(v, p), fmt(p.score)));
		if (anyFlip) {
			const slot = el('span', 'flip-slot');
			if (flippable(p)) {
				const b = el('button', 'small', 'Flip');
				b.title = `Challenge ${p.name} to a coin flip`;
				b.addEventListener('click', () => floorHandlers.pick(i));
				slot.append(b);
			}
			right.append(slot);
		}
		li.append(avatar(pl, pl.connected && !p.dead ? 'still' : 'nap', 'list' + i), nameBox, line, right);
		list.append(li);
	}
	$('records').textContent = records(v).join(' · ');
}


function records(v) {
	const out = [];
	const { biggestPot: pot, hotStreak: hot } = v.stats;
	if (pot) out.push(`Biggest pot: ${fmt(pot.amount)} to ${pot.name} (${pot.game})`);
	if (hot) out.push(`Hottest dice: ${hot.name}, ${hot.n > 1 ? `${hot.n} wins in a row` : '1 win'}`);
	return out;
}

// ---------- the table ----------

function renderTable(v) {
	const t = v.table;
	const sc = SCREENS[v.game];
	if (t.id !== app.shownTable) {
		app.shownTable = t.id;
		for (const x of Object.values(SCREENS)) {
			x.reset();
			$(x.table).hidden = x.table !== sc.table;
		}
		document.title = t.title + ' · Casino Night';
	}
	startCards();
	sc.render(v, ctx());
	endCards();
	for (const x of Object.values(SCREENS)) if (x.deal !== sc.deal) $(x.deal).replaceChildren();
	renderDealer(v, $(sc.deal));
	renderHustle(v, send);
	renderRail(v);
}

// The dealer, an intern behind the table, deals on their own. Between hands they say when the next one comes.
const DEALER = 'raccoon';
function renderDealer(v, box) {
	const t = v.table;
	if (!box.querySelector('.spr')) {
		const who = intern(DEALER);
		who.classList.add('dealer-sprite');
		box.replaceChildren(who, el('small', 'deal-note'));
		box.title = 'The dealer deals every hand by themselves.';
	}
	const note = box.querySelector('.deal-note');
	const key = `${t.id}:${v.handNo ?? v.roundNo}`;
	const left = app.nextDeal ? app.nextDeal.at - Date.now() : Infinity;
	if (t.live || t.dealIn < 0) app.nextDeal = null;
	else if (!app.nextDeal || app.nextDeal.key !== key || t.dealIn < left - 1500) app.nextDeal = { key, at: Date.now() + t.dealIn };
	const players = t.seated.length;
	let text = 'Dealer';
	if (v.lastCall && t.last !== 'one' && !t.live) text = 'Last call: this table is done.';
	else if (t.live) text = t.nextStepMs && t.nextStepMs <= 5 * 60000 ? `Stakes go up in ${Math.max(1, Math.ceil(t.nextStepMs / 60000))} min` : 'Dealer';
	else if (app.nextDeal) text = `${v.game === 'roulette' ? 'The wheel spins' : t.bank ? 'Cards' : `Next ${v.game === 'dice' ? 'round' : 'hand'}`} in ${Math.max(1, Math.ceil((app.nextDeal.at - Date.now()) / 1000))} s`;
	else if (t.bank) text = 'Place your bets';
	else if (players < 2) text = 'Waiting for a second player';
	else text = 'Waiting for players with chips';
	note.textContent = text;
}
// The countdown ticks between redraws.
setInterval(() => {
	if (app.view && app.view.table && app.nextDeal) {
		const sc = SCREENS[app.view.game];
		if (sc) renderDealer(app.view, $(sc.deal));
	}
}, 500);

function renderRail(v) {
	const t = v.table;
	const parts = [];
	if (t.watchers.length) parts.push(`On the rail: ${t.watchers.map((i) => nameOf(v, i)).join(', ')}`);
	const leaving = t.leavingAll.filter((i) => i !== v.you).map((i) => nameOf(v, i));
	if (leaving.length) parts.push(`${leaving.join(', ')} ${leaving.length > 1 ? 'stand' : 'stands'} up after this hand`);
	const line = $('rail-line');
	line.replaceChildren(parts.join(' · '));
	if (v.watching && t.seated.length < t.max && !v.lastCall) {
		const sit = el('button', 'primary small', 'Sit down');
		sit.addEventListener('click', () => send({ t: 'sit', table: t.id }));
		line.append(' ', sit);
	}
}

// The end of the night: everyone is back on the floor, with the final standings over it.
function renderFinal(v) {
	if (!v.ended) app.finalSeen = false;
	$('final').hidden = !v.ended || app.finalSeen;
	if (!v.ended) return;
	frontPage(v);
	const list = $('final-standings');
	list.replaceChildren();
	for (const p of v.standings) {
		const li = el('li', p.seat === v.you ? 'me' : '');
		li.append(el('span', 'who', p.name), el('span', 'net ' + upDown(v, p), fmt(p.score)));
		list.append(li);
	}
	const top = v.standings[0];
	const recs = records(v);
	if (v.shot) recs.unshift(`${v.shot.byName} shot ${v.shot.onName} and heads the family. The rest are in order of clean money.`);
	else if (top && top.score > 0) recs.unshift(`${top.name} ends the night on top with ${fmt(top.score)}`);
	$('final-records').replaceChildren(...recs.map((t) => el('li', '', t)));
	const actions = $('final-actions');
	actions.replaceChildren();
	const look = el('button', '', 'Look at the floor');
	look.addEventListener('click', () => {
		app.finalSeen = true;
		$('final').hidden = true;
	});
	if (app.mode === 'host') {
		const back = el('button', 'primary', 'Keep playing');
		back.addEventListener('click', () => send({ t: 'resume' }));
		actions.append(back, ' ', look);
	} else actions.append(el('p', 'hint', 'Thanks for playing. The host can reopen the tables.'), look);
}

// A shot ended the night: the final standings are the front page of the morning paper.
function frontPage(v) {
	const paper = $('final-paper');
	$('final-panel').classList.toggle('paper', !!v.shot);
	paper.hidden = !v.shot;
	$('final-h').textContent = v.shot ? 'Final standings' : 'The night is over';
	if (!v.shot) return;
	const { byName, onName } = v.shot;
	const rich = v.standings.filter((p) => p.seat !== v.shot.by && p.score > 0)[0];
	const mast = el('div', 'masthead');
	mast.append(el('small', '', 'Morning edition · one chip'), el('b', '', 'The Casino Night Gazette'), el('small', '', new Date(v.shot.at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })));
	const pic = el('div', 'paper-pic');
	const shooter = v.players[v.shot.by];
	const dead = v.players[v.shot.on];
	if (shooter) pic.append(avatar(shooter, 'still', 'paper-a'));
	if (dead) {
		const d = avatar(dead, 'nap', 'paper-b');
		d.classList.add('down');
		pic.append(d);
	}
	const story = el('p', 'story', `${onName} was found dead this morning. Nobody saw a thing, and everybody knows: ${byName} sits at the head of the table now, and the rest of the family has come to pay its respects.${rich ? ` ${rich.name} brought the most to show for it, ${fmt(rich.score)} in clean money. It did not help.` : ''} "We never lift a hand against family," said a woman at the market, and went back to her shelves.`);
	paper.replaceChildren(mast, el('h3', 'headline', 'A NEW HEAD OF THE FAMILY'), el('p', 'subhead', `${byName} shoots ${onName}, and takes the chair`), pic, story);
}

// A coin flip you were in: a coin spins over the screen, then says who won. Each flip shows once.
function showFlips(v) {
	const seen = (app.flipsSeen = app.flipsSeen || new Set());
	const fresh = v.flips.filter((f) => !seen.has(f.id));
	v.flips.forEach((f) => seen.add(f.id));
	if (!app.flipsReady) {
		app.flipsReady = true; // flips from before this page opened don't replay
		return;
	}
	const f = fresh[fresh.length - 1];
	if (!f) return;
	const won = f.winner === v.you;
	const other = nameOf(v, f.a === v.you ? f.b : f.a);
	const coin = $('coin');
	coin.replaceChildren(el('div', 'coin'), el('p', '', won ? `You win ${fmt(f.stake)} from ${other}!` : `${other} wins your ${fmt(f.stake)}.`));
	coin.className = 'coin-flip ' + (won ? 'won' : 'lost');
	coin.hidden = false;
	play('coin');
	setTimeout(() => play(won ? 'win' : 'lose'), 900);
	clearTimeout(app.coinHandle);
	app.coinHandle = setTimeout(() => (coin.hidden = true), 3200);
}

// Sounds from what changed since the last view: bets go in, dice roll, a pot you won.
// Floor-wide news: a cheat caught, a bounty collected, your wallet lighter. Each shows once.
function showNews(v) {
	const items = v.news || [];
	const seen = app.newsSeen || (app.newsSeen = new Set());
	const fresh = items.filter((n) => !seen.has(n.id));
	items.forEach((n) => seen.add(n.id));
	if (!app.newsReady) return void (app.newsReady = true); // news from before this page opened stays quiet
	for (const n of fresh) {
		const who = n.seat === v.you ? 'You' : n.seat === -1 ? 'Someone' : nameOf(v, n.seat);
		if (n.kind === 'cheat') {
			const how = n.card === 'loaded' ? 'with loaded dice' : 'with an ace up the sleeve';
			toast(n.seat === v.you ? `🚨 Caught cheating ${how}! ${B.duration(n.ms)} in jail.` : `🚨 Caught cheating! ${who} ${how} at ${n.table}, off to jail.`, 6000);
			play('siren');
		} else if (n.kind === 'bounty') {
			const on = n.on === v.you ? 'you' : nameOf(v, n.on);
			toast(`🎯 ${who} ${n.seat === v.you ? 'collect' : 'collects'} the ${fmt(n.amount)} bounty on ${on}!`, 6000);
			play('chips');
		} else if (n.kind === 'picked') {
			toast(`👛 Your wallet feels lighter: ${fmt(n.amount)} gone.${n.colour ? ` A goon in ${n.colour} picked your pocket: catch it on its way back and press E.` : ' Someone picked your pocket.'}`, 7000);
			play('lose');
		} else if (n.kind === 'goonChained') {
			if (n.on === v.you) toast(`⛓ Your wallet is chained: a goon in ${n.colour} comes away with nothing and goes to jail.`, 7000);
			else toast(`⛓ ${nameOf(v, n.on)}'s wallet was chained: your goon is in jail. Bail it at the police desk, or wait.`, 7000);
			play('siren');
		} else if (n.kind === 'goonBeaten') {
			const many = n.n > 1;
			if (n.on === v.you) toast(n.guard ? `🛡 Your ${n.guard} beats ${many ? `${n.n} goons` : 'a goon'} in ${n.colour}: jail for ${many ? 'them' : 'it'}, and your money's where it was.` : `🥊 You beat ${many ? `${n.n} goons` : `the ${n.animal || 'goon'}`} in ${n.colour}: jail for ${many ? 'them' : 'it'}, and your money's where it was.${n.xp ? ` +${n.xp} XP.` : ''}`, 6000);
			else toast(`🥊 ${nameOf(v, n.on)}${n.guard ? "'s bodyguard" : ''} beat up ${many ? `${n.n} of your goons: they're` : `your ${n.animal || 'goon'}: it's`} in jail. Bail at the police desk, or wait.`, 7000);
			play(n.on === v.you ? 'chips' : 'siren');
			if (n.on === v.you && n.levelUp) mugshot(v.players[v.you], n.levelUp);
		} else if (n.kind === 'goonCop') {
			const who2 = n.n > 1 ? `${n.n} goons` : `the ${n.animal || 'goon'}`;
			if (n.on === v.you) toast(`👮 The cop saw it: ${who2} in ${n.colour} ${n.n > 1 ? 'go' : 'goes'} to jail, and your money's where it was.`, 6000);
			else toast(`👮 The cop saw your ${n.n > 1 ? 'goons' : n.animal || 'goon'} at ${nameOf(v, n.on)}: in jail. Bail at the police desk, or wait.`, 7000);
			play('siren');
		} else if (n.kind === 'goonLost') {
			const many = n.n > 1;
			const goon = n.animal || 'goon';
			if (n.on === v.you) toast(`${n.law ? '👮 Safe with the law: ' : '🏃 You got away: '}${many ? `the goons in ${n.colour} go` : `the ${goon} in ${n.colour} goes`} home with nothing.`, 6000);
			else toast(n.waited ? `🚪 ${nameOf(v, n.on)} never came out: your ${many ? 'goons are' : `${goon} is`} coming home with nothing.` : `🏃 ${nameOf(v, n.on)} ${n.law ? 'ran to the law' : 'got away'}: your ${many ? 'goons are' : `${goon} is`} coming home with nothing.`, 6000);
		} else if (n.kind === 'goonCaught') {
			if (n.boss === v.you) toast(`🚨 Your goon is caught at a ${n.crime.toLowerCase()}: it's in jail. Bail it at the police desk, or wait.`, 7000);
			else toast(`🚨 A goon in ${n.colour} tried a ${n.crime.toLowerCase()} on you and got caught.`, 6000);
			play('siren');
		} else if (n.kind === 'goonGot') {
			if (n.boss === v.you) toast(`🦝 Your goon got ${fmt(n.amount)} off ${nameOf(v, n.on)} (${n.crime.toLowerCase()}). It's on its way back: anyone could tackle it.`, 6000);
			play('chips');
		} else if (n.kind === 'tackle') {
			if (n.seat === v.you) toast(`💪 You tackle the goon: ${fmt(n.amount)} goes back to whoever it came from.`, 6000);
			else if (n.boss === v.you) toast(`💪 ${who} tackles your goon on its way back: the loot goes back, and the goon to jail.`, 7000);
			else if ((n.victims || []).includes(v.you)) toast(`💪 ${who} tackles the goon in ${n.colour}: your ${fmt(n.amount)} is back.`, 6000);
			else toast(`💪 ${who} tackles a goon in ${n.colour}.`, 4000);
			play(n.seat === v.you || (n.victims || []).includes(v.you) ? 'chips' : 'siren');
		} else if (n.kind === 'cracked') {
			toast(`🧰 Someone cracked your lockbox at Gus's: ${fmt(n.amount)} gone.`, 7000);
			play('lose');
		} else if (n.kind === 'crackCaught') {
			toast(`🧰 ${who} gets caught at your lockbox: off to jail, and your money's still there.`, 6000);
		} else if (n.kind === 'house') {
			const r = n.result;
			const how = r.pick != null ? ['👑', '⚓', '♥', '♦', '♣', '♠'][r.pick] + ' · ' + r.dice.map((d) => ['👑', '⚓', '♥', '♦', '♣', '♠'][d]).join(' ') : `Punto ${r.pt} · banco ${r.bt}`;
			if (r.seat === v.you) toast(`${how} · ${r.mult > 0 ? `you win ${fmt(r.paid)}${r.short ? `, and you're owed ${fmt(r.short * 2)}: the bank ran dry` : ''}` : r.mult < 0 ? 'a push: your bet comes back' : `you lose ${fmt(r.amount)}`}`, 4000);
			else toast(`🎲 ${r.name} at your ${n.title}: ${how} · ${r.mult > 0 ? `the bank pays ${fmt(r.paid)}` : r.mult < 0 ? 'push' : `the bank takes ${fmt(r.amount)}`}`, 3500);
			play(r.mult > 0 === (r.seat === v.you) ? 'chips' : 'lose');
		} else if (n.kind === 'stiffed') {
			if (n.seat === v.you) toast(`💸 Your bank ran dry: you owe ${nameOf(v, n.on)} ${fmt(n.amount)}. No new game until it's paid.`, 8000);
			else if (n.on !== v.you) toast(`💸 ${nameOf(v, n.seat)}'s bank ran dry and stiffed ${nameOf(v, n.on)}.`, 5000);
		} else if (n.kind === 'raid') {
			toast(n.seat === v.you ? `🚨 The cop raids your ${n.title}: ${fmt(n.amount)} seized, and you go to jail.` : `🚨 The cop raids ${who}'s ${n.title}: ${fmt(n.amount)} seized.`, 7000);
			play('siren');
		} else if (n.kind === 'robbed') {
			const goon = n.colour ? `A goon in ${n.colour}` : who;
			if (n.on === v.you) toast(`🔫 ${goon} holds you up and takes ${fmt(n.amount)}! Money in the bank is safe. Tackle it on its way back (E).`, 7000);
			else toast(`🔫 ${goon} holds up ${nameOf(v, n.on)}. Tackle it on its way back (E).`, 5000);
			play('lose');
		} else if (n.kind === 'potRobbed') {
			toast(`💰 Pot robbed at ${n.table}! ${n.colour ? `A goon in ${n.colour}` : 'Someone'} grabs the ${fmt(n.amount)} before anyone can collect. Tackle it on its way back (E).`, 7000);
			play('siren');
		} else if (n.kind === 'washed') {
			washPop(n.amount);
		} else if (n.kind === 'paid') {
			play('chips');
		} else if (n.kind === 'gunSold') {
			toast('🔫 Word goes round: the barman sold a gun tonight. Nobody will say to whom.', 10000);
			play('siren');
		} else if (n.kind === 'gunMiss') {
			toast(n.seat === v.you ? '🔫 You missed, and the whole town heard. Walt sells another bullet for 200.' : `🔫 A shot rings out ${n.place && Town.PLACES[n.place] ? `at the ${Town.shortName(n.place)}` : 'on the street'}. ${who} missed, with the barman's gun.`, 9000);
			if (n.seat !== v.you) play('shot');
		} else if (n.kind === 'pistol') {
			play('shot');
		} else if (n.kind === 'pistolCaught') {
			toast(n.seat === v.you ? `🚨 Caught with the pistol in your hand: a minute in a cell, and the cop keeps your ${n.bullets} bullet${n.bullets === 1 ? '' : 's'}.` : `🚨 The cop catches ${who} with a pistol in hand.`, 7000);
			play('siren');
		} else if (n.kind === 'beat') {
			// The story: the arrow goes where the message says.
			if (n.point && app.fps) app.fps.point(n.point);
		} else if (n.kind === 'shot') {
			play('shot');
		}
	}
}

function sounds(v) {
	const was = app.heard || {};
	const t = v.ended ? null : v.table;
	const now = { table: t && t.id, pot: t ? t.pot : 0, hand: v.handNo ?? v.roundNo, rolls: v.round && v.round.rolls ? v.round.rolls.length : 0, stack: v.players[v.you] ? v.players[v.you].stack : 0, live: t && t.live };
	app.heard = now;
	if (!t || was.table !== now.table) return;
	if (now.hand !== was.hand && now.live) play('deal');
	else if (now.rolls > (was.rolls || 0) && now.hand === was.hand) play('dice');
	else if (now.pot > was.pot && now.hand === was.hand) play('chips');
	if (was.live && !now.live && now.stack > was.stack) setTimeout(() => play('win'), 300);
}

// For test/look.js: draw a made-up view as if the host sent it.
export function preview(v) {
	$('lobby').hidden = true;
	$('game').hidden = false;
	render(v);
}

function showOverlay(text) {
	$('overlay-text').textContent = text;
	$('overlay').hidden = false;
}

