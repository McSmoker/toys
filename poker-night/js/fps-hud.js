// The first-person view's overlays: the HUD line along the top (the day and time, your energy, your
// money), the crosshair and what you aim at, the map's arrow,
// the bar that fills while you hold E for a crime, the action bar while you sit at a table (the table
// screen's own #actions and #hustle, moved here), a copy of your cards, the jail clock, the menus
// for a person or a place you walk up to, the clerk's files, and the pause menu (Esc) with its tabs.
import { $, el, fmt, toast } from './ui.js';
import { SLOT_BETS, SLOT_PAYS } from './bankgames.js';
import * as Town from './town.js';
import { pickedCards, pickCard } from './fps-felt.js';
import { isMuted, play } from './sound.js';
import { icon } from './phone.js';
import { intern } from './sprites.js';
import { PISTOL, SHELL } from './arms.js';

const mmss = (ms) => {
	const s = Math.max(0, Math.ceil(ms / 1000));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const btn = (text, cls, onClick, disabled = false) => {
	const b = el('button', cls, text);
	b.disabled = disabled;
	b.addEventListener('click', onClick);
	return b;
};
const signed = (n) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : '±0');
// A line of the hour's books as [amount, what], for the report and the HUD's tooltip.
function bookLines(r) {
	const out = [[signed(r.crime), 'crime, dirty'], [signed(r.gamble), 'gambling'], [signed(r.debt), 'debt (loans in, paid back, lent)']];
	if (r.other) out.push([signed(r.other), 'the rest (food, rent, bail)']);
	return out;
}

export function makeHud({ resume, leaveRoom, sensitivity, setSensitivity, send, picked: onPick, hours, phoneSize = null }) {
	const hud = el('div', 'fh');
	hud.id = 'fps-hud';
	const top = el('div', 'fh-top');
	const line = el('div', 'fh-line');
	const clock = el('div', 'fh-clock');
	const arrowBox = el('div', 'fh-arrow');
	arrowBox.hidden = true;
	const arrowGlyph = el('span', 'glyph');
	// A plain arrow, pointing ahead before it turns: a stem and a head, dark-edged on any sky.
	arrowGlyph.innerHTML = '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path d="M24 5 L41 24 L30 24 L30 42 L18 42 L18 24 L7 24 Z" fill="#ffd84a" stroke="#1a1208" stroke-width="3" stroke-linejoin="round"/></svg>';
	const arrowText = el('small', '');
	arrowBox.append(arrowGlyph, arrowText);
	const cross = el('div', 'fh-cross');
	const prompt = el('div', 'fh-prompt');
	prompt.setAttribute('role', 'status');
	const hint = el('div', 'fh-hint');
	const jail = el('div', 'fh-jail');
	const bottom = el('div', 'fh-bottom');
	const seatLine = el('div', 'fh-seat');
	const info = el('div', 'fh-info');
	const mycards = el('div', 'fh-mycards');
	const wash = el('div', 'fh-wash');
	const report = el('aside', 'fh-report');
	report.hidden = true;
	const sleepCover = el('div', 'fh-sleep');
	sleepCover.hidden = true;
	bottom.append(seatLine, info);
	top.append(line);
	hud.append(sleepCover, report, top, clock, arrowBox, cross, prompt, hint, jail, bottom, mycards, wash);
	document.body.append(hud);

	// Borrow the table screen's pieces: the coin-flip banner, the action bar and the Hustle cards.
	clock.after($('banner'));
	bottom.append($('actions'));
	if ($('hustle')) bottom.append($('hustle'));
	else new MutationObserver((_, obs) => $('hustle') && (bottom.append($('hustle')), obs.disconnect())).observe(document.body, { childList: true, subtree: true });

	let view = null; // the last view drawn
	let viewAt = Date.now(); // when it came

	// ---- the pause menu: tabs ----
	const pause = el('div', 'fps-pause');
	pause.id = 'fps-pause';
	const panel = el('div', 'fp-menu');
	const tabs = el('nav', 'fp-tabs');
	tabs.setAttribute('role', 'tablist');
	const pane = el('div', 'fp-pane');
	panel.append(tabs, pane);
	pause.append(panel);
	document.body.append(pause);
	const panes = {};
	const tabBtns = {};
	let tab = 'you';
	function addTab(id, label, body) {
		const b = btn(label, 'fp-tab', () => showTab(id));
		b.setAttribute('role', 'tab');
		tabs.append(b);
		tabBtns[id] = b;
		const p = el('section', 'fp-sec');
		p.setAttribute('role', 'tabpanel');
		p.append(...body);
		p.hidden = true;
		pane.append(p);
		panes[id] = p;
		return p;
	}
	function showTab(id) {
		tab = id;
		for (const [k, p] of Object.entries(panes)) {
			p.hidden = k !== id;
			tabBtns[k].setAttribute('aria-selected', String(k === id));
			tabBtns[k].classList.toggle('on', k === id);
		}
		if (view) drawTabs(view);
	}
	const go = btn('Resume', 'fp-tab fp-resume', () => resume());
	tabs.append(go);

	// Controls.
	const keysList = el('dl', 'fp-keys');
	for (const [k, d] of [
		['W A S D, arrows', 'walk'],
		['Mouse', 'look'],
		['Shift', 'hurry (free: walking costs no energy)'],
		['E or click', 'use what you aim at: sit, a counter, a machine, a bed, somebody waiting for you'],
		['Goons after your money', 'turn round and hit the goon (click jabs, F is a heavy punch, hold right click to block, Space dodges), or run to the cop or the police station: it only takes your money if you stand still or lose'],
		['1, 2, 3', "your fists, the pistol, the barman's gun, when you have them: a click fires, right click aims, R reloads"],
		['F', 'watch a table from the rail'],
		['Q', 'stand up from the table (folds your hand)'],
		['T', 'top up your chips from your pocket, between hands'],
		['1–9 or a click', 'the buttons on the felt'],
		['Tab', 'your phone: up, and down again (you can still walk)'],
		['Right-click', 'free the mouse, or take it back'],
		['Y / N', 'answer a coin flip'],
		['Any key', 'wake up'],
		['C', 'your phone, on You'],
		['P', 'take a photo of what you see (saved as a PNG)'],
		['Esc', 'put the phone down, or this menu'],
	]) keysList.append(el('dt', '', k), el('dd', '', d));
	addTab('controls', 'Controls', [el('h2', '', 'Controls'), keysList]);
	// Settings.
	const sens = el('label', 'fp-set');
	const range = Object.assign(el('input'), { type: 'range', min: 0.2, max: 3, step: 0.1, value: sensitivity });
	const sensVal = el('span', '', `${Number(sensitivity).toFixed(1)}×`);
	range.addEventListener('input', () => {
		setSensitivity(Number(range.value));
		sensVal.textContent = `${Number(range.value).toFixed(1)}×`;
	});
	sens.append(el('span', '', 'Mouse speed'), range, sensVal);
	const sound = el('label', 'fp-set');
	const mute = Object.assign(el('input'), { type: 'checkbox', checked: !isMuted() });
	mute.addEventListener('change', () => $('mute-btn').click()); // the hidden top bar's button keeps the setting
	sound.append(mute, el('span', '', 'Sound'));
	const setKids = [el('h2', '', 'Settings'), sens, sound];
	if (phoneSize) {
		const ps = el('label', 'fp-set');
		const sel = el('select');
		for (const k of ['small', 'medium', 'large']) sel.append(Object.assign(el('option', '', k[0].toUpperCase() + k.slice(1)), { value: k }));
		sel.value = phoneSize.get();
		sel.addEventListener('change', () => phoneSize.set(sel.value));
		ps.append(el('span', '', 'HUD and phone size'), sel);
		setKids.push(ps);
	}
	addTab('settings', 'Settings', setKids);
	// Host: the bots, the debt cut, the invite link, the clock, the end of the game.
	const hostBox = $('host-box-panel');
	const hostTab = addTab('host', 'Host', [hostBox]);
	tabBtns.host.hidden = true;
	void hostTab;
	const leave = btn('Leave', 'fp-tab fp-leave', leaveRoom);
	tabs.append(leave);
	showTab('controls');

	function drawTabs(v) {
		tabBtns.host.hidden = v.you !== v.host;
	}
	// ---- a player you walk up to: a coin flip, a tip, a loan, a bounty ----
	const pm = el('div', 'fh-player');
	pm.hidden = true;
	document.body.append(pm);
	let pmSeat = -1;
	let flipStake = 50;
	function playerMenu(v, i) {
		pmSeat = i;
		drawPlayerMenu(v);
		pm.hidden = false;
		const inp = pm.querySelector('input');
		if (inp) inp.focus();
	}
	function closePlayerMenu() {
		pm.hidden = true;
		pmSeat = -1;
	}
	function drawPlayerMenu(v) {
		const p = v.players[pmSeat];
		if (!p) return closePlayerMenu();
		const me = v.players[v.you];
		const b = v.bank && v.bank.me;
		const what = p.asleep ? (p.asleep === 'bench' ? 'asleep on a bench' : 'asleep') : p.playing ? 'up to something' : '';
		const kids = [el('h3', '', p.name + (what ? ` · ${what}` : ''))];
		const bounty = p.bounty || 0;
		if (bounty) {
			kids.push(btn(`Tackle: collect the ${fmt(bounty)} bounty`, 'primary small', () => {
				send({ t: 'collar', on: pmSeat });
				closeAndResume();
			}, !!(me && me.jailMs)));
		}
		const clean = me ? me.stack - me.dirty : 0;
		const can = !v.ended && !v.lastCall && p.connected && !p.dead && !p.asleep;
		const row = el('div', 'fh-row');
		const stake = Object.assign(el('input', 'num'), { type: 'number', min: 1, max: clean, step: 10, inputMode: 'numeric' });
		stake.value = flipStake = Math.min(flipStake, clean) || 1;
		stake.setAttribute('aria-label', 'Stake');
		stake.addEventListener('input', () => (flipStake = Math.max(1, Math.floor(Number(stake.value) || 1))));
		row.append(el('span', '', 'Coin flip for'), stake, btn('Flip', 'primary small', () => {
			send({ t: 'challenge', to: pmSeat, stake: flipStake });
			closeAndResume();
		}, !can || clean < 1));
		kids.push(row, el('small', 'hint', 'If they accept, the coin flips at once: the winner takes both stakes. Dirty money doesn\'t flip.'));
		// A tip, or a loan offered to them alone (it waits on their phone's loan board).
		const give = el('div', 'fh-row');
		const gAmt = Object.assign(el('input', 'num'), { type: 'number', min: 1, max: clean, step: 5, inputMode: 'numeric', value: Math.min(20, clean) || 1 });
		gAmt.setAttribute('aria-label', 'Amount');
		give.append(el('span', '', 'Cash'), gAmt, btn('Tip', 'small', () => {
			send({ t: 'give', to: pmSeat, amount: Number(gAmt.value) });
			closeAndResume();
		}, clean < 1 || p.dead), btn('Lend', 'small', () => {
			send({ t: 'post', to: pmSeat, amount: Number(gAmt.value), rate: 0.1, daily: 0, garnish: 0.25 });
			closeAndResume();
		}, clean < 10 || p.dead));
		kids.push(give, el('small', 'hint', 'A loan in person: 10% interest, a quarter of their wins until it\'s paid. Other terms: your phone (Bank).'));
		if (b && (b.pickable || []).includes(pmSeat)) kids.push(el('small', 'hint', `${fmt((b.pockets || {})[pmSeat] || 0)} in hand. Your goons can go after them: turn to one and press E.`));
		kids.push(btn('Close', 'small', closeAndResume));
		pm.replaceChildren(...kids);
	}
	function closeAndResume() {
		closePlayerMenu();
		closePlaceMenu();
		resume();
	}

	// ---- a place you walk up to: its counter ----
	// (and your goons: 'goon', with its id in `extra`)
	const plm = el('div', 'fh-player fh-place');
	plm.hidden = true;
	document.body.append(plm);
	let plmPlace = null;
	let plmExtra = {};
	function placeMenu(place, v, extra = {}) {
		plmPlace = place;
		plmExtra = extra;
		if (!drawPlaceMenu(v)) return;
		plm.hidden = false;
	}
	function closePlaceMenu() {
		plm.hidden = true;
		plmPlace = null;
	}
	function drawPlaceMenu(v) {
		const T = v.town;
		const me = T && T.me;
		if (!plmPlace || !me) return false;
		const h = hours();
		const b = v.bank && v.bank.me;
		const cash = b ? b.cash : 0;
		const kids = [];
		const say = (text) => kids.push(el('p', 'hint', text));
		const act = (text, msg, disabled = false, cls = 'primary small') => kids.push(btn(text, cls, () => {
			send(msg);
			closeAndResume();
		}, disabled));
		// Put cash in (or take it out of) the lockbox.
		const keepRow = (where, label, have, note = '') => {
			const row = el('div', 'fh-row');
			const amt = Object.assign(el('input', 'num'), { type: 'number', min: 1, step: 10, inputMode: 'numeric', value: Math.max(10, Math.min(100, cash)) });
			amt.setAttribute('aria-label', 'Amount');
			row.append(el('span', '', `${label}: ${fmt(have)}`), amt, btn('Put in', 'primary small', () => send({ t: 'keep', where, amount: Number(amt.value) }), cash < 1), btn('Take out', 'small', () => send({ t: 'take', where, amount: Number(amt.value) }), !have));
			kids.push(row);
			if (note) say(note);
		};
		const food = (k) => {
			const F = Town.FOOD[k];
			act(`${F.title} · ${F.price} · +${F.energy} energy${F.health ? `, +${F.health} health` : ''}`, { t: 'food', item: k }, cash < F.price || !Town.isOpen(F.place, h) || (me.energy >= Town.ENERGY_MAX && !(F.health && me.health < Town.HEALTH_MAX)));
		};
		const P = Town.PLACES[plmPlace];
		let title = P ? P.name : '';
		const I = v.items;
		// A counter's items: buy with clean cash.
		const shop = (counter) => {
			if (!I) return;
			for (const [id, it] of Object.entries(I.shop)) {
				if (it.counter !== counter) continue;
				const own = it.keep && I.have[id];
				const label = `${it.title} · ${fmt(it.price)}`;
				act(own ? `${it.title} · you have one` : label, { t: 'item', id }, !!own || cash < it.price || !Town.isOpen('market', h) || (id === 'vip' && I.vip));
				say(it.what + (I.have[id] && !it.keep ? ` You carry ${I.have[id]}.` : ''));
			}
		};
		const closed = (place) => !Town.isOpen(place, h) && say(`Closed. Open ${Town.hoursText(place)}.`);
		if (plmPlace === 'grocer') {
			title = 'The grocer';
			closed('market');
			food('coffee');
			food('sandwich');
			if (I && I.have.thermos) act(I.thermos ? 'Your thermos is full' : `Fill the thermos · ${I.fill}`, { t: 'fill' }, !!I.thermos || cash < I.fill || !Town.isOpen('market', h));
			shop('grocer');
		} else if (plmPlace === 'pawn') {
			title = 'The pawn counter';
			closed('market');
			shop('pawn');
			// The pistol: from Henchman.
			if (b && b.level >= PISTOL.level) {
				const money = cash + (b.banked || 0);
				if (!b.pistol) act(`A pistol, and ${PISTOL.box} bullets · ${PISTOL.price}`, { t: 'pistol' }, money < PISTOL.price || !Town.isOpen('market', h), 'small crime');
				else act(`${PISTOL.box} bullets · ${PISTOL.boxPrice} · you have ${b.bullets}`, { t: 'bullets' }, money < PISTOL.boxPrice || !Town.isOpen('market', h));
				say('For goons and guards: it never harms family. The cop hears a shot on the street. In your hand with 2, away with 1.');
			}
			say('Clean money only.');
		} else if (plmPlace === 'bar') {
			closed('bar');
			food('booze');
			say('Booze blurs your eyes for a while. Two or three and the street swims.');
			if (I && I.vip) say('VIP: your booze is on the house tonight.');
			const G = v.bank && v.bank.gun;
			if (b && b.gun) {
				say('What was under the counter is under your coat. Press 3 to draw it (two seconds, and everyone sees), then aim and click: 12 metres, one bullet.');
				if (!b.shell) act(`Another bullet · ${SHELL.price} clean`, { t: 'shell' }, !Town.isOpen('bar', h) || cash + (b.banked || 0) < SHELL.price, 'small crime');
			}
			else if (b && G && b.level >= G.level) {
				act(`What Walt keeps under the counter · ${fmt(G.price)} clean`, { t: 'gun' }, !Town.isOpen('bar', h) || cash + (b.banked || 0) < G.price, 'small crime');
				say('One shot, and the family has a new head. Everybody will hear it was sold, but not to whom.');
			}
		} else if (plmPlace === 'motel') {
			// Gus's desk: a room (from day 2), the rent, your lockbox.
			const H = v.home || {};
			const R = H.me;
			const money = cash + (b ? b.banked || 0 : 0);
			title = plmExtra.stash ? `Room ${R ? R.n : ''} · your lockbox` : `${H.landlord || 'Gus'}, the slumlord`;
			if (!H.open) say('Nobody at the desk. He opens at 06:00.');
			else if (!R && H.full) say(`"Every room's let. Benches are free: the square, the park, the station."`);
			else if (!R) {
				say(`"Sixty a day, clean money. That gets you a key, a bed and a lockbox. Pay by six each morning, or it's a bench for you."`);
				act(`Take a room · ${H.rent} clean · paid to 06:00 tomorrow`, { t: 'room' }, money < H.rent);
				if (money < H.rent) say(`You have ${fmt(money)} clean. He doesn't take the other kind.`);
			} else if (plmExtra.stash) {
				if (R.state === 'out') say('Locked, with your room. Pay today\'s rent at the desk to get it back.');
				else keepRow('stash', 'In the lockbox', I ? I.stash : R.stash, 'Clean cash only. It counts in the standings, and a goon can crack it.');
			} else {
				const due = R.state === 'out' ? `"You're locked out of ${R.n}. ${H.rent} and the key's yours again, for today."` : R.state === 'paid' ? `"Room ${R.n}: you're paid through to 06:00 on day ${R.paidThrough + 1}."` : `"Room ${R.n}: ${H.rent} by six in the morning, or it's a bench for you."`;
				say(due);
				act(R.state === 'out' ? `Pay today's rent · ${H.rent} · get the key back` : `Pay a day's rent · ${H.rent}`, { t: 'rent' }, money < H.rent || (R.state === 'paid' && R.paidThrough >= H.day + H.ahead));
				if (R.state !== 'out') keepRow('stash', 'Your lockbox', I ? I.stash : R.stash);
			}
			if (I && I.crackable && b && b.level >= 1) say(`${I.crackable} lockbox${I.crackable === 1 ? ' has' : 'es have'} cash in. Someone may want one cracked: watch your messages.`);
		} else if (plmPlace === 'goon') {
			const g = v.gang && v.gang.mine.find((x) => x.id === plmExtra.id);
			if (!g) return closePlaceMenu(), false; // fired, or gone
			title = `Your ${g.animal || 'goon'}`;
			goonMenu(v, g, say, act, b, kids);
		} else if (plmPlace === 'slots') {
			slotMenu(v, kids, cash);
			title = 'The slots';
		} else if (plmPlace === 'bench') {
			title = 'A bench';
			act(`Sleep here · free · +${Town.SLEEP.bench.perHour} energy an hour`, { t: 'sleep', where: 'bench' });
			say('Anyone\'s goon can pick your pocket while you sleep out here, and in the park the cop moves you on at dawn.');
		} else if (plmPlace === 'police') {
			title = 'The front desk · the walrus';
			act(`Mouth off to the walrus · ${(v.gang && v.gang.visit) || 30} s in a cell`, { t: 'mouthoff' }, !!v.at);
			for (const g of v.gang ? v.gang.mine : []) if (g.state === 'jail') bailButton(v, g, act, b);
			say('No fine, no record. Any goon of yours doing time in there walks out with you.');
		} else if (plmPlace === 'beat') {
			title = 'The beat';
			for (const t of Town.beatTimes(h)) say(`${Town.PLACES[t.place].name}: ${t.here ? 'the cop is there now' : `in ${Math.floor(t.inHours)} h ${Math.round((t.inHours % 1) * 60)} min`}`);
		} else if (plmPlace === 'shelves') {
			title = 'The shelves';
			say("The grocer keeps an eye on the till. When somebody wants something lifted, they'll message you.");
		} else if (plmPlace === 'bank') {
			title = 'The bank counter';
			closed('bank');
			const cash = b ? b.cash || 0 : 0;
			const row = el('div', 'fh-row');
			const amt = Object.assign(el('input', 'num'), { type: 'number', min: 1, step: 10, inputMode: 'numeric', value: Math.max(10, cash) });
			amt.setAttribute('aria-label', 'Amount');
			row.append(el('span', '', `Cash: ${fmt(cash)}`), amt, btn('Pay it in', 'primary small', () => {
				send({ t: 'deposit', amount: Number(amt.value) });
				closeAndResume();
			}, !cash || !Town.isOpen('bank', h)));
			kids.push(row);
			if (b && b.banked) kids.push(btn(`Take out · ${fmt(b.banked)} in the bank`, 'small', () => (plmPlace = 'atm', drawPlaceMenu(v))));
			say('Money in the bank is safe from robbers, and it counts. Loans, debts and the loan board are on your phone (Bank).');
		} else if (plmPlace === 'atm') {
			title = 'Cash machine';
			const banked = b ? b.banked || 0 : 0;
			const row = el('div', 'fh-row');
			const amt = Object.assign(el('input', 'num'), { type: 'number', min: 1, step: 10, inputMode: 'numeric', value: Math.max(10, Math.min(100, banked)) });
			amt.setAttribute('aria-label', 'Amount');
			row.append(el('span', '', `In the bank: ${fmt(banked)}`), amt, btn('Take it out', 'primary small', () => {
				send({ t: 'withdraw-bank', amount: Number(amt.value) });
				closeAndResume();
			}, !banked));
			kids.push(row);
			say('Cash out, any hour. Paying in is only at the bank\'s counter, by day.');
		} else if (plmPlace === 'square') {
			title = 'The town · today';
			say(Town.clockText(h));
			const open = Town.PLACE_IDS.filter((id) => T.open[id] && id !== 'cardroom'); // (the card room you hear about)
			say(`Open now: ${open.map((id) => Town.PLACES[id].name).join(', ')}.`);
			const games = (v.house || []).filter((g) => g.open);
			say(games.length ? 'Tables out on Main Street:' : 'No tables out on Main Street right now. Build one from the phone (Gamble).');
			for (const g of games) say(`${g.banker} · ${g.title} · bank ${fmt(g.bank)} · bets to ${fmt(g.limit)}`);
			for (const t of Town.beatTimes(h)) say(`The cop at the ${Town.PLACES[t.place].name.toLowerCase().replace(/^the /, '')}: ${t.here ? 'now' : `in ${Math.floor(t.inHours)} h ${Math.round((t.inHours % 1) * 60)} min`}`);
		} else if (plmPlace === 'house') {
			title = houseMenu(v, kids, say, cash, b);
		}
		kids.unshift(el('h3', '', title));
		kids.push(btn('Close', 'small', closeAndResume));
		plm.replaceChildren(...kids);
		return true;
	}

	// ---- one of your goons (gang.js): what it could do now, bail, or the sack ----
	const pct = (x) => `${Math.round(x * 100)}%`;
	const plain = (name) => name.replace(/^Bot /, '');
	function bailButton(v, g, act, b) {
		act(`Bail your ${g.animal || 'goon'} · ${fmt(g.bail)} clean`, { t: 'bail', goon: g.id }, !b || b.cash < g.bail || !!v.at);
	}
	function goonMenu(v, g, say, act, b, kids) {
		say(`${g.trait ? g.trait + '. ' : ''}Keeps ${pct(g.cut)} of what it brings back.`);
		if (g.state === 'jail') {
			say(`Doing time: out in ${mmss(g.jailMs)}.`);
			bailButton(v, g, act, b);
		} else if (g.state !== 'idle') {
			say(g.state === 'back' ? `On its way back to you${g.loot ? ` with ${fmt(g.loot)}` : ''}.` : `Busy: ${g.kind === 'post' ? g.targetName : `${g.wait ? 'waiting outside for' : { pick: 'picking the pocket of', rob: 'robbing', robpot: 'after the pot at' }[g.kind]} ${plain(g.targetName || 'someone')}`}${g.crew > 1 ? `, ${g.crew} of them` : ''}.`);
		} else {
			const why = b && b.crimeBlock;
			act(g.guard ? 'Let it off guard duty' : 'Make it your bodyguard', { t: 'guard', goon: g.id, on: !g.guard }, false);
			say(g.guard ? g.restMs ? `It was knocked out: back on guard in ${mmss(g.restMs)}.` : 'Guarding you: when goons grab you it fights them, and you can join in. While you sleep it stops half of them. No jobs meanwhile.' : 'A bodyguard fights whoever comes to rob you, but takes no jobs.');
			if (why && !g.guard) say(why);
			for (const o of g.offers) {
				const who = v.players[o.target];
				const take = o.take == null ? '' : ` · ${Array.isArray(o.take) ? `${fmt(o.take[0])}–${fmt(o.take[1])}` : fmt(o.take)}`;
				const what = o.kind === 'post' ? `${o.who}'s ${o.big ? 'big ' : ''}job: ${o.title.toLowerCase()}` : o.kind === 'robpot' ? `Rob the pot at ${o.title}` : `${o.kind === 'rob' ? (o.crew > 1 ? `All ${o.crew}: rob` : 'Rob') : 'Pick the pocket of'} ${plain(who ? who.name : 'someone')}`;
				act(`${what} · ${o.waits ? 'indoors: it waits outside' : o.awake ? 'awake: they can hit back' : pct(o.odds)}${take}`, { t: 'send', kind: o.kind, target: o.target, goon: g.id }, !!why, 'small crime');
				kids[kids.length - 1].title = o.reasons.join(' · ');
			}
			if (!g.guard) say(g.offers.length ? 'The odds it gets away with it, then the take. The cop makes them worse, and so does a bodyguard. A robbery takes every goon you have free. A player who is awake can hit back, run, or be saved by the cop, and any goon knocked out goes to jail. Nobody is touched at a table or in the casino, the bar or the card room: your goons wait outside, three hours at most.' : 'Nothing for it right now: no jobs waiting, and nobody in reach has any money on them.');
		}
		if (g.state === 'idle' || g.state === 'jail') kids.push(btn('Fire it', 'small', () => {
			if (!confirm(`Fire your ${g.animal || 'goon'}? Another one writes in about 5 hours.`)) return;
			send({ t: 'fire', goon: g.id });
			closeAndResume();
		}));
	}

	// ---- the slots (bankgames.js): two buttons, and the reels as they stop ----
	const SYM = { cherry: '🍒', lemon: '🍋', bell: '🔔', bar: 'BAR', seven: '7' };
	const reels = { no: -1, until: 0 };
	function slotMenu(v, kids, cash) {
		const S = v.slot && v.slot.m === plmExtra.spot ? v.slot : null;
		if (S && reels.no !== S.no) {
			// Fresh: the reels run before they say. (Opening the panel on an old pull shows it at once.)
			if (reels.no >= 0) {
				reels.until = Date.now() + Town.REEL_MS;
				play('dice');
				for (let k = 1; k <= 9; k++) setTimeout(redrawSlots, (Town.REEL_MS / 9) * k + 10);
				setTimeout(() => play(S.net > 0 ? 'win' : 'chips'), Town.REEL_MS);
			}
			reels.no = S.no;
		} else if (!S && reels.no < 0) reels.no = 0;
		const left = reels.until - Date.now();
		const ids = Object.keys(SYM);
		const row = el('div', 'slot-reels' + (S && left <= 0 && S.pays ? ' win' : ''));
		for (let j = 0; j < 3; j++) {
			const id = !S ? 'seven' : left < (2 - j) * Town.REEL_MS * 0.25 ? S.reels[j] : ids[Math.floor(Math.random() * ids.length)];
			row.append(el('span', id, SYM[id]));
		}
		kids.push(row);
		const running = left > 0;
		kids.push(el('p', 'slot-says', !S ? 'Three alike pay.' : running ? '…' : S.net > 0 ? `Pays ${fmt(S.bet * S.pays)}${S.washed ? `, ${fmt(S.washed)} of it washed` : ''}` : S.pays ? 'Two cherries: your bet comes back' : `Nothing. ${fmt(S.bet)} gone.`));
		const go = el('div', 'fh-row');
		SLOT_BETS.forEach((n, k) => {
			const b = btn(`Pull · ${n}`, 'primary slot-pull', () => send({ t: 'slot', m: plmExtra.spot, bet: n }), running || (v.players[v.you] ? v.players[v.you].stack : cash) < n);
			b.append(el('kbd', '', String(k + 1)));
			go.append(b);
		});
		kids.push(go, el('p', 'hint', Object.entries(SLOT_PAYS).map(([k, n]) => `3 ${SYM[k]} ×${n}`).join(' · ') + ' · 2 🍒 ×1. Dirty money goes in first, and what you win over your bet comes out clean.'));
	}
	const redrawSlots = () => view && plmPlace === 'slots' && !plm.hidden && drawPlaceMenu(view);
	addEventListener('keydown', (e) => {
		if (plmPlace !== 'slots' || plm.hidden) return;
		const b = { Digit1: 0, Digit2: 1 }[e.code];
		if (b != null) {
			const x = plm.querySelectorAll('.slot-pull')[b];
			if (x && !x.disabled) x.click();
		} else if (e.code === 'KeyE' && !e.repeat) closeAndResume();
		else return;
		e.preventDefault();
		e.stopPropagation();
	}, true);

	// ---- a back-room game (js/house.js): open one, bet at one, run yours ----
	const HV = { game: 'crown', bank: 200, limit: 40, dirty: false, amount: 20, pick: 0, useDirty: false };
	const SYMBOLS = ['👑 Crown', '⚓ Anchor', '♥ Heart', '♦ Diamond', '♣ Club', '♠ Spade'];
	const numIn = (key, min, max, label) => {
		const i = Object.assign(el('input', 'num'), { type: 'number', min, max, step: 10, inputMode: 'numeric', value: HV[key] });
		i.setAttribute('aria-label', label);
		i.addEventListener('input', () => (HV[key] = Math.floor(Number(i.value) || 0)));
		return i;
	};
	const sendClose = (msg) => {
		send(msg);
		closeAndResume();
	};
	function houseMenu(v, kids, say, cash, b) {
		const g = (v.house || []).find((x) => x.id === plmExtra.spot);
		if (!g) {
			say('This table is gone.');
			return 'A street table';
		}
		const result = (r) => {
			const what = r.pick != null ? `${SYMBOLS[r.pick].split(' ')[1]}: ${r.dice.map((d) => SYMBOLS[d].split(' ')[0]).join(' ')}` : `Punto ${r.pt}, banco ${r.bt}`;
			return `${r.name} bets ${fmt(r.amount)} · ${what} · ${r.mult > 0 ? `wins ${fmt(r.paid)}${r.short ? ` (stiffed ${fmt(r.short)})` : ''}` : r.mult < 0 ? 'push' : 'loses'}`;
		};
		const mine = g.bankerSeat === v.you;
		if (!g.open) say(mine ? 'Your table is closed for now. Open it again from the phone (Gamble).' : `${g.banker}'s table is closed for now.`);
		else say(`${mine ? 'Your' : `${g.banker}'s`} ${g.title} · bank ${fmt(g.bank)} · bets ${5}–${fmt(g.limit)}${g.dirty ? ' · takes dirty money' : ''}`);
		if (mine) {
			say(`Total earnings ${signed(g.earned)} · ${g.bets} bet${g.bets === 1 ? '' : 's'} so far.`);
			if (g.open) kids.push(btn('Close for now: take the bank back', 'primary small', () => sendClose({ t: 'house-close' })));
			kids.push(btn('Tear it down', 'small', () => sendClose({ t: 'house-tear' })));
		} else if (g.open) {
			const row = el('div', 'fh-row');
			row.append(el('span', '', 'Bet'), numIn('amount', 5, g.limit, 'Bet'));
			kids.push(row);
			const dirtyOk = g.dirty && b && b.dirty > 0;
			if (dirtyOk) {
				const d = Object.assign(el('input'), { type: 'checkbox', checked: HV.useDirty, id: 'bet-dirty' });
				d.addEventListener('change', () => (HV.useDirty = d.checked));
				const lab = Object.assign(el('label', 'fh-row'), { htmlFor: 'bet-dirty' });
				lab.append(d, ` Bet dirty money (you have ${fmt(b.dirty)})`);
				kids.push(lab);
			}
			const bet = (extra) => send({ t: 'bet', game: g.id, amount: Math.min(HV.amount, g.limit), dirty: dirtyOk && HV.useDirty, ...extra });
			if (g.game === 'crown') {
				const syms = el('div', 'fh-row syms');
				SYMBOLS.forEach((name, k) => syms.append(btn(name, 'small', () => bet({ pick: k }), cash < 5 && !dirtyOk)));
				kids.push(syms);
			} else kids.push(btn('Bet on Punto', 'primary small', () => bet({}), cash < 5 && !dirtyOk));
		}
		if (g.last.length) {
			say('Last bets:');
			for (const r of g.last) say(result(r));
		}
		return `${g.banker}'s table`;
	}

	// ---- number keys press the buttons at the table ----
	// The action bar's own buttons are out of sight (they lie on the felt in 3D), but still count.
	function buttons() {
		return [...bottom.querySelectorAll('button')].filter((b) => !b.disabled && !b.closest('[hidden]') && (b.offsetParent !== null || b.closest('#actions'))).slice(0, 9);
	}
	function label() {
		const list = buttons();
		for (const b of bottom.querySelectorAll('[data-hk]')) if (!list.includes(b)) delete b.dataset.hk;
		list.forEach((b, k) => (b.dataset.hk = k + 1));
	}
	new MutationObserver(() => requestAnimationFrame(label)).observe(bottom, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden'] });
	function press(n) {
		const b = buttons()[n - 1];
		if (!b) return null;
		b.click();
		return b;
	}

	// The dealer's note on your seat's line ("Next hand in 3 s") counts down between views. (The wheel
	// says its own over the felt.)
	const seatNote = el('span');
	function tickNote() {
		if (bottom.hidden || !view) return;
		const note = view.variant !== 'roulette' && document.querySelector(`#${view.game === 'dice' ? 'd' : 'p'}-deal .deal-note`);
		const text = note && note.textContent && note.textContent !== 'Dealer' ? ` · ${note.textContent}` : '';
		if (seatNote.textContent !== text) seatNote.textContent = text;
	}
	setInterval(tickNote, 250);

	// ---- per view ----
	let jailUntil = 0;
	let jailVisit = false;
	const washSeen = new Set();
	let washReady = false;
	function render(v, s) {
		view = v;
		viewAt = Date.now();
		hud.classList.toggle('seated', s.mode === 'seat');
		hud.classList.toggle('watching', !!v.watching);
		bottom.hidden = !(v.table && !v.ended && (s.mode === 'seat' || v.watching));
		if (!bottom.hidden) {
			const t = v.table;
			const parts = [v.watching ? `Watching ${t.title} from the rail` : `${t.title} · ${t.stakes}`];
			if (t.leaving) parts.push('you stand up after this hand');
			seatLine.replaceChildren(parts.join(' · '), seatNote);
			tickNote();
			const keysHint = v.watching ? 'Q: back to the floor · F: sit down' : v.variant === 'roulette' ? 'E: bet where you aim · Q: stand up' : t.leaving ? 'G: stay seated · Q: fold and stand now' : 'G: get up after this hand · Q: fold and stand now';
			seatLine.append(el('small', '', ` ${keysHint} · Tab: mouse`));
			// At a tier: your pocket, and a top-up between hands.
			const P = v.players[v.you];
			if (!v.watching && t.buyIn && P && P.pocket > 0) {
				const room = t.buyIn.max - P.chips;
				const between = !(v.seats && v.seats[v.you] && v.seats[v.you].inHand && t.live);
				seatLine.append(el('small', '', ` · ${fmt(P.pocket)} in your pocket`));
				if (room > 0 && between) seatLine.append(btn(`Top up +${fmt(Math.min(room, P.pocket))} (T)`, 'small topup', () => send({ t: 'topup' })));
			}
			info.textContent = $('info').textContent;
		}
		drawLine(v);
		drawReport(v);
		// The corner panel: what you can see of everyone at the table (their face-up cards, how many
		// face down, what they drew, their bet and chips), and your own cards, the whole hand long.
		const me = v.seats && v.seats[v.you];
		const live = v.hand && v.hand.phase !== 'done';
		const here = v.at && v.table && !v.ended && (s.mode === 'seat' || v.watching);
		mycards.hidden = !here;
		if (here) {
			const card = (c, extra = '') => {
				const d = el('div', 'card' + (c == null ? ' back' : '') + extra);
				d.style.setProperty('--cx', c == null ? 0 : c >> 2);
				d.style.setProperty('--cy', c == null ? 4 : c & 3);
				return d;
			};
			const h = v.hand;
			const n = v.seats.length;
			const kids = [];
			for (let k = 1; k <= n; k++) {
				const i = (v.you + k) % n;
				const o = v.seats[i];
				if (!o || i === v.you) continue;
				const row = el('div', 'fh-opp' + (o.folded ? ' out' : '') + (live && h.toAct === i ? ' turn' : ''));
				const facts = [];
				if (o.folded) facts.push('folded');
				else if (o.busted) facts.push(`bust ${o.total ?? ''}`.trim());
				else {
					if (o.showing != null && live) facts.push(`shows ${o.showing}${o.stood ? ' · stands' : ''}`);
					if (h && h.swaps && h.swaps[i] != null && o.inHand) facts.push(h.swaps[i] ? `drew ${h.swaps[i]}` : 'stood pat');
					if (o.bet) facts.push(`bet ${fmt(o.bet)}`);
					if (o.allIn && o.inHand) facts.push('ALL IN');
					if (o.best) facts.push(o.best);
				}
				facts.push(`chips ${fmt(o.stack)}`);
				const name = el('div', 'fh-opp-name');
				name.append(el('b', '', o.name.replace(/^Bot /, '')), el('span', '', facts.join(' · ')));
				const cards = el('div', 'row');
				if (o.hole && o.hole.length) cards.append(...o.hole.map((c) => card(c)));
				row.append(name, cards);
				kids.push(row);
			}
			if (v.hand && v.variant === 'twentyone') {
				const row = el('div', 'fh-opp');
				const name = el('div', 'fh-opp-name');
				name.append(el('b', '', 'The dealer'), el('span', '', `${live ? 'shows ' : ''}${h.dealer ?? ''}`));
				const cards = el('div', 'row');
				cards.append(...h.board.map((x) => card(x)));
				row.append(name, cards);
				kids.push(row);
			}
			// Hold'em: the cards everyone shares, as big as your own.
			if (h && v.variant === 'holdem' && h.board.length) {
				const row = el('div', 'row mine');
				row.append(...h.board.map((x) => card(x)));
				kids.push(el('small', '', 'On the table'), row);
			}
			if (h && h.pot && !v.table.bank) kids.push(el('div', 'fh-pot', `Pot ${fmt(h.pot)}${me && me.put ? ` · yours ${fmt(me.put)}` : ''}${h.currentBet ? ` · to call ${fmt(Math.max(0, h.currentBet - ((me && me.bet) || 0)))}` : ''}`));
			if (me && me.hole && me.hole.length && !v.watching) {
				const drawing = !!(v.legal && v.legal.draw) && !me.folded;
				const picked = pickedCards();
				const row = el('div', 'row mine' + (me.folded ? ' out' : ''));
				row.append(
					...me.hole.map((c, k) => {
						const d = card(c, (picked.includes(k) ? ' picked' : '') + (drawing ? ' pick' : '') + (me.up && !me.up[k] ? ' hidden' : ''));
						if (me.up && !me.up[k]) d.title = 'Face down: only you see it';
						if (drawing) {
							d.title = 'Pick it to swap';
							d.setAttribute('role', 'button');
							d.addEventListener('click', () => pickCard(k) && onPick());
						}
						return d;
					}),
				);
				const grey = me.folded ? ' · folded' : me.up && me.up.some((u) => !u) ? ' · grey: only you see it' : '';
				kids.push(el('small', '', drawing ? 'Your cards: click (or aim and press E) to swap' : `Your cards${me.total != null && live ? ` · ${me.total}` : ''}${grey}`), row);
			}
			mycards.hidden = !kids.length;
			mycards.replaceChildren(...kids);
		}
		// Jail.
		const p = v.players[v.you];
		jailUntil = p && p.jailMs ? Date.now() + p.jailMs : 0;
		jailVisit = !!(p && p.visit);
		// A won pot washed dirty chips: the pop the 2D table shows.
		for (const n of v.news || []) {
			if (washSeen.has(n.id)) continue;
			washSeen.add(n.id);
			if (washReady && n.kind === 'washed') {
				const pop = el('div', 'wash-pop');
				pop.append(el('i', 'chip c-g'), ` Washed ${fmt(n.amount)}`);
				wash.append(pop);
				setTimeout(() => pop.remove(), 2400);
			}
		}
		washReady = true;
		if (!pm.hidden) drawPlayerMenu(v);
		// (Not while you type in it: a redraw would wipe the number.)
		if (!plm.hidden && !(plm.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName))) drawPlaceMenu(v);
		if (!pause.hidden) drawTabs(v);
		sleepCover.hidden = !(v.town && v.town.me && v.town.me.sleep);
		label();
	}

	// The HUD line: day and time, energy, money, who's waiting. Ticks every second between views.
	// ---- the hour's books: everyone's line, on the left, each hour ----
	let reportId = 0;
	let reportTimer = 0;
	const open = new Set(); // whose lines are opened up
	function drawReport(v) {
		const R = v.town && v.town.report;
		if (!R || R.id === reportId) return;
		reportId = R.id;
		open.clear();
		const rows = R.rows.slice().sort((a, b) => (a.seat === v.you ? -1 : b.seat === v.you ? 1 : b.net - a.net));
		const head = el('header', '');
		head.append(el('b', '', `${Town.hhmm(R.h - 1)}–${Town.hhmm(R.h)} · the town's money`), btn('×', 'x', () => (report.hidden = true)));
		const list = el('ol', '');
		for (const r of rows) {
			const li = el('li', r.seat === v.you ? 'me' : '');
			const top = el('button', 'who');
			top.append(el('span', '', r.seat === v.you ? 'You' : r.name.replace(/^Bot /, '')), el('b', r.net > 0 ? 'up' : r.net < 0 ? 'down' : '', signed(r.net)));
			const more = el('dl', '');
			for (const [k, d] of bookLines(r)) more.append(el('dt', '', k), el('dd', '', d));
			const sum = el('p', 'sum');
			sum.append(el('span', '', `💵 ${fmt(r.cash)} on hand`), el('span', '', `🏦 ${fmt(r.bank)} in the bank`));
			more.append(el('hr'), el('dt', 'net', signed(r.net)), el('dd', 'net', 'cash, all told'));
			const body = el('div', 'more');
			body.append(more, sum);
			body.hidden = true;
			top.addEventListener('click', () => {
				body.hidden = !body.hidden;
				if (body.hidden) open.delete(r.seat);
				else open.add(r.seat);
			});
			li.append(top, body);
			list.append(li);
		}
		report.replaceChildren(head, list, el('small', 'hint', 'Tab frees the mouse: click a name for the details.'));
		report.hidden = false;
		// It goes away after a while, unless you've opened someone's line (then it stays for the hour).
		clearTimeout(reportTimer);
		const hide = () => (open.size || report.matches(':hover') ? (reportTimer = setTimeout(hide, 3000)) : (report.hidden = true));
		reportTimer = setTimeout(hide, 25000);
	}

	// Your energy now: asleep, it climbs a little every second, not all at once on the hour.
	function liveEnergy(T) {
		const me = T.me;
		if (!me.sleep || me.energyExact == null) return me.energy;
		const S = Town.SLEEP[me.sleep.where];
		return Math.floor(Math.min(Town.ENERGY_MAX, me.energyExact + S.perHour * Math.max(0, hours() - T.h)));
	}

	function liveHealth(T) {
		const me = T.me;
		const rate = me.sleep ? Town.SLEEP[me.sleep.where].heal : Town.HEAL_HOUR;
		return Math.floor(Math.min(Town.HEALTH_MAX, me.health + rate * Math.max(0, hours() - T.h)));
	}

	function drawLine(v) {
		if (!v || !v.town || !v.town.me) return;
		const h = hours();
		const T = v.town;
		const me = T.me;
		const p = v.players[v.you];
		const b = v.bank && v.bank.me;
		const parts = [];
		parts.push(el('b', 'fh-time', Town.clockText(h)));
		const energy = liveEnergy(T);
		const en = el('span', 'fh-energy' + (energy <= 0 ? ' out' : energy <= 15 ? ' low' : ''));
		const bar = el('i', '');
		const fill = el('i', '');
		fill.style.width = `${Math.max(0, Math.min(100, energy))}%`;
		bar.append(fill);
		en.append('Energy ', bar, ` ${energy}`);
		if (energy <= 0) en.append(' · worn out');
		parts.push(en);
		// Your health, while you're hurt.
		const health = liveHealth(T);
		if (health < Town.HEALTH_MAX) {
			const he = el('span', 'fh-energy health');
			const hb = el('i', '');
			const hf = el('i', '');
			hf.style.width = `${health}%`;
			hb.append(hf);
			he.append('Health ', hb, ` ${health}`);
			parts.push(he);
		}
		parts.push(el('span', 'fh-cash', `💵 ${fmt(b ? b.cash : 0)}`));
		// What you've made or lost since the hour began (back to nothing on the hour).
		const bk = T.books;
		if (bk && bk.net) {
			const g = el('span', 'gain ' + (bk.net > 0 ? 'up' : 'down'), `This hour ${signed(bk.net)}`);
			g.title = bookLines(bk).map((l) => l.join(' ')).join('\n');
			parts.push(g);
		}
		if (p && p.banked) parts.push(el('span', 'bank', `🏦 ${fmt(p.banked)}`));
		// (Its line opens with Opal's word about it; before that you find out the hard way.)
		if (p && p.dirty && (!v.story || v.story.dirty)) {
			const d = el('span', 'dirty');
			d.title = 'Dirty money: bet it at a table and a won pot washes it';
			d.append(icon('dirty', 'dirty-note'), ` ${fmt(p.dirty)}`);
			parts.push(d);
		}
		if (p && p.owes) parts.push(el('span', 'owes', `You owe ${fmt(p.owes)}`));
		// Who's waiting for you with a job.
		const waits = v.jobs ? v.jobs.threads.map((t) => t.job).filter((j) => j && j.goon == null) : [];
		if (waits.length) parts.push(el('span', 'jobs-chip', waits.length === 1 ? `✉ ${waits[0].who} · ${Town.shortName(waits[0].place)}` : `✉ ${waits.length} jobs waiting`));
		// Your room at Gus's: a word only when it matters (rent due tonight, locked out, no room).
		const H = v.home;
		if (H && H.departed && !H.aboard) {
			const R = H.me;
			const hr = Town.hourOf(h);
			if (!R) {
				if (H.open && !H.full) parts.push(el('span', 'rent-chip', '🛏 No room yet'));
			} else if (R.state === 'out') parts.push(el('span', 'owes', `🛏 No home · ${fmt(H.rent)} to Gus`));
			else if (R.state === 'due' && (hr >= 20 || hr < 6)) parts.push(el('span', 'rent-chip', `🛏 Rent ${fmt(H.rent)} due 06:00`));
		}

		const key = parts.map((x) => x.outerHTML).join('');
		if (line.dataset.key !== key) {
			line.dataset.key = key;
			line.replaceChildren(...parts);
		}
		// The casino, under it.
		const bits = [];
		if (v.ended) bits.push('The game is over');
		else if (v.lastCall) bits.push('Last call: the game ends after this hand');
		else if (T.closing) bits.push('04:00: the last hands, then the casino shuts');
		else if (T.open.casino) bits.push(`The casino is open till ${Town.hhmm(Town.PLACES.casino.open[1])}`);
		else bits.push(`The casino opens at ${Town.opensAt('casino')}`);
		const ck = bits.join(' · ');
		if (clock.textContent !== ck) clock.textContent = ck;
	}

	function tick() {
		drawLine(view);
		jail.hidden = !jailUntil;
		if (jailUntil) jail.textContent = `${jailVisit ? 'A night on the house' : 'In a cell'} · out in ${mmss(jailUntil - Date.now())}${jailVisit ? '' : ' · bail and the judge: your phone (Court)'}`;
		if (view && view.town && view.town.me && view.town.me.sleep) {
			const me = view.town.me;
			const S = Town.SLEEP[me.sleep.where];
			const e = liveEnergy(view.town);
			sleepCover.textContent = `Asleep at ${S.title} · energy ${e} · +${S.perHour} an hour${liveHealth(view.town) < Town.HEALTH_MAX ? ` · health ${liveHealth(view.town)}` : ''} · ${Town.clockText(hours())} · any key wakes you`;
		}
	}
	setInterval(tick, 1000);

	return {
		el: hud,
		render,
		press,
		playerMenu,
		closePlayerMenu,
		playerMenuOpen: () => !pm.hidden,
		placeMenu,
		closePlaceMenu,
		placeMenuOpen: () => !plm.hidden,
		// The prompt under the crosshair.
		prompt(text) {
			if (prompt.textContent !== text) prompt.textContent = text;
		},
		hint(text) {
			if (hint.textContent !== text) hint.textContent = text;
		},
		flash: (text) => toast(text),
		// The map's arrow: an angle (radians, clockwise from straight ahead), or null.
		arrow(a, text = '') {
			arrowBox.hidden = a == null;
			if (a == null) return;
			arrowGlyph.style.transform = `rotate(${a}rad)`;
			if (arrowText.textContent !== text) arrowText.textContent = text;
		},
		// The pause menu. `first`: the cover before you've walked in.
		pause(on, first = false) {
			pause.hidden = !on;
			go.textContent = first ? 'Walk in' : 'Resume';
			if (on) {
				mute.checked = !isMuted();
				if (view) drawTabs(view);
			}
		},
		paused: () => !pause.hidden,
		// C: the pause menu, on the You tab.
		sheet() {
			showTab('controls');
		},
		onYou: () => tab === 'you',
		freeCursor(on) {
			hud.classList.toggle('free', on);
		},
		myCardsAt(x, y) {
			const r = mycards.getBoundingClientRect();
			return !mycards.hidden && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
		},
	};
}
