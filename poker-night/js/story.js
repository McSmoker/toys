// The story (The family business, 12-23): the town opens one part at a time, and someone writes to you
// when it does. Everyone in town is family, and Opal looks after you. No DOM, no network: room.js
// steps it on the town's clock (step), and jobs.js keeps the threads it writes in.
//
// Each player has their own copy, and a beat comes from what you did: the welcome when you step off
// the train, then the practice job, the catch (dirty money) and straight on to the back room (the card
// room: players and bots only, Opal just sends you), so the whole loop is seen once: crime, cards, clean
// money. Up from the table, Lou and Walt; then the first goon, the casino, Gus and the chair. Only two
// wait for the town clock: the casino (20:00) and Gus (06:00 on day 2). Until its beat a part stays shut
// or quiet.
//
// A beat also tells the page where its arrow goes ({ kind: 'beat' } in the news).
import * as Town from './town.js';
import * as Life from './life.js';
import * as B from './bank.js';
import * as Home from './home.js';
import * as Gang from './gang.js';
import * as Jobs from './jobs.js';

// The poster in the carriage: the one thing you read before you arrive.
export const POSTER = {
	title: 'You are family',
	lines: ['Your contact in town is Opal. She will meet you on the platform.', 'Family never lifts a hand against family.', 'What the animals do is their own business.'],
};
// Town hours: an hour is a real minute.
// skip: whoever hasn't played a hand in the back room by then gets their next jobs anyway (nobody to
// play with, or they went for a walk). Bots don't get the lesson: theirs come after `work`.
export const WAIT = { welcome: 0, dirty: 0.06, work: 0.2, skip: 3 };
export const LINES = {
	welcome: ["You made it. I'm Opal. I look after the family's business in this town, and now I look after you.", "I'm on the platform, right in front of you. Come and say hello."],
	walk: "There you are. Let's see your hands. Lou's market is just up the street. Walk with me.",
	again: 'Try again. You would have been arrested!',
	lessons: ["Start with the flour. Click to hit it. F is the slow, heavy one.", "Now the shop boy. Yellow means a jab is coming: hold the right button and block it.", "Red goes straight through your guard. Step aside when he winds up, or press Space."],
	push: 'You can always walk out of the door with what you have, or grab the next bag and meet the next guard. Today, grab it.',
	done: "That's the work. Next time a knockout is real: they take the lot and you do time. And eat something when you're hurt.",
	dirty: "That money's dirty. Nobody in town will take it, not even for a coffee.",
	room: "So play cards with it. There's a back room behind the Alley, family only, open any hour. Follow the arrow and take a seat at the Hold'em table. Somebody will join you.",
	lost: "Lost that one? It was only dirty money. Win a pot and what you put in comes back clean. Play another.",
	clean: "See that? You won, so what you put in came back clean. Crime, cards, clean money: that's the whole business. Get up when you've had enough. There's more work.",
	Lou: "Opal says you're good. Walt's been taking my stock. Get it back.",
	Walt: 'Lou waters down his gin and I pay full price. Take some back.',
	goon: "Heard you're going places. Family can't rob family, right? Good thing I'm not family. I'm right behind you: turn round and press E.",
	goons: ['Your other goon talks about you. Room for one more?', "They say you've got the run of the town now. I'm in.", "I hear you're short a pair of hands. I've got two."],
	wash: "The casino's open. Same trick as the back room, but it's the house's money you're after. Lose and it's gone. Win and it comes back clean.",
	gus: 'Saw you had nowhere to sleep. I have rooms. Sixty a day, clean money. Come and see me.',
	chair: "There's one chair at the head of this family. Walt keeps something under the bar. Two thousand, clean. I never told you.",
};

// The old tests (allHours) have no story: the town is open and people write from the start.
export const on = (room) => !!room.story;
const storyOf = (s) => s.story || (s.story = { from: null, practised: null, heard: {} });
export const heard = (s, beat) => !!(s && s.story && s.story.heard[beat] != null);
const crew = (s) => !!s && !s.townie;

// Beat `beat` reaches seat i: noted once, and the page points at `point` ({ contact }, { table } or
// { place }).
function mark(room, i, beat, h, point = null) {
	const s = room.seats[i];
	storyOf(s).heard[beat] = h;
	if (!Life.isBotSeat(s)) B.noteNews(room, { kind: 'beat', beat, point, only: [i] });
}

export function step(room, now = Date.now()) {
	if (!on(room) || room.ended) return;
	const h = Life.hoursNow(room, now);
	const casino = Town.isOpen('casino', h) && !room.closing;
	room.seats.forEach((s, i) => {
		if (!crew(s) || s.dead || Home.aboard(s, now)) return;
		const S = storyOf(s);
		if (S.from == null) S.from = h;
		const due = (beat) => S.heard[beat] == null;
		if (due('welcome')) {
			if (h < S.from + WAIT.welcome) return;
			// She meets you on the platform and walks you there (greet). Bots go straight to the shelf.
			Jobs.give(room, i, 'Opal', 'shoplift', LINES.welcome, now, { practice: true, meet: Life.isBotSeat(s) ? null : 'station' });
			mark(room, i, 'welcome', h, { contact: 'Opal' });
		}
		if (S.practised == null) return;
		if (due('dirty') && h >= S.practised + WAIT.dirty) {
			Jobs.tell(room, i, 'Opal', [LINES.dirty, LINES.room], now);
			mark(room, i, 'dirty', h);
			mark(room, i, 'room', h, { table: 'holdem' });
		}
		// Their first hands there (bank.js settleRound notes them in s.carded).
		const C = s.carded;
		if (due('work') && C && due('clean') && s.washed > 0) {
			Jobs.tell(room, i, 'Opal', LINES.clean, now);
			mark(room, i, 'clean', h);
		} else if (due('work') && C && due('lost') && due('clean') && C.net < 0) {
			Jobs.tell(room, i, 'Opal', LINES.lost, now);
			mark(room, i, 'lost', h);
		}
		// More work once they're up from the table.
		const up = !room.tables.some((t) => t.g.seats[i]);
		if (due('work') && (C ? up : h >= S.practised + workWait(s))) {
			// Lou, and when you're done with him Walt: each asks you to rob the other. (Opal had her turn.)
			Jobs.give(room, i, 'Lou', 'barburg', LINES.Lou, now);
			Jobs.meet(s, 'Walt', h).first = { kind: 'shoplift', line: LINES.Walt };
			mark(room, i, 'work', h);
		}
		if (due('wash') && !due('work') && casino && B.dirty(s) > 0 && !Jobs.playing(room, i)) {
			Jobs.tell(room, i, 'Opal', LINES.wash, now);
			mark(room, i, 'wash', h, { table: 'roulette' });
		}
		if (due('gus') && Home.gusOpen(room, h)) {
			if (!s.home) Jobs.tell(room, i, 'Gus', LINES.gus, now);
			mark(room, i, 'gus', h, s.home ? null : { place: 'motel' });
		}
		if (due('chair') && B.levelOf(B.xpOf(s)) >= B.GUN.level) {
			Jobs.tell(room, i, 'Opal', LINES.chair, now);
			mark(room, i, 'chair', h, { place: 'bar' });
		}
	});
	// A goon for every level climbed: it writes, and it's there.
	for (const [i, g] of Gang.recruit(room, now)) {
		const s = room.seats[i];
		const first = !heard(s, 'goon');
		Jobs.tell(room, i, `goon:${g.animal}`, first ? LINES.goon : LINES.goons[room.rand(LINES.goons.length)], now, { goon: g.animal });
		if (first) mark(room, i, 'goon', h);
	}
}

const workWait = (s) => (Life.isBotSeat(s) ? WAIT.work : WAIT.skip);

// E on Opal at the platform: no job yet, only hello. From here she walks you to the market.
export function greet(room, i, now = Date.now()) {
	const s = room.seats[i];
	const t = s && Jobs.threadOf(s, 'Opal');
	if (!t || !t.job || t.job.meet !== 'station') throw new Error('Opal has met you already.');
	const here = Life.placeOf(room, i);
	if (here != null && here !== 'station') throw new Error('Opal is waiting on the platform.');
	t.job.meet = 'walk';
	Jobs.tell(room, i, 'Opal', LINES.walk, now);
}
// Opal, after the practice job (jobs.js settle).
export function practised(room, i, now = Date.now()) {
	const s = room.seats[i];
	Jobs.tell(room, i, 'Opal', LINES.done, now);
	storyOf(s).practised = Life.hoursNow(room, now);
}
// What Opal says while you practise.
export function lesson(play) {
	if (!play.practice) return null;
	if (play.phase === 'choice') return LINES.push;
	return `${play.tries ? `${LINES.again} ` : ''}${LINES.lessons[play.hits] || ''}`;
}

// When a message is next due to a person, in real ms, or 0 (the host looks again then). The beats on
// the hour come with the clock's own ticks.
export function nextWake(room, now = Date.now()) {
	if (!on(room) || room.ended || room.town.clock.frozen) return 0;
	const h = Life.hoursNow(room, now);
	let next = Infinity;
	for (const s of room.seats) {
		if (!crew(s) || Life.isBotSeat(s) || s.dead || Home.aboard(s, now)) continue;
		const S = storyOf(s);
		if (S.heard.welcome == null) next = Math.min(next, (S.from ?? h) + WAIT.welcome);
		if (S.practised != null && S.heard.dirty == null) next = Math.min(next, S.practised + WAIT.dirty);
		if (S.practised != null && S.heard.work == null && !s.carded) next = Math.min(next, S.practised + WAIT.skip);
		if (s.goonAt != null) next = Math.min(next, s.goonAt);
	}
	return next === Infinity ? 0 : now + Math.max(0, next - h) * Town.HOUR_MS;
}

// What the page needs to know: which parts are open. null: no story, everything is.
export function storyView(room, viewer) {
	const s = room.seats[viewer];
	if (!on(room) || !crew(s)) return null;
	return Object.fromEntries(['welcome', 'dirty', 'work', 'goon', 'wash', 'room', 'gus', 'chair'].map((b) => [b, heard(s, b)]));
}
