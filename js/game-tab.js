// The game this player has open, in its own tab. The games know nothing about the shelf, but they are on the same
// site, so this page can look into the tab it opened. Every game hosts with `new Peer(PREFIX + code)` from PeerJS:
// catching that call gives the room code, and nobody has to copy it. A new game works if it does the same and
// takes `?room=CODE`.
import { newId } from './notes.js';

const TAB_NAME = 'toys-game-' + newId();
let win = null;
let opened = ''; // the address it was opened with
let hosting = null; // { peer, code, up } in that tab
let told = null;
let onCode = () => {};
let worker = null; // timers in a background tab get slow; a worker's don't

const json = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
// Where each game keeps your name. Only filled in when that game has none yet.
const NAMES = {
	brawler: (name) => { const me = json('overtime.me'); if (!me.name) localStorage.setItem('overtime.me', JSON.stringify({ ...me, name })); },
	frontline: (name) => { const d = json('openplan'); if (!d.name) localStorage.setItem('openplan', JSON.stringify({ ...d, name })); },
	'tiny-folk': (name) => { if (!localStorage.getItem('smallpromises.name')) localStorage.setItem('smallpromises.name', JSON.stringify(name.slice(0, 14))); },
	dive: (name) => { const d = json('iseveryoneon'); if (!d.name) localStorage.setItem('iseveryoneon', JSON.stringify({ ...d, name: name.slice(0, 14) })); },
	'poker-night': (name) => { if (!localStorage.getItem('casinonight-name')) localStorage.setItem('casinonight-name', name); },
	haul: (name) => { if (!localStorage.getItem('haul-name')) localStorage.setItem('haul-name', name); },
};

// changed(code): the room code of the game hosted in that tab, or null when there is none (any more).
export function watchGame(changed) { onCode = changed; }
export const hostedCode = () => told;

// Opens a game, or brings its tab forward if it is already there. False if the browser blocked it.
export function openGame(id, url, code, name) {
	const to = new URL(url);
	if (code) to.searchParams.set('room', code);
	if (win && !win.closed && opened === to.href) {
		window.open('', TAB_NAME);
		return true;
	}
	try { NAMES[id]?.(name); } catch {}
	const w = window.open(to.href, TAB_NAME);
	if (!w) return false;
	win = w;
	opened = to.href;
	if (!worker) {
		worker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 150)'], { type: 'text/javascript' })));
		worker.onmessage = look;
	}
	return true;
}

function look() {
	if (!win || win.closed) {
		win = hosting = null;
		opened = '';
		worker.terminate();
		worker = null;
	} else {
		try {
			if (win.location.host === location.host && !win.toysShelf) {
				win.toysShelf = true; // a new page in that tab: whatever it hosted is gone
				hosting = null;
				listen(win);
			}
		} catch { hosting = null; } // it went to another site
	}
	const code = hosting && hosting.up && !hosting.peer.destroyed ? hosting.code : null;
	if (code !== told) onCode(told = code);
}

function listen(w) {
	const wrap = (Peer) => typeof Peer !== 'function' ? Peer : new Proxy(Peer, {
		construct(Real, args) {
			const peer = new Real(...args);
			const code = typeof args[0] === 'string' && /-([A-Z]{4})$/.exec(args[0]);
			if (code) {
				const mine = hosting = { peer, code: code[1], up: false };
				peer.on('open', () => (mine.up = true));
			}
			return peer;
		},
	});
	let Peer = wrap(w.Peer);
	Object.defineProperty(w, 'Peer', { configurable: true, get: () => Peer, set: (v) => (Peer = wrap(v)) });
}
