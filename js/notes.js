// The notes board: what people write about a game, shown to everyone in the room. There is no server:
// every browser that sees a note keeps a copy. A new room starts with an empty board, because the next
// group may be other people; older notes only come back when someone puts them back.
// A note: { id, name, about, players, at, text }.

export const MAX_TEXT = 500;
export const MAX_BOARD = 300;
const MAX_KEPT = 1000;
const KEY = 'toys-notes';

const line = (s, max) => (typeof s === 'string' ? s : '').replace(/\s+/g, ' ').trim().slice(0, max);

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

// A note from another browser or from storage, made safe; null if it isn't one.
export function cleanNote(n) {
	if (!n || typeof n !== 'object' || typeof n.id !== 'string' || !/^[0-9a-f]{24}$/.test(n.id)) return null;
	const text = line(n.text, MAX_TEXT);
	if (!text) return null;
	const now = Date.now();
	return {
		id: n.id,
		name: line(n.name, 16) || 'Player',
		about: line(n.about, 30) || 'The shelf',
		players: Number.isInteger(n.players) && n.players > 0 && n.players < 100 ? n.players : 1,
		at: Number.isFinite(n.at) && n.at > 0 && n.at <= now ? n.at : now,
		text,
	};
}

// The notes in `list` that `board` doesn't have yet. A note that is already there never changes.
export function missing(board, list) {
	const seen = new Set(board.map((n) => n.id));
	const out = [];
	for (const raw of Array.isArray(list) ? list.slice(0, MAX_KEPT) : []) {
		const n = cleanNote(raw);
		if (!n || seen.has(n.id)) continue;
		seen.add(n.id);
		out.push(n);
	}
	return out;
}

const byTime = (a, b) => a.at - b.at;

// This browser's copy. Also held in memory, for browsers that refuse storage.
let mine = [];
export function kept() {
	try { mine = mine.concat(missing(mine, JSON.parse(localStorage.getItem(KEY) || '[]'))); } catch {}
	return mine.sort(byTime);
}
export function keep(notes) {
	kept();
	mine = mine.concat(missing(mine, notes)).sort(byTime).slice(-MAX_KEPT);
	try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {}
}

const TIME = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
export const when = (at) => new Date(at).toLocaleString('en-GB', TIME);
const fullDate = (at) => new Date(at).toLocaleString('en-GB', { ...TIME, year: 'numeric' });

export const asText = (notes) => notes.map((n) => `- ${fullDate(n.at)}, ${n.about}, ${n.players} in the room, ${n.name}: ${n.text}`).join('\n') + '\n';
