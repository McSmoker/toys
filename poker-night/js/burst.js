// How a job ended (the fight itself is fps-fight.js): a stamp across the screen for a moment, coins to the dirty
// money in the top line, and a mug shot if you went up a level. It takes nothing: you walk on behind it.
import { el, fmt } from './ui.js';
import { mugshot } from './ui-crime.js';
import { duration } from './bank.js';
import { play } from './sound.js';

const STAMP_MS = { ok: 2300, miss: 3200 };

export function makeStamp() {
	const root = el('div', 'burst');
	root.hidden = true;
	root.setAttribute('role', 'status');
	document.body.append(root);
	let job = 0; // the one you're on, or were a moment ago
	let timer = 0;

	// How it ended, from the host's record of it.
	function over(c, v) {
		const s = el('div', 'fh-stamp ' + (c.ok ? 'ok' : 'miss'));
		const what = c.ok ? `Dirty money: it buys nothing until you've won with it.${c.xp ? ` +${c.xp} XP.` : ''}` : `Knocked out. The take is gone. ${duration(c.ms)} in a cell.`;
		s.append(el('b', '', c.ok ? `+${fmt(c.amount)}` : 'CAUGHT'), el('small', '', what));
		root.replaceChildren(s);
		root.hidden = false;
		play(c.ok ? 'chips' : 'siren');
		if (c.ok) coins(s);
		clearTimeout(timer);
		timer = setTimeout(() => {
			root.hidden = true;
			if (c.levelUp) mugshot(v.players[v.you], c.levelUp);
		}, c.ok ? STAMP_MS.ok : STAMP_MS.miss);
	}
	function render(v) {
		const P = v.jobs && v.jobs.play;
		if (P) return void (job = P.id);
		if (!job) return;
		const c = ((v.bank && v.bank.crimes) || []).find((x) => x.job === job && !x.goon);
		job = 0;
		if (c) over(c, v); // (none: the job is still open)
	}
	return { render };
}

// Coins from the stamp to the dirty money in the top line.
function coins(from) {
	const to = document.querySelector('.fh-line .dirty') || document.querySelector('.fh-cash');
	if (!to) return;
	const a = from.getBoundingClientRect();
	const b = to.getBoundingClientRect();
	const x = a.left + a.width / 2;
	const y = a.top + a.height / 2;
	for (let k = 0; k < 7; k++) {
		const c = el('i', 'fh-coin');
		c.style.left = `${x}px`;
		c.style.top = `${y}px`;
		document.body.append(c);
		const dx = b.left + b.width / 2 - x + (Math.random() - 0.5) * 20;
		const dy = b.top + b.height / 2 - y;
		c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(1.2)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) scale(0.6)`, opacity: 0.2 }], { duration: 750 + k * 70, easing: 'ease-in', delay: k * 50 }).onfinish = () => c.remove();
	}
}
