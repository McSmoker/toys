// The casino's own tables, roulette and blackjack against the dealer: what the action bar offers. In
// first person its buttons lie on the felt (fps-buttons.js); at the wheel you can also aim at a spot
// on the felt and press E (fps-world.js calls spotMove), with the chip picked here.
import { $, el, fmt } from './ui.js';
import { SPOTS, colourOf } from './bankgames.js';

const CHIPS = [5, 10, 25, 50, 100];
let actionsKey = '';
let chip = 10; // what one press puts down at the wheel

// The chip in hand, no more than what still fits on this spin; 0 when nothing does.
function chipFor(L) {
	const left = L.max - L.on;
	if (left < L.min) return 0;
	return Math.min(chip, left);
}
// A bet on `spot` with the chip in hand, as a message for the table, or null.
export function spotMove(v, spot) {
	const L = v && v.legal;
	if (!L || !L.roulette || !SPOTS[spot]) return null;
	const n = chipFor(L);
	return n ? { move: 'bet', spot, amount: n } : null;
}
// The words for a spot under the crosshair: "10 on red (pays 1 to 1)".
export function spotText(v, spot) {
	const L = v && v.legal;
	const S = SPOTS[spot];
	if (!L || !L.roulette || !S) return '';
	const n = chipFor(L);
	const on = v.wheel && v.wheel.bets[v.you] && v.wheel.bets[v.you][spot];
	const name = spot[0] === 'n' ? `${S.title} ${colourOf(Number(spot.slice(1)))}` : S.title.toLowerCase();
	const full = L.max < L.min ? 'you have no chips to bet' : v.seats[v.you] && L.on >= v.seats[v.you].stack ? 'all your chips are down' : L.on >= L.max ? `you've bet ${fmt(L.on)}, the most for one spin` : `less than ${L.min} left to bet`;
	return `${n ? `${fmt(n)} on ${name}` : `${name}: ${full}`} · pays ${S.pays} to 1${on ? ` · you have ${fmt(on)} on it` : ''}`;
}

// When the wheel goes: what the table says over the felt, and the line under it. `left`: ms
// until it goes, or null when nothing's counting.
export function wheelStatus(v, left) {
	const W = v.wheel;
	if (W.spinning) return 'No more bets';
	const me = v.seats[v.you];
	if (left == null) return me ? 'Place your bets' : 'Taking bets';
	if (W.ready.length && !W.waiting.length) return 'Here it goes';
	const s = `${Math.max(1, Math.ceil(left / 1000))} s`;
	return me && !me.bet ? `Place your bets · ${s}` : `Spins in ${s}`;
}

export function renderCasino(v, ctx) {
	const wheel = v.variant === 'roulette';
	const h = v.hand;
	if (wheel) {
		const W = v.wheel;
		$('info').textContent = W.last.length ? `Last: ${W.last.slice(0, 6).map((n) => `${n} ${colourOf(n)}`).join(', ')}` : 'Roulette, one zero';
	} else $('info').textContent = `The dealer draws to 17 · blackjack pays 3 to 2${h && h.phase !== 'done' ? ` · the dealer shows ${h.dealer}` : ''}`;
	const box = $('actions');
	const L = v.legal;
	const key = JSON.stringify(['casino', L, v.handNo, v.watching, chip, h && h.toAct]);
	if (key === actionsKey) return;
	actionsKey = key;
	box.replaceChildren();
	box.classList.toggle('mine', !!L);
	if (!L) {
		const who = h && h.toAct >= 0 ? v.seats[h.toAct] : null;
		box.append(el('div', 'waiting', v.watching ? 'Watching from the rail.' : wheel ? 'No more bets.' : who ? `${who.name} to play…` : ''));
		return;
	}
	const small = el('div', 'row presets');
	const row = el('div', 'row');
	const btn = (into, cls, text, onClick) => {
		const b = el('button', cls, text);
		b.addEventListener('click', onClick);
		into.append(b);
		return b;
	};
	if (L.roulette) {
		// Always the same buttons in the same order, so 1–5 are the chips, 6 clears and 7 spins, whatever
		// you've bet. (They used to move up, and a key for a chip could spin the wheel.)
		for (const n of CHIPS) {
			btn(small, n === chip ? 'small raise-go' : 'small', String(n), () => {
				chip = n;
				renderCasino(v, ctx);
			}).title = `Bet ${n} at a time`;
		}
		if (L.on) btn(small, 'small', `Clear ${fmt(L.on)}`, () => ctx.act('clear'));
		else if (L.again) btn(small, 'small', 'Same again', () => ctx.act('again'));
		const end = el('div', 'row');
		if (L.on) btn(end, 'raise-go', L.ready ? 'Waiting…' : 'Spin', () => ctx.act('spin')).disabled = L.ready;
		box.append(el('div', 'hint', 'Pick a chip, then aim at the felt to bet it.'), small, end);
		return;
	}
	if (L.stand) {
		btn(row, 'call', 'Hit', () => ctx.act('hit'));
		btn(row, 'raise-go', 'Stand', () => ctx.act('stand'));
		if (L.double) btn(row, '', `Double +${fmt(L.double)}`, () => ctx.act('double'));
		box.append(el('div', 'hint', `You have ${v.seats[v.you].total}, the dealer shows ${h.dealer}.`), row);
		return;
	}
	if (L.on) {
		btn(row, '', `Take back ${fmt(L.on)}`, () => ctx.act('bet', 0));
		box.append(el('div', 'hint', 'Your bet is down.'), row);
		return;
	}
	const sizes = [...new Set([...CHIPS.filter((c) => c >= L.min), L.last || 0])].filter((n) => n && n <= L.max).sort((a, b) => a - b);
	for (const n of sizes) btn(row, n === L.last ? 'raise-go' : 'call', `Bet ${fmt(n)}`, () => ctx.act('bet', n));
	box.append(el('div', 'hint', sizes.length ? 'What do you put down?' : `Bets start at ${L.min}.`), row);
}

export function resetCasinoActions() {
	actionsKey = '';
}
