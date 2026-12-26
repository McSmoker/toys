// The phone: Tab raises it over the first-person view (the mouse works on it, W A S D still walk,
// the view dims), Tab again puts it down. The apps: Messages (the jobs and the
// story come here), Bank, You and Map from the start; Home opens with your room at Gus's, and Gang, Court
// and Gamble show a "?" until the town opens them (room.js unlock).
// When it's down, news peeks out of the corner. Everything here only sends the same messages a
// counter or a menu would; the host checks them.
import { el, fmt } from './ui.js';
import * as Town from './town.js';
import { play } from './sound.js';
import { GOON_LOOKS, LOOKS, LOOK_NAMES, intern, person } from './sprites.js';

// Icons: 24×24 strokes.
const ICONS = {
	bank: '<path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>',
	messages: '<path d="M4 5h16v11H9l-5 4z"/>',
	you: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
	map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>',
	gang: '<path d="M3 9c3-2 15-2 18 0 0 5-3 8-6 8-1.5 0-2-2-3-2s-1.5 2-3 2c-3 0-6-3-6-8z"/><circle cx="8.5" cy="11" r="1.4"/><circle cx="15.5" cy="11" r="1.4"/>',
	court: '<path d="M13 4l7 7M10 7l7 7M11.5 5.5l-4 4M16.5 10.5l-4 4M9.5 11.5L3 18M3 21h11"/>',
	gamble: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
	locked: '<path d="M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7V15M12 18.5h.01"/>',
	camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10H3V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>',
	flip: '<path d="M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5"/>',
	back: '<path d="M15 5l-7 7 7 7"/>',
	home: '<path d="M3 11l9-7 9 7M5 9.5V20h14V9.5M10 20v-6h4v6"/>',
	ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
	dirty: '<path d="M14 18H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2"/><circle cx="12" cy="12" r="2.5"/><path d="M17 18v2.5a1.5 1.5 0 0 0 3 0V18"/>',
};
export function icon(name, cls = 'ic') {
	const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	s.setAttribute('viewBox', '0 0 24 24');
	s.setAttribute('class', cls);
	s.setAttribute('aria-hidden', 'true');
	s.innerHTML = ICONS[name];
	return s;
}

export const APPS = [
	{ id: 'ticket', title: 'Ticket', color: '#ef5a48', train: true },
	{ id: 'messages', title: 'Messages', color: '#e8b64c' },
	{ id: 'home', title: 'Home', color: '#c9a3ff', lock: 'home' },
	{ id: 'bank', title: 'Bank', color: '#8fd4ad' },
	{ id: 'you', title: 'You', color: '#f3ece0' },
	{ id: 'map', title: 'Map', color: '#e0c98a' },
	{ id: 'camera', title: 'Camera', color: '#d8d2ea' },
	{ id: 'gang', title: 'Gang', color: '#b49be6', lock: 'gang' },
	{ id: 'court', title: 'Court', color: '#ff9b8f', lock: 'court' },
	{ id: 'gamble', title: 'Gamble', color: '#6fcfd8', lock: 'gamble' },
];
const LOCK_HINTS = {
	home: 'one opens with a room of your own',
	gang: 'one when somebody comes to work for you',
	court: 'one the first time you or a goon sees a cell',
	gamble: "one when you hold a street table's bank in clean money",
};

const btn = (text, cls, onClick, disabled = false) => {
	const b = el('button', cls, text);
	b.type = 'button';
	b.disabled = !!disabled;
	b.addEventListener('click', onClick);
	return b;
};
const pct = (x) => `${Math.round(x * 100)}%`;
const mmss = (ms) => {
	const s = Math.max(0, Math.ceil(ms / 1000));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const num = (value, min, max, step = 1, label = '') => {
	const i = Object.assign(el('input', 'num'), { type: 'number', min, max, step, value, inputMode: 'numeric' });
	if (label) i.setAttribute('aria-label', label);
	return i;
};
const card = (cls = '') => el('div', 'pc ' + cls);
const row = (...kids) => {
	const r = el('div', 'pr');
	r.append(...kids);
	return r;
};
const stat = (label, value, cls = '') => {
	const s = el('div', 'pstat ' + cls);
	s.append(el('b', '', value), el('small', '', label));
	return s;
};
const head = (text) => el('h4', 'ph-h', text);
const note = (text) => el('p', 'pn', text);

export function makePhone({ send, setTarget, where, hours, ghost, camera = null, code = () => '' }) {


	const root = el('div', 'phone');
	root.hidden = true;
	const frame = el('div', 'ph-frame');
	const bar = el('div', 'ph-bar');
	const body = el('div', 'ph-body');
	frame.append(bar, body);
	root.append(frame);
	const peek = el('div', 'ph-peek');
	peek.hidden = true;
	document.body.append(root, peek);

	// Size: a share of the screen's height (so it's the same on 1080p and 1440p), times the
	// small / medium / large setting. The frame is laid out at 640 px tall and zoomed.
	const SIZES = { small: 0.5, medium: 0.62, large: 0.78 };
	const SIZE_KEY = 'casinonight-phone-size';
	let size = 'medium';
	try {
		size = SIZES[localStorage.getItem(SIZE_KEY)] ? localStorage.getItem(SIZE_KEY) : 'medium';
	} catch {}
	function fit() {
		const z = Math.max(0.6, Math.min((innerHeight * SIZES[size]) / 640, (innerHeight * 0.94) / 640, (innerWidth * 0.45) / 320));
		root.style.zoom = String(z);
		peek.style.zoom = String(z);
		// One HUD scale (A Day's Work): the screen's height over 1080, times the same size setting
		// (Medium is 1). The card panel, the top line, the table line, the books, the windows and the
		// toasts all zoom by it (css/fps.css).
		const hud = Math.max(0.7, Math.min(2.4, (innerHeight / 1080) * (SIZES[size] / SIZES.medium)));
		document.documentElement.style.setProperty('--hud', hud.toFixed(3));
	}
	fit();
	addEventListener('resize', fit);

	let view = null;
	let viewAt = Date.now(); // when the view arrived: the timers count down from there
	let ticketPeeked = false;

	const left = (ms) => mmss(ms - (Date.now() - viewAt));
	let app = null; // null: the home screen
	let sub = null; // a screen inside an app
	let up = false;
	const form = { amount: 100, rate: 20, daily: 2, garnish: 25, pay: 50, game: 'crown', bank: 250, limit: 40, dirty: false, top: 100, bountyOn: -1, bounty: 0 };
	let placing = false; // the Gamble app's ghost table is out

	// ---- up and down ----
	// The clock and the timers run between views: redraw once a second while the phone is up,
	// unless someone is typing a number.
	let ticker = null;
	function show(on, which) {
		up = !!on;
		clearInterval(ticker);
		ticker = up
			? setInterval(() => {
					const a = document.activeElement;
					if (a && root.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'SELECT')) return;
					draw();
				}, 1000)
			: null;
		root.hidden = !up;
		document.body.classList.toggle('phone-up', up);
		if (which !== undefined) open(which);
		if (up) peek.hidden = true;
		if (!up && placing) stopPlacing();
		if (up) draw();
	}
	function open(id) {
		const a = APPS.find((x) => x.id === id);
		app = a && (!a.lock || unlocked(a.lock)) ? id : null;
		sub = null;
		if (app === 'messages') seenNews = newsIds();
		draw();
	}
	const unlocked = (k) => (k === 'home' ? !!(view && view.home && view.home.me) : !!(view && view.town && view.town.me && view.town.me.unlocked && view.town.me.unlocked[k]));

	// ---- news: badges, and a peek when the phone is down ----
	let seenNews = null;
	const dismissed = new Set(); // news you've opened or waved away, on this phone
	let peekSeen = null;
	const newsIds = () => new Set((view && view.news ? view.news : []).map((n) => n.id));
	const nameOf = (i) => (view.players[i] ? view.players[i].name.replace(/^Bot /, '') : 'Someone');
	function newsLine(n) {
		const you = view.you;
		const who = n.seat === you ? 'You' : n.seat === -1 ? 'Someone' : nameOf(n.seat);
		switch (n.kind) {
			case 'unlock':
				return { app: n.apps[0], text: `New on your phone: ${n.apps.map((a) => APPS.find((x) => x.id === a).title).join(', ')}.` };
			case 'taken':
				return { app: 'bank', text: `${nameOf(n.seat)} took your loan of ${fmt(n.amount)}. They owe you ${fmt(n.owed)}.` };
			case 'paid':
				return { app: 'bank', text: `${nameOf(n.seat)} paid off their ${n.what} to you.` };
			case 'bounty':
				return { app: 'court', text: `${who} ${n.seat === you ? 'collect' : 'collects'} the ${fmt(n.amount)} bounty on ${n.on === you ? 'you' : nameOf(n.on)}.` };
			case 'goonCaught':
				return n.boss === you ? { app: 'gang', text: `Your goon got caught${n.job ? ` on ${n.job}` : n.on != null && n.on >= 0 ? ` going after ${nameOf(n.on)}` : n.table ? ` at ${n.table}` : ''}. It's in jail: bail it at the police desk.` } : null;
			case 'goonBeaten':
				return n.boss === you ? { app: 'gang', text: `${nameOf(n.on)}${n.guard ? "'s bodyguard" : ''} beat up ${n.n > 1 ? `${n.n} of your goons. They're` : `your ${n.animal || 'goon'}. It's`} in jail: bail at the police desk.` } : null;
			case 'goonCop':
				return n.boss === you ? { app: 'gang', text: `The cop caught ${n.n > 1 ? `${n.n} of your goons` : `your ${n.animal || 'goon'}`} robbing ${nameOf(n.on)}. In jail: bail at the police desk.` } : null;
			case 'goonLost':
				return n.boss === you && n.waited ? { app: 'gang', text: `${nameOf(n.on)} never came out. Your ${n.n > 1 ? 'goons gave' : `${n.animal || 'goon'} gave`} up waiting.` } : null;
			case 'goonGot':
				return n.boss === you ? { app: 'gang', text: n.on != null && n.on >= 0 ? `Your goon got ${fmt(n.amount)} off ${nameOf(n.on)}. On its way back.` : `Your goon pulled off "${n.crime}": ${fmt(n.amount)}. On its way back.` } : null;
			case 'stiffed':
				return n.seat === you ? { app: 'gamble', text: `Your bank ran dry: you owe ${nameOf(n.on)} ${fmt(n.amount)}.` } : null;
			case 'movedOn':
				return { app: null, text: 'The cop moved you on from the park.' };
			case 'lockedOut':
				return n.seat === you ? { app: 'home', text: `Gus locked you out of room ${n.n} at dawn: no bed, no lockbox. Pay today's rent to get back in.` } : null;
			case 'gunSold':
				return { app: null, text: 'The barman sold a gun. Nobody will say to whom.' };
			default:
				return null;
		}
	}
	function notify(v) {
		const items = (v.news || []).filter((n) => n.only || ['bounty', 'gunSold'].includes(n.kind));
		if (!peekSeen) {
			peekSeen = new Set(items.map((n) => n.id));
			seenNews = new Set(peekSeen);
			return;
		}
		const fresh = items.filter((n) => !peekSeen.has(n.id));
		fresh.forEach((n) => peekSeen.add(n.id));
		const line = fresh.map(newsLine).filter(Boolean).pop();
		if (!line || up) return;
		peek.replaceChildren(icon('messages'), el('span', '', line.text), el('small', '', 'Tab to answer'));
		peek.hidden = false;
		peek.dataset.app = line.app || '';
		clearTimeout(peek.timer);
		peek.timer = setTimeout(() => (peek.hidden = true), 9000);
	}
	const badgeOf = (id) => {
		if (!view) return 0;
		if (id === 'messages') return allThreads().reduce((n, [key, , msgs]) => n + unread(key, msgs), 0) + (view.news || []).filter((n) => newsLine(n) && seenNews && !seenNews.has(n.id)).length;
		if (id === 'court') return (view.gang ? view.gang.mine.filter((g) => g.state === 'jail').length : 0) + (view.court && view.court.bail ? 1 : 0);
		if (id === 'gang') return view.gang ? view.gang.mine.filter((g) => g.state === 'idle').length : 0;
		return 0;
	};

	// ---- drawing ----
	function render(v) {
		view = v;
		viewAt = Date.now();
		notify(v);
		hear();
		buzz(v);
		if (v.home && v.home.aboard && !ticketPeeked && !up) {
			ticketPeeked = true;
			peek.replaceChildren(icon('ticket'), el('span', '', v.home.departed ? 'On the next train into town. Your ticket is on your phone.' : 'Your ticket: pick your look on your phone.'), el('small', '', 'Tab'));
			peek.hidden = false;
			peek.dataset.app = 'ticket';
			clearTimeout(peek.timer);
			peek.timer = setTimeout(() => (peek.hidden = true), 15000);
		}
		if (v.home && !v.home.aboard && app === 'ticket') open(null);
		if (placing) placeCheck();
		if (!up) return;
		// Don't redraw under someone typing a number.
		const a = document.activeElement;
		if (a && root.contains(a) && a.tagName === 'INPUT' && !a.dataset.chat) return;
		draw();
	}
	// The mouse is down on the phone: a redraw now would take the button away before the click lands.
	let pressed = false;
	root.addEventListener('pointerdown', () => (pressed = true), true);
	for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => (pressed = false), true);
	function draw() {
		if (!view || !up || pressed) return;
		const h = hours();
		const top = el('span', 'ph-time', Town.hhmm(h));
		const kids = [];
		if (app) {
			const back = btn('', 'ph-back', () => (sub ? ((sub = null), draw()) : open(null)));
			back.append(icon('back'));
			back.setAttribute('aria-label', 'Back');
			kids.push(back, el('span', 'ph-title', APPS.find((x) => x.id === app).title));
		} else kids.push(el('span', 'ph-title', ''));
		kids.push(top);
		bar.replaceChildren(...kids);
		const scroll = body.scrollTop;
		// Writing to someone: a redraw keeps the line, and the cursor in it.
		const was = document.activeElement;
		const typing = was && root.contains(was) && was.dataset.chat ? { key: was.dataset.chat, from: was.selectionStart, to: was.selectionEnd } : null;
		body.replaceChildren(...(app ? DRAW[app]() : home()));
		body.className = 'ph-body' + (app ? ' in-app' : ' home');
		body.scrollTop = scroll;
		const line = typing && [...body.querySelectorAll('input')].find((i) => i.dataset.chat === typing.key);
		if (line) {
			line.focus({ preventScroll: true });
			line.setSelectionRange(typing.from, typing.to);
		}
	}

	function home() {
		const h = hours();
		const T = view.town;
		const clock = el('div', 'ph-clock', Town.hhmm(h));
		const casino = T.open.casino ? `casino open till ${Town.hhmm(Town.PLACES.casino.open[1])}` : `the casino opens at ${Town.opensAt('casino')}`;
		const subline = el('div', 'ph-sub', `${Town.clockText(h).split(' · ')[0]} · ${casino}`);
		const grid = el('div', 'ph-grid');
		const out = [clock, subline];
		for (const a of APPS) {
			if (a.train && !(view.home && view.home.aboard)) continue;
			if (a.id === 'camera' && !camera) continue;
			const locked = a.lock && !unlocked(a.lock);
			const b = el('button', 'ph-app' + (locked ? ' locked' : ''));
			b.type = 'button';
			const tile = el('span', 'tile');
			tile.style.background = locked ? '' : a.color;
			tile.append(icon(locked ? 'locked' : a.id));
			const n = locked ? 0 : badgeOf(a.id);
			if (n) tile.append(el('span', 'badge', String(n)));
			b.append(tile, el('span', '', locked ? '?' : a.title));
			if (locked) b.setAttribute('aria-label', 'A locked app');
			b.addEventListener('click', () => !locked && open(a.id));
			grid.append(b);
		}
		const left = APPS.filter((a) => a.lock && !unlocked(a.lock));
		const me = view.bank && view.bank.me;
		const hint = el('div', 'ph-hint');
		if (me && me.broke) hint.textContent = "You're out of cash. See who's written (Messages), or take a loan (Bank).";
		else if (left.length) hint.textContent = `${left.length === 1 ? 'One app is' : `${['', 'One', 'Two', 'Three', 'Four'][left.length]} apps are`} still locked: ${left.map((a) => LOCK_HINTS[a.lock]).join('; ')}.`;
		else hint.textContent = 'Everything is open. Tab puts the phone away.';
		return [...out, grid, hint];
	}

	// ---- Ticket (All Aboard): on the train, your look, who's aboard, the invite, the cord ----
	function ticket() {
		const H = view.home || {};
		const out = [];
		const me = view.players[view.you];
		const c = card('ticket');
		const roomCode = code();
		c.append(row(el('b', '', 'Your ticket'), el('small', 'tag', roomCode ? `ROOM ${roomCode}` : 'ON THE TRAIN')));
		c.append(note(H.departed ? `The train is on its way: ${Math.max(0, Math.ceil(((H.rideMs || 0) - (Date.now() - viewAt)) / 1000))} s to the station.` : view.you === view.host ? 'Everyone aboard? Pull the cord (the red handle at the end of the carriage) and the clock starts at 14:00.' : `Waiting for ${view.players[view.host] ? view.players[view.host].name : 'the host'} to pull the cord…`));
		if (view.you === view.host && !H.departed) c.append(btn('Pull the cord', 'primary', () => send({ t: 'depart' })));
		out.push(c);
		if (!H.departed) {
			out.push(head('Pick your look'));
			if (camera) out.push(finderBox(true));
			const taken = new Set(view.players.filter((p, i) => p && i !== view.you && !p.bot).map((p) => p.look));
			const grid = el('div', 'ph-looks');
			for (const look of LOOKS) {
				const on = me && me.look === look;
				const b = el('button', 'ph-look' + (on ? ' on' : '') + (taken.has(look) ? ' taken' : ''));
				b.type = 'button';
				b.disabled = taken.has(look);
				b.title = taken.has(look) ? `${LOOK_NAMES[look] || look}: taken` : LOOK_NAMES[look] || look;
				b.append(person(look, on ? 'cheer' : 'still', 'ticket-' + look), el('small', '', LOOK_NAMES[look] || look));
				b.addEventListener('click', () => {
					try {
						localStorage.setItem('casinonight-look', look);
					} catch {}
					send({ t: 'look', look });
				});
				grid.append(b);
			}
			out.push(grid);
		}
		out.push(head('Aboard'));
		const who = card();
		view.players.forEach((p, i) => {
			if (!p || p.townie) return;
			const r = (H.rooms || []).find((x) => x.seat === i);
			who.append(row(el('span', '', `${p.name}${i === view.you ? ' (you)' : ''}${i === view.host ? ' · host' : ''}`), el('small', '', r ? `room ${r.n}` : '')));
		});
		out.push(who);
		if (roomCode) {
			const link = location.origin + location.pathname + '?room=' + roomCode;
			out.push(row(btn('Copy the invite link', 'small', async () => {
				try {
					await navigator.clipboard.writeText(link);
					btnFlash('Copied.');
				} catch {
					btnFlash(link);
				}
			}), el('small', '', 'Friends who join after the cord ride the next train.')));
		}
		if (view.you === view.host) out.push(note('Bots and the townies: Esc, Host. Bots added now ride with you.'));
		return out;
	}
	// ---- Camera: a live viewfinder, front (you) or back (what you see), and the shutter ----
	// The world draws into `cam.canvas` while it's on screen (finder(), fps-world.js). A photo is saved
	// as a PNG right away and stays in the roll until the page closes. On the train the Ticket borrows
	// the front camera, so you see yourself while you pick a look.
	const ROLL = 12;
	let cam = null; // { box, canvas, flip, roll, front, shots }
	function finderBox(front = null) {
		if (!cam) {
			cam = { front: true, shots: [], canvas: el('canvas', 'cam-view'), box: el('div', 'cam'), roll: el('div', 'cam-roll') };
			const say = (b, text) => (b.setAttribute('aria-label', text), (b.title = text));
			cam.canvas.setAttribute('aria-label', 'Viewfinder: drag to turn');
			let last = null;
			cam.canvas.addEventListener('pointerdown', (e) => {
				last = { x: e.clientX, y: e.clientY };
				cam.canvas.setPointerCapture(e.pointerId);
			});
			cam.canvas.addEventListener('pointermove', (e) => {
				if (!last || !e.buttons) return;
				camera.turn(e.clientX - last.x, cam.front ? 0 : e.clientY - last.y);
				last = { x: e.clientX, y: e.clientY };
			});
			cam.canvas.addEventListener('pointerup', () => (last = null));
			const shutter = btn('', 'cam-shutter', () => photo());
			say(shutter, 'Take a photo (P)');
			cam.flip = btn('', 'cam-flip', () => (cam.front = !cam.front));
			cam.flip.append(icon('flip'));
			say(cam.flip, 'Flip: you, or what you see');
			const acts = el('div', 'cam-acts');
			acts.append(cam.flip, shutter, el('span'));
			cam.box.append(cam.canvas, acts);
		}
		if (front != null) cam.front = front;
		cam.flip.style.visibility = front == null ? '' : 'hidden';
		return cam.box;
	}
	function cameraApp() {
		const out = [finderBox(), note('Drag the picture to turn. Photos save to your downloads as you take them. P takes one with the phone down, too: the whole screen.')];
		if (cam.shots.length) out.push(head('This session'), cam.roll);
		return out;
	}
	const finder = () => (up && cam && cam.canvas.isConnected ? { canvas: cam.canvas, front: cam.front } : null);
	// The shutter: the viewfinder's view if it's up, or else the whole screen.
	function photo() {
		if (!camera || !view) return;
		const f = finder();
		const shot = f ? camera.snap(f.front) : camera.screen();
		play('shutter');
		const flash = el('div', 'cam-flash');
		(f ? cam.box : document.body).append(flash);
		setTimeout(() => flash.remove(), 350);
		const h = hours();
		const name = `casino-night-${Town.clockText(h).split(' · ')[0]}-${Town.hhmm(h)}-${Date.now() % 1000}`.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
		shot.toBlob((blob) => {
			if (!blob) return;
			finderBox();
			const a = el('a', 'cam-shot');
			a.href = URL.createObjectURL(blob);
			a.download = name;
			a.title = 'Save it again';
			const img = el('img');
			img.src = a.href;
			img.alt = name;
			a.append(img);
			cam.shots.unshift(a);
			for (const old of cam.shots.splice(ROLL)) URL.revokeObjectURL(old.href);
			cam.roll.replaceChildren(...cam.shots);
			a.click();
			if (up) return draw();
			peek.replaceChildren(icon('camera'), el('span', '', 'Photo saved to your downloads.'), el('small', '', 'Tab for the camera'));
			peek.hidden = false;
			peek.dataset.app = 'camera';
			clearTimeout(peek.timer);
			peek.timer = setTimeout(() => (peek.hidden = true), 3000);
		}, 'image/png');
	}
	const btnFlash = (text) => {
		const n = note(text);
		body.append(n);
		setTimeout(() => n.remove(), 2500);
	};

	// ---- Home: your room at Gus's, the rent, the lockbox (locked until you have one) ----
	function homeApp() {
		const H = view.home || {};
		const R = H.me;
		const b = view.bank && view.bank.me;
		const money = (b ? b.cash + (b.banked || 0) : 0);
		if (!R) return [note('No room of your own yet. Benches are free: the square, the park, the station.')];
		const c = card('home ' + R.state);
		c.append(row(el('b', '', `Room ${R.n} at Gus's`), el('small', 'tag', { out: 'LOCKED OUT', paid: 'PAID', due: 'RENT DUE' }[R.state])));
		if (R.state === 'out') c.append(note(`Gus locked you out at dawn: no bed, and your lockbox is locked in there. ${fmt(H.rent)} gets your key back for today.`));
		else if (R.state === 'paid') c.append(note(`Paid through to 06:00 on day ${R.paidThrough + 1}. Rent is ${fmt(H.rent)} a day.`));
		else c.append(note(`${fmt(H.rent)} by 06:00, or Gus locks you out and it's a bench. Day ${H.day} is paid.`));
		c.append(row(btn(R.state === 'out' ? `Pay today's rent · ${fmt(H.rent)}` : `Pay a day's rent · ${fmt(H.rent)}`, 'primary small', () => send({ t: 'rent' }), money < H.rent || (R.state === 'paid' && R.paidThrough >= H.day + H.ahead)), el('small', '', 'cash first, then the bank')));
		c.append(row(el('span', '', 'Lockbox'), el('small', '', `${fmt(R.stash)} · at your bed`)));
		c.append(row(btn('Point the arrow home', 'small', () => setTarget('motel'))));
		return [c, note('Rent is clean money, each morning at six. Your bed gives back twice what a bench does, and nobody picks your pocket in it.')];
	}

	// ---- Messages: a thread per person (jobs.js), one per player (chat.js), and the town's news ----
	// Townies write when they want something done. The job waits until you do it or turn it down;
	// whoever sent it stands at the spot (only you see them), and E there starts it. Players just talk.
	const placeName = Town.shortName;
	const hereAt = (place) => {
		const p = where();
		return !!p && Town.areaAt(p.x, p.z) === place;
	};
	const distTo = (place) => {
		const spot = Town.contactAt(place);
		const p = where();
		return Math.round(Math.hypot(p.x - spot.x, p.z - spot.z));
	};
	const threads = () => (view && view.jobs ? view.jobs.threads : []);
	const openJobs = () => threads().map((t) => t.job).filter((j) => j && j.goon == null);
	// Read up to here, per thread ('t:Opal', 'p:3'): the id of the last message you've seen.
	const readTo = new Map();
	const lastOf = (msgs) => (msgs.length ? msgs[msgs.length - 1].id : 0);
	const theirs = (m) => (m.from === 'them') || m.mine === false;
	const unread = (key, msgs) => msgs.filter((m) => theirs(m) && !m.quiet && m.id > (readTo.get(key) || 0)).length;
	const chats = () => (view && view.chat) || [];
	// A goon of yours writes as 'goon:crow': it's the crow, to you.
	const whoOf = (t) => (t.goon ? `The ${t.goon}` : t.who);
	const allThreads = () => [...threads().map((t) => ['t:' + t.who, whoOf(t), t.msgs, t]), ...chats().map((c) => ['p:' + c.seat, c.name, c.msgs, null])];
	// New messages, with the phone down: they peek out of the corner. The first view is old news.
	let heardTo = null;
	function hear() {
		const first = !heardTo;
		if (first) heardTo = new Map();
		let line = null;
		for (const [key, name, msgs] of allThreads()) {
			const fresh = msgs.filter((x) => theirs(x) && !x.quiet && x.id > (heardTo.get(key) || 0));
			const m = fresh[fresh.length - 1];
			heardTo.set(key, Math.max(heardTo.get(key) || 0, lastOf(msgs)));
			if (m && (!line || m.h >= line.h)) line = { key, h: m.h, text: m.table ? m.text : `${name}: ${fresh.map((x) => x.text).join(' ')}` };
		}
		if (!line || first) return;
		play('ring');
		if (up) return;
		peek.replaceChildren(icon('messages'), el('span', '', line.text), el('small', '', 'Tab to read'));
		peek.hidden = false;
		peek.dataset.app = 'messages';
		clearTimeout(peek.timer);
		peek.timer = setTimeout(() => (peek.hidden = true), 9000);
	}
	// Whoever's writing: a goon's own face, or a letter.
	const face = (t, name) => {
		if (!t || !t.goon) return el('span', 'av', name.replace(/^The /, '')[0].toUpperCase());
		const a = el('span', 'av goon');
		a.append(intern(t.goon));
		return a;
	};
	let showOld = false; // the threads with nothing new in them, unfolded
	function messages() {
		if (sub) {
			const t = allThreads().find(([key]) => key === sub);
			if (t) return thread(t);
			sub = null;
		}
		const out = [];
		const line = ([key, name, msgs, t]) => {
			const n = unread(key, msgs);
			const last = msgs[msgs.length - 1];
			const b = el('button', 'th-row' + (n ? ' new' : ''));
			b.type = 'button';
			const mid = el('span', 'th-mid');
			mid.append(el('b', '', name), el('small', '', last ? (last.mine || last.from === 'me' ? 'You: ' : '') + last.text : 'Say something'));
			b.append(face(t, name), mid);
			const j = t && t.job;
			if (j) b.append(el('span', 'tag' + (j.goon == null ? ' job' : ''), j.goon != null ? 'goon on it' : j.practice ? 'GO' : j.big ? 'BIG JOB' : 'JOB'));
			else if (n) b.append(el('span', 'badge', String(n)));
			b.addEventListener('click', () => ((sub = key), draw(), (body.scrollTop = body.scrollHeight)));
			return b;
		};
		const people = allThreads().filter(([, , , t]) => t);
		if (!people.length) out.push(note("Nobody's written yet. Give it a minute."));
		// Whoever has something for you on top; the rest fold away.
		const now = people.filter(([key, , msgs, t]) => t.job || unread(key, msgs)).sort((a, b) => !!b[3].job - !!a[3].job);
		const rest = people.filter((p) => !now.includes(p));
		out.push(...now.map(line));
		if (people.length && !now.length) out.push(note('Nothing new. Somebody will write before long.'));
		if (rest.length) {
			const b = btn(`${showOld ? 'Hide' : 'Earlier'} · ${rest.map((p) => p[1]).join(', ')}`, 'small th-old', () => ((showOld = !showOld), draw()));
			b.setAttribute('aria-expanded', String(showOld));
			out.push(b, ...(showOld ? rest.map(line) : []));
		}
		const players = allThreads().filter(([, , , t]) => !t);
		if (players.length) out.push(head('Players'), ...players.map(line));
		const lines = (view.news || [])
			.filter((n) => !dismissed.has(n.id))
			.map((n) => [n.id, newsLine(n)])
			.filter(([, l]) => l)
			.reverse()
			.slice(0, 10);
		if (!lines.length) return out;
		out.push(row(head('News'), btn('Clear all', 'small', () => (lines.forEach(([id]) => dismissed.add(id)), draw()))));
		for (const [id, l] of lines) {
			const c = card('msg');
			c.append(el('span', '', l.text));
			const acts = el('div', 'msg-acts');
			if (l.app && APPS.find((a) => a.id === l.app && (!a.lock || unlocked(a.lock)))) acts.append(btn('Open', 'small', () => (dismissed.add(id), open(l.app))));
			acts.append(btn('✕', 'small dismiss', () => (dismissed.add(id), draw())));
			acts.lastChild.title = 'Dismiss';
			c.append(acts);
			out.push(c);
		}
		return out;
	}
	// One thread: the talk, then the open job (a townie) or a line to write on (a player).
	const draft = {}; // what you've typed so far, by thread
	function thread([key, name, msgs, t]) {
		readTo.set(key, lastOf(msgs));
		const out = [];
		const talk = el('div', 'talk');
		for (const m of msgs.slice(-14)) {
			const b = el('p', m.from === 'note' ? `note ${m.ok === false ? 'down' : m.ok ? 'up' : ''}` : theirs(m) ? 'them' : 'me', m.text);
			b.title = Town.clockText(m.h);
			// Someone sat down in the card room: a tap points the arrow there.
			if (m.table && theirs(m)) {
				const go = btn(m.text, 'them go', () => (setTarget({ table: m.table }), btnFlash('The arrow points to the table.')));
				go.title = b.title;
				go.append(el('small', '', 'Tap: point the arrow'));
				talk.append(go);
				continue;
			}
			talk.append(b);
		}
		if (msgs.length) out.push(talk);
		if (!t) return [...out, writeTo(key, name)];
		if (t.job) out.push(jobCard(t.job));
		else if (t.goon) out.push(note(`The ${t.goon} walks behind you. Turn round to it and press E to send it out.`));
		else if (t.who === 'Gus') out.push(row(btn('Point the arrow', 'primary small', () => setTarget('motel'))));
		else if (!t.talk) out.push(note(`${name} will write again before long.`));
		if (t.trust && !(t.job && (t.job.big || t.job.practice))) {
			const left = view.jobs.big.after - t.trust;
			out.push(note(left > 0 ? `${left} more job${left === 1 ? '' : 's'} for ${name} and there's a big one in it.` : `The next one from ${name} is a big one.`));
		}
		return out;
	}
	function jobCard(j) {
		const c = card('hi job');
		const here = hereAt(j.place);
		const far = j.meet === 'walk' && !here ? `Walk with ${j.who} to the ${placeName(j.place)}.` : here ? `${j.who} is right here: walk up and press E.` : `${j.who} is waiting at the ${placeName(j.place)}, ${distTo(j.place)} m away.`;
		c.append(row(el('b', '', j.title), el('small', 'tag', j.practice ? 'PRACTICE' : j.big ? 'BIG JOB' : placeName(j.place).toUpperCase())));
		if (j.goon != null) {
			c.append(note('Your goon is on it.'));
			return c;
		}
		if (j.practice) c.append(note(`Three lessons at the back shelf, ${fmt(j.hit)} dirty each. ${j.who} is watching, so nothing can go wrong.`));
		else c.append(note(`Up to ${j.crowds.length} bags, ${j.hit != null ? `${fmt(j.hit)} dirty` : 'a share of the fattest lockbox'} each. First ${j.first}, and more for every bag: ${j.crowds.join(', ')}. Beat them all, then walk out with it or grab the next. Knocked out, you lose it all and it's jail. ${j.energy} energy.`));
		c.append(note(far));
		if (here && j.block) c.append(note(j.block));
		const acts = row(btn('Point the arrow', 'primary small', () => setTarget({ contact: j.who })));
		if (!j.practice) acts.append(btn('Not this one', 'small', () => send({ t: 'job-decline', who: j.who })));
		c.append(acts);
		if (!j.practice && freeGoon()) c.append(note(`Or let a goon do it: turn to your ${goonName(freeGoon()).split(' (')[0].toLowerCase()} and press E.`));
		return c;
	}
	function writeTo(key, name) {
		const seat = Number(key.slice(2));
		const f = el('form', 'pr write');
		const i = Object.assign(el('input'), { type: 'text', maxLength: 200, value: draft[key] || '', placeholder: `Write to ${name}`, autocomplete: 'off' });
		i.dataset.chat = key;
		i.setAttribute('aria-label', `Write to ${name}`);
		i.addEventListener('input', () => (draft[key] = i.value));
		// Tab and Escape leave the line first, so they work on the phone as ever.
		i.addEventListener('keydown', (e) => ['Tab', 'Escape'].includes(e.key) && i.blur());
		const go = Object.assign(el('button', 'primary small', 'Send'), { type: 'submit' });
		f.append(i, go);
		f.addEventListener('submit', (e) => {
			e.preventDefault();
			const text = i.value.trim();
			if (!text) return;
			draft[key] = i.value = '';
			send({ t: 'chat', to: seat, text });
		});
		return f;
	}

	// At the spot with the phone down: whoever's waiting says so, once.
	let buzzed = null;
	function buzz(v) {
		if (up || (v.jobs && v.jobs.play)) return;
		const j = openJobs().find((x) => hereAt(x.place));
		if (!j || buzzed === j.id) return;
		buzzed = j.id;
		peek.replaceChildren(icon('messages'), el('span', '', j.meet === 'station' ? `${j.who} is on the platform.` : `${j.who} is here: ${j.title.toLowerCase()}.`), el('small', '', 'Walk up and press E'));
		peek.hidden = false;
		peek.dataset.app = 'messages';
		play('chips');
		clearTimeout(peek.timer);
		peek.timer = setTimeout(() => (peek.hidden = true), 7000);
	}

	// ---- Bank ----
	function bank() {
		const b = view.bank;
		const me = b.me;
		if (sub === 'post') return postLoan();
		if (sub === 'board') return board();
		const out = [];
		const money = el('div', 'pstats');
		money.append(stat('cash', fmt(me.cash)), stat('dirty', fmt(me.dirty), 'dirty'), stat('banked', fmt(me.banked)));
		out.push(money);
		const bk = view.town.books;
		if (bk) {
			const c = card();
			c.append(el('b', '', 'This hour'));
			for (const [k, label] of [['crime', 'crime, dirty'], ['gamble', 'gambling'], ['debt', 'loans in and out'], ['other', 'the rest']]) if (bk[k]) c.append(row(el('span', '', label), el('span', bk[k] > 0 ? 'up' : 'down', `${bk[k] > 0 ? '+' : '−'}${fmt(Math.abs(bk[k]))}`)));
			if (!['crime', 'gamble', 'debt', 'other'].some((k) => bk[k])) c.append(note('Nothing in or out yet.'));
			out.push(c);
		}
		if (me.loan) {
			const L = me.loan;
			const c = card('owe');
			c.append(row(el('b', '', 'You owe'), el('b', '', fmt(L.owed))));
			c.append(note(`To ${L.from}: ${fmt(L.amount)} at ${pct(L.rate)}${L.daily ? `, +${pct(L.daily)} a day` : ''}${L.garnish ? `, ${pct(L.garnish)} of your wins` : ''}.`));
			const amt = num(Math.min(form.pay, L.owed), 1, L.owed, 10, 'Amount to pay back');
			amt.addEventListener('input', () => (form.pay = Number(amt.value) || 0));
			c.append(row(amt, btn('Pay part', 'small', () => send({ t: 'pay', amount: Number(amt.value) }), me.cash < 1), btn('Pay all', 'primary small', () => send({ t: 'pay' }), me.cash < L.owed)));
			out.push(c);
		}
		const debts = (b.seats[view.you] || { debts: [] }).debts;
		for (const d of debts) {
			const c = card('owe');
			c.append(row(el('b', '', `A debt to ${d.to}`), el('b', '', fmt(d.amount))));
			c.append(note(`It takes ${d.garnish != null ? pct(d.garnish) : pct(b.garnish)} of every win${d.daily ? ` and grows ${pct(d.daily)} a day` : ''}.`));
			out.push(c);
		}
		if (b.lentOut.length) {
			const c = card();
			c.append(el('b', '', 'You lent'));
			for (const l of b.lentOut) c.append(row(el('span', '', l.name.replace(/^Bot /, '')), el('span', '', `owes ${fmt(l.owed)}`)), note(`${fmt(l.amount)} at ${pct(l.rate)}${l.daily ? `, +${pct(l.daily)} a day` : ''}${l.garnish ? `, ${pct(l.garnish)} of their wins` : ''}`));
			out.push(c);
		}
		const mine = b.board.filter((p) => p.mine);
		if (mine.length) {
			const c = card();
			c.append(el('b', '', 'On the board'));
			for (const p of mine) c.append(row(el('span', '', `${fmt(p.amount)} · ${pct(p.rate)}, +${pct(p.daily)}/day, ${pct(p.garnish)}`), btn('Pull it', 'small', () => send({ t: 'pull', id: p.id }))));
			out.push(c);
		}
		out.push(row(btn('Post a loan', 'small', () => ((sub = 'post'), draw())), btn(`The loan board · ${b.board.filter((p) => !p.mine).length}`, 'primary small', () => ((sub = 'board'), draw()))));
		out.push(note('Take out cash at any ATM. Pay in only at the bank, by day.'));
		return out;
	}
	function postLoan() {
		const me = view.bank.me;
		const M = view.bank.loanMax;
		const out = [head('Post a loan')];
		const fields = [
			['amount', 'Amount', 10, me.cash, 10],
			['rate', 'Interest %', 0, M.rate * 100, 5],
			['daily', 'Per day %', 0, M.daily * 100, 1],
			['garnish', 'Garnish %', 0, M.garnish * 100, 5],
		];
		const preview = note('');
		const update = () => {
			const owed = Math.ceil((form.amount * (100 + form.rate)) / 100);
			let later = owed;
			for (let k = 0; k < 3; k++) later = Math.ceil((later * (100 + form.daily)) / 100);
			preview.textContent = `They'd owe ${fmt(owed)} when they take it, ${fmt(later)} after 3 days, and ${form.garnish}% of every win and wage goes to you until it's paid.`;
		};
		for (const [k, label, min, max, step] of fields) {
			const i = num(form[k], min, max, step, label);
			i.addEventListener('input', () => {
				form[k] = Math.max(min, Math.min(max, Number(i.value) || 0));
				update();
			});
			out.push(row(el('span', 'lab', label), i, el('small', '', k === 'amount' ? `of ${fmt(me.cash)}` : `0–${max}`)));
		}
		update();
		out.push(preview, btn('Post it on the loan board', 'primary', () => {
			send({ t: 'post', amount: form.amount, rate: form.rate / 100, daily: form.daily / 100, garnish: form.garnish / 100 });
			sub = null;
			draw();
		}, me.cash < 10));
		out.push(note('The money leaves your cash until someone takes it or you pull it. It still counts as yours.'));
		return out;
	}
	function board() {
		const b = view.bank;
		const me = b.me;
		const out = [head('The loan board')];
		const posts = b.board.slice().sort((x, y) => x.owed / x.amount - y.owed / y.amount);
		if (!posts.length) out.push(note('Nobody has posted a loan. Post one yourself, or ask around.'));
		for (const p of posts) {
			const c = card(p.mine ? 'on' : '');
			c.append(row(el('b', '', `${fmt(p.amount)} from ${p.mine ? 'you' : p.name.replace(/^Bot /, '')}`), el('small', '', `owe ${fmt(p.owed)}`)));
			c.append(note(`${pct(p.rate)} interest · +${pct(p.daily)} a day · ${pct(p.garnish)} of wins`));
			c.append(p.mine ? btn('Pull it', 'small', () => send({ t: 'pull', id: p.id })) : btn('Take it', 'primary small', () => send({ t: 'borrow', id: p.id }), !!me.loan || me.busy));
			out.push(c);
		}
		out.push(note(me.loan ? 'One loan at a time: pay yours off first.' : 'One loan at a time. Pay part or all of it back any time.'));
		return out;
	}

	// ---- You ----
	function you() {
		const b = view.bank;
		const me = b.me;
		const T = view.town.me;
		const p = view.players[view.you];
		const rank = view.standings.findIndex((x) => x.seat === view.you) + 1;
		const out = [];
		const top = el('div', 'ph-me');
		top.append(el('span', 'av', p.name[0].toUpperCase()), el('b', '', p.name), el('small', '', `#${rank} of ${view.standings.length}`));
		out.push(top);
		const money = el('div', 'pstats');
		money.append(stat('cash', fmt(me.cash)), stat('dirty', fmt(me.dirty), 'dirty'), stat('bank', fmt(me.banked)), stat('energy', String(T.energy)));
		out.push(money);
		if (me.broke) {
			const c = card('alert');
			c.append(el('b', '', 'Broke'), note("You're out of cash. See who's written, or take a loan off the board (Bank)."));
			out.push(c);
		}
		const crime = card();
		{
			const L = b.levels;
			crime.append(row(el('b', '', 'Crime'), el('small', 'tag', L[me.level][0].toUpperCase())), bar2(me.xp, me.next ?? me.xp, L[me.level][1]), note(me.next != null ? `${me.xp} / ${me.next} XP to ${L[me.level + 1][0]}` : `${me.xp} XP · the top`));
		}
		out.push(crime);
		const I = view.items;
		if (I) {
			const c = card();
			c.append(el('b', '', 'Items'));
			const have = Object.keys(I.have).filter((k) => I.have[k] && I.shop[k]); // (the lockbox came with your room: it's in Home)
			if (!have.length && !I.vip && !b.me.pistol && !b.me.gun) c.append(note("Nothing yet. The market's grocer and pawn counter sell things."));
			for (const id of have) {
				const it = I.shop[id];
				const r = row(el('span', '', it.title + (it.uses ? ` · ${I.have[id]} left` : '')));
				if (id === 'thermos') r.append(btn(I.thermos ? 'Drink it' : 'Empty', 'small', () => send({ t: 'thermos' }), !I.thermos));
				c.append(r);
			}
			if (b.me.pistol) c.append(row(el('span', '', `Pistol · ${b.me.bullets} bullet${b.me.bullets === 1 ? '' : 's'}`)));
			if (b.me.gun) c.append(row(el('span', '', `The barman's gun · ${b.me.shell ? 'loaded' : 'empty'}`)));
			if (I.vip) c.append(note('VIP pass: tonight.'));
			out.push(c);
		}
		out.push(head('The town, best first'));
		view.standings.forEach((q, k) => {
			const pl = view.players[q.seat];
			if (!pl) return;
			const c = card(q.seat === view.you ? 'on' : '');
			const status = pl.jailMs ? 'in jail' : pl.dead ? 'dead' : pl.asleep ? 'asleep' : pl.at ? `at ${(view.tables.find((t) => t.id === pl.at) || {}).title || 'a table'}` : pl.place ? (Town.PLACES[pl.place] ? Town.PLACES[pl.place].name.toLowerCase() : pl.place) : '';
			c.append(row(el('b', '', `${k + 1}. ${q.name.replace(/^Bot /, '')}${q.seat === view.you ? ' (you)' : ''}`), el('span', '', fmt(q.score))));
			if (status) c.append(note(status + (q.owes ? ` · owes ${fmt(q.owes)}` : '') + (pl.bounty ? ` · bounty ${fmt(pl.bounty)}` : '')));
			out.push(c);
		});
		return out;
	}
	const bar2 = (x, top, from) => {
		const b = el('div', 'pbar');
		const f = el('i', '');
		f.style.width = `${top > from ? Math.max(0, Math.min(100, ((x - from) / (top - from)) * 100)) : 100}%`;
		b.append(f);
		return b;
	};

	// ---- Map ----
	const X0 = -68;
	const X1 = 32;
	const Z0 = -17;
	const Z1 = 33;
	function map() {
		const NS = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS(NS, 'svg');
		svg.setAttribute('viewBox', `${X0} ${Z0} ${X1 - X0} ${Z1 - Z0}`);
		svg.setAttribute('class', 'ph-map');
		const add = (tag, attrs, text) => {
			const e = document.createElementNS(NS, tag);
			for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
			if (text != null) e.textContent = text;
			svg.append(e);
			return e;
		};
		const rect = (R, fill, extra = {}) => add('rect', { x: R.x0, y: R.z0, width: R.x1 - R.x0, height: R.z1 - R.z0, fill, ...extra });
		const S = Town.STREET;
		rect({ x0: X0, x1: X1, z0: Z0, z1: Z1 }, '#2f4a2a');
		rect(S, '#2a2a30');
		rect(Town.ALLEY, '#262022');
		for (const c of Town.CROSS) rect({ x0: c.x0, x1: c.x1, z0: Town.ALLEY.z1, z1: S.z0 }, '#262022');
		rect(Town.SQUARE, '#7a6e66');
		rect(Town.PARK, '#3f6a34');
		rect({ x0: Town.TRACKS.x0, x1: Town.TRACKS.x1, z0: Z0, z1: Z1 }, '#3a3230');
		const waits = new Set(openJobs().map((j) => Town.buildingOf(j.place)));
		for (const [id, B] of Object.entries(Town.BUILDINGS)) {
			// The card room is a blank wall on the map until Opal tells you about it.
			if (id === 'cardroom' && view.story && !view.story.room) continue;
			const r = rect(B, waits.has(id) ? '#e8b64c' : '#' + B.wall.toString(16).padStart(6, '0'), { stroke: '#16130f', 'stroke-width': 0.4, class: 'bld' });
			r.addEventListener('click', () => setTarget(id));
			add('text', { x: (B.x0 + B.x1) / 2, y: (B.z0 + B.z1) / 2 + 1, 'text-anchor': 'middle', class: 'lbl' }, Town.PLACES[id].name.replace('Police station', 'Police'));
		}
		for (const [id, R] of [['square', Town.SQUARE], ['park', Town.PARK]]) {
			const t = add('text', { x: (R.x0 + R.x1) / 2, y: R.z1 - 2, 'text-anchor': 'middle', class: 'lbl' }, Town.PLACES[id].name.replace('The ', ''));
			t.addEventListener('click', () => setTarget(id));
		}
		for (const a of Town.ATMS) add('rect', { x: a.x - 0.9, y: a.z - 0.9, width: 1.8, height: 1.8, fill: '#8fd4ad', class: 'atm' });
		for (const g of view.house || []) add('circle', { cx: g.x, cy: g.z, r: 1.4, fill: g.open ? '#6fcfd8' : '#556' });
		const p = where();
		const me = add('g', { transform: `translate(${p.x} ${p.z}) rotate(${(-(p.ry || 0) * 180) / Math.PI})` });
		const dot = document.createElementNS(NS, 'path');
		dot.setAttribute('d', 'M0 -2.6 L1.8 1.8 L0 0.9 L-1.8 1.8 Z');
		dot.setAttribute('fill', '#ff6b5e');
		dot.setAttribute('stroke', '#fff');
		dot.setAttribute('stroke-width', '0.4');
		me.append(dot);
		const legend = el('div', 'ph-legend');
		for (const [c, t] of [['#ff6b5e', 'you'], ['#8fd4ad', 'ATM'], ['#6fcfd8', 'player tables'], ['#e8b64c', 'someone waiting for you']]) {
			const s = el('span', '');
			const sw = el('i', '');
			sw.style.background = c;
			s.append(sw, t);
			legend.append(s);
		}
		return [svg, legend, note('Click a building and the arrow at the top of the screen points to it.')];
	}

	// ---- Gang: your level and your goons (you send them face to face) ----
	// One comes with every level, by message (story.js). Each has its trait and state.
	const goonState = (g) =>
		g.state === 'jail' ? `in jail · ${left(g.jailMs)}`
		: g.guard ? (g.restMs ? `your bodyguard · hurt, back in ${left(g.restMs)}` : 'your bodyguard')
		: g.state === 'idle' ? 'at your heel, free for a job'
		: g.state === 'back' ? `on the way home${g.loot ? ` with ${fmt(g.loot)}` : ''}`
		: `${g.kind === 'post' ? '' : g.kind === 'robpot' ? 'robbing the pot at ' : g.kind === 'rob' ? 'robbing ' : 'picking '}${g.targetName || ''}${g.wait ? ' · waiting outside' : g.state === 'job' ? ' · at work' : ' · walking'}`;
	function gangApp() {
		const b = view.bank;
		const me = b.me;
		const out = [];
		const top = card();
		top.append(row(el('b', '', b.levels[me.level][0]), el('small', '', `${me.xp} XP`)));
		if (me.next != null) top.append(bar2(me.xp, me.next, b.levels[me.level][1]), note(`${me.next - me.xp} XP to ${b.levels[me.level + 1][0]}: bigger jobs, one more goon, better odds for them all.`));
		if (me.crimeBlock) top.append(note(me.crimeBlock));
		out.push(top);
		const G = view.gang;
		if (!G) return out;
		out.push(head(`Your gang · ${G.mine.length}/${G.cap}`));
		if (!G.mine.length) out.push(note('Nobody. One will write to you with your next level.'));
		for (const g of G.mine) {
			const c = card(g.state === 'jail' ? 'owe' : g.state === 'idle' ? 'on' : '');
			c.append(row(el('b', '', `${goonName(g)}`), el('small', '', goonState(g))));
			if (g.trait) c.append(note(`${g.trait} · keeps ${pct(g.cut)}`));
			if (g.state === 'jail') c.append(note(`Bail is ${fmt(g.bail)} clean, at the police desk.`));
			out.push(c);
		}
		out.push(note(`Your goons follow you about. Turn to one and press E to send it out, or to make it your bodyguard: it fights whoever comes to rob you, but takes no jobs meanwhile. Sent out, it rolls the odds you see, keeps its cut, and brings you the rest dirty. Only the cop makes the odds worse: 30 points with him in sight, 10 with him one stop away. Caught, it does time: bail it at the police desk, or land in there yourself and it walks out with you.`));
		return out;
	}
	// The goons are animals, the toughest in town (sprites.js GOON_LOOKS).
	const animalName = (a) => (a ? a[0].toUpperCase() + a.slice(1) : 'Goon');
	const goonName = (g) => (g.animal ? animalName(g.animal) : `${animalName(GOON_LOOKS[g.id % GOON_LOOKS.length])} (goon ${g.id})`);
	const freeGoon = () => (view.gang ? view.gang.mine.find((g) => g.state === 'idle' && !g.guard) : null);

	// ---- Court ----
	function court() {
		const C = view.court;
		const me = view.players[view.you];
		const out = [];
		if (me.jailMs) {
			const c = card('alert');
			c.append(row(el('b', '', 'You, in a cell'), el('small', '', left(me.jailMs))));
			if (C.bail) c.append(btn(`Pay bail · ${fmt(C.bail)}`, 'primary small', () => send({ t: 'bail-me' })), note(`${C.perMin} a minute left, from cash first, then the bank.`));
			if (C.argue) {
				const last = C.argue.cards[C.argue.cards.length - 1];
				c.append(note(`The judge shows ${cardName(last)}. ${C.argue.right} of ${C.rounds} right.`));
				c.append(row(btn('Higher', 'primary small', () => send({ t: 'call', higher: true })), btn('Lower', 'primary small', () => send({ t: 'call', higher: false }))));
			} else if (C.argueIn) c.append(note(`The judge will hear you again in ${left(C.argueIn)}.`));
			else if (C.bail) c.append(btn('Argue your case', 'small', () => send({ t: 'argue' })), note(`The judge draws cards: call higher or lower ${C.rounds} times in a row and you walk. A miss: a minute more.`));
			out.push(c);
		}
		const jailed = view.gang ? view.gang.mine.filter((g) => g.state === 'jail') : [];
		if (jailed.length) {
			out.push(head('Your goons in custody'));
			for (const g of jailed) {
				const c = card();
				c.append(row(el('b', '', goonName(g)), el('small', '', left(g.jailMs))), note(`Bail is ${fmt(g.bail)} clean, at the police desk.`));
				out.push(c);
			}
		}
		const bounties = C.bounties.map((n, j) => [j, n]).filter(([j, n]) => n > 0 && view.players[j]);
		if (bounties.length) {
			out.push(head('Bounties'));
			for (const [j, n] of bounties) out.push(row(el('span', '', j === view.you ? 'You' : view.players[j].name.replace(/^Bot /, '')), el('small', '', fmt(n))));
			out.push(note('Walk up to them and press E to tackle them for it.'));
		}
		out.push(head('Put up a bounty'));
		const sel = el('select', 'psel');
		sel.append(Object.assign(el('option', '', 'Who?'), { value: -1 }));
		view.players.forEach((p, j) => {
			if (!p || j === view.you || p.dead || p.townie) return;
			const o = Object.assign(el('option', '', p.name.replace(/^Bot /, '')), { value: j });
			if (j === form.bountyOn) o.selected = true;
			sel.append(o);
		});
		sel.addEventListener('change', () => (form.bountyOn = Number(sel.value)));
		const amt = num(Math.max(form.bounty, C.bountyMin), C.bountyMin, view.bank.me.cash, 10, 'Bounty');
		amt.addEventListener('input', () => (form.bounty = Number(amt.value) || 0));
		out.push(row(sel, amt), btn('Put it up', 'primary small', () => send({ t: 'bounty', on: Number(sel.value), amount: Number(amt.value) }), view.bank.me.cash < C.bountyMin));
		out.push(note('Everyone sees it over their head. Whoever tackles them takes it; at dawn an uncollected one comes back to you.'));
		return out;
	}
	const cardName = (r) => ['a 2', 'a 3', 'a 4', 'a 5', 'a 6', 'a 7', 'an 8', 'a 9', 'a 10', 'a jack', 'a queen', 'a king', 'an ace'][r];

	// ---- Gamble ----
	function gamble() {
		const mine = (view.house || []).find((g) => g.bankerSeat === view.you);
		const me = view.bank.me;
		const out = [];
		if (mine && !placing) {
			const c = card('hi');
			c.append(row(el('b', '', mine.title), el('small', '', mine.open ? 'open' : 'closed for now')));
			const s = el('div', 'pstats');
			s.append(stat('bank', fmt(mine.bank)), stat('total earnings', `${mine.earned >= 0 ? '+' : '−'}${fmt(Math.abs(mine.earned))}`, mine.earned >= 0 ? 'up' : 'down'), stat('bets so far', fmt(mine.bets)));
			c.append(s);
			out.push(c);
			if (mine.open) {
				const top = num(form.top, 10, me.cash, 10, 'Top up');
				top.addEventListener('input', () => (form.top = Number(top.value) || 0));
				out.push(row(top, btn('Top up', 'small', () => send({ t: 'house-top', amount: Number(top.value) }), me.cash < 10)));
				out.push(btn('Close for now: the bank comes back to you', 'small', () => send({ t: 'house-close' })));
			} else {
				out.push(...gameForm(), btn('Open it again', 'primary small', () => send({ t: 'house-open', game: form.game, bank: form.bank, limit: form.limit, dirty: form.dirty }), me.cash < form.bank));
			}
			out.push(btn('Tear it down', 'small', () => send({ t: 'house-tear' })));
			if (mine.last.length) {
				out.push(head('Last bets'));
				for (const r of mine.last) out.push(note(`${r.name.replace(/^Bot /, '')} bets ${fmt(r.amount)} · ${r.mult > 0 ? `wins ${fmt(r.paid)}` : r.mult < 0 ? 'push' : 'loses'}`));
			}
			out.push(note('No dealer to hire yet: you run it from here, from anywhere.'));
			return out;
		}
		if (placing) {
			const why = placeWhy;
			const c = card(why ? 'alert' : 'hi');
			c.append(el('b', '', why ? "It doesn't fit here" : 'It fits here'), note(why || 'Main Street, clear of doors and cash machines.'));
			out.push(c, row(btn('Build it here', 'primary small', () => {
				const at = ghost.at();
				send({ t: 'house-open', x: at.x, z: at.z, game: form.game, bank: form.bank, limit: form.limit, dirty: form.dirty });
				stopPlacing();
				draw();
			}, !!why), btn('Cancel', 'small', () => (stopPlacing(), draw()))));
			out.push(note('Walk with W A S D: the table goes where you look. Teal fits, red doesn\'t. Only on Main Street, never in a lot, a doorway or in front of an ATM.'));
			return out;
		}
		out.push(head('Build a table'), ...gameForm());
		out.push(btn('Place it', 'primary', () => startPlacing(), me.cash < form.bank || form.bank < 250));
		out.push(note(`If the bank runs dry you owe the winner the rest at the worst terms: half as much again, +5% a day, half of every win.`));
		return out;
	}
	function gameForm() {
		const me = view.bank.me;
		const out = [];
		const pick = el('div', 'pr');
		for (const [id, t, edge] of [['crown', 'Crown and Anchor', '~8%'], ['banque', 'Baccarat banque', '~1%']]) {
			const b = btn(`${t} · ${edge}`, form.game === id ? 'primary small' : 'small', () => ((form.game = id), draw()));
			b.setAttribute('aria-pressed', String(form.game === id));
			pick.append(b);
		}
		out.push(pick);
		const bankIn = num(form.bank, 250, Math.max(250, me.cash), 10, 'Bank');
		bankIn.addEventListener('input', () => (form.bank = Number(bankIn.value) || 0));
		const lim = num(form.limit, 5, 10000, 5, 'Bets up to');
		lim.addEventListener('input', () => (form.limit = Number(lim.value) || 0));
		out.push(row(el('span', 'lab', 'Bank ≥250'), bankIn), row(el('span', 'lab', 'Bets up to'), lim));
		const d = Object.assign(el('input'), { type: 'checkbox', checked: form.dirty, id: 'ph-dirty' });
		d.addEventListener('change', () => (form.dirty = d.checked));
		const lab = Object.assign(el('label', 'pr'), { htmlFor: 'ph-dirty' });
		lab.append(d, el('span', '', 'Take dirty money: it washes in your bank, but the cop can raid you.'));
		out.push(lab);
		return out;
	}
	let placeWhy = '';
	function startPlacing() {
		placing = true;
		ghost.show(true);
		placeCheck();
		draw();
	}
	function stopPlacing() {
		placing = false;
		ghost.show(false);
	}
	function placeCheck() {
		const at = ghost.at();
		const others = (view.house || []).filter((g) => g.bankerSeat !== view.you);
		const why = Town.tableSpotWhy(at.x, at.z, others);
		ghost.ok(!why);
		if (why !== placeWhy) {
			placeWhy = why;
			if (up && app === 'gamble') draw();
		}
	}

	const DRAW = { ticket, home: homeApp, bank, messages, you, map, camera: cameraApp, gang: gangApp, court, gamble };

	peek.addEventListener('click', () => show(true, peek.dataset.app || null));
	return {
		el: root,
		show,
		open,
		render,
		isUp: () => up,
		photo,
		finder,
		sizes: Object.keys(SIZES),
		size: () => size,
		setSize(k) {
			if (!SIZES[k]) return;
			size = k;
			try {
				localStorage.setItem(SIZE_KEY, k);
			} catch {}
			fit();
		},
		placing: () => placing,
		cancelPlacing: () => (stopPlacing(), draw()),
		tick: () => {
			if (placing) placeCheck();
			if (view) buzz(view);
		},
		peekApp: () => (peek.hidden ? null : peek.dataset.app || null),
	};
}
