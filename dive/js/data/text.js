// Every word on the screen. {a} {b} are names, {l} a list of names, {n} {m} numbers, {f} a fish.
export const TITLE = 'Is Everyone On?';
export const SUB = 'Four divers, one small boat, five days. The best fish are deep, they bleed, and something down there follows blood.';
export const CPU_NAMES = ['Marrow', 'Ossie', 'Dune', 'Pell', 'Harker', 'Wim', 'Tilly', 'Sorrel', 'Bram', 'Jonna'];
export const PALE = 'You drowned.';
export const cash = (n) => '$' + n;
export const HOSE = { end: 'End of your hose', pulled: 'You are being pulled in', off: 'One breath. Remember where your hose is.', on: 'Air.', pop: 'The hoses are off. One breath.', empty: 'The hose of {a}. Nobody on it.' };
export const DAY = { first: 'Day {n} of {m}', lead: 'Day {n} of {m}. {l} ahead with {c}.', last: 'The last day. {l} ahead with {c}.' };
// on the way out, one after the other: [second, text]
export const LESSONS = [
	[1.5, 'Get on a call together. Nobody else will tell you what is behind you.'],
	[6.5, 'Deeper fish are worth more. A fish only counts once it is aboard, in your crate.'],
	[12, 'Fish on your belt bleed. Something down there follows blood. You hear it first.'],
	[17, 'Your hose gives you endless air, but it ends. Past that you have one breath.'],
	[21, 'If it takes a friend, shoot it. You have about four seconds.'],
	[25, 'After about five minutes a horn sounds. From then on anyone aboard may leave.'],
];
export const CAN = {
	climb: 'E  climb aboard', unhook: 'Hold E  unhook and go on one breath ({n} s)', hookup: 'Hold E  hook up to your hose', pull: 'Hold E  pull in {a}', clip: 'Hold E  hang a fish on their belt', take: 'Hold E  take the fish', haul: 'Hold E  haul up the anchor', anchor: 'Hold E  drop the anchor', engine: 'Hold E  start the engine', stuck: 'The anchor is still down', tide: 'Too shallow over the sandbar. Wait for the horn.',
};
export const KEYS = {
	sit: 'Mouse  look around', helm: 'A D  steer', deck: 'Space  jump in over the side you look at', water: 'WASD  swim    Space C  up, down    Shift  faster', gun: 'Click  shoot    Right mouse  aim    F  torch', hooked: 'Hold click  haul it in    X  cut the line', belt: 'G  drop a fish    Hold G  drop them all', drowned: 'Click  call like it does    F  flick a pale torch', ready: 'ready', left: 'They are gone. Watch the lamp.',
};
export const HORN = 'The horn. The tide is in, and the deep ones are rising.';
export const FATE = { home: 'got home', left: 'left behind', taken: 'taken', air: 'ran out of air' };
export const TRUTH = {
	engineWet: '{a} started the engine while {l} still swam.', engine: '{a} started the engine. Everyone still alive was aboard.', alone: 'Nobody started the engine. The boat left by itself.', anchor: '{a} got the anchor up with {l} in the water.', anchorDown: '{a} dropped the anchor again.', pull: '{a} pulled {b} in by the hose, {n} metres.', empty: '{a} pulled in the hose of {b}. Nobody was on it.', save: '{a} shot it off {b}.', clip: '{a} hung a {f} on {b}. It never got aboard.', clipKept: '{a} hung a {f} on {b}, and {b} brought it home to their own crate.',
	fed: 'It caught {n} fish of its own while you were out.', fake: '{a}, drowned, made its call {n} times.', flick: '{a}, drowned, flicked a pale torch {n} times.', watched: '{n} close enough to help when it took {a}.', left: '{a} was {n} metres from the ladder when it closed.', calls: 'It called {n} times. {m} other calls were not it.',
};
export const TRUTH_ONE = { fed: 'It caught one fish of its own while you were out.', fake: '{a}, drowned, made its call once.', flick: '{a}, drowned, flicked a pale torch once.', watched: 'One diver was close enough to help when it took {a}.', calls1: 'It called {n} times. One other call was not it.', calls0: 'It called {n} times. Every call was real.' };
export const AWARDS = {
	hero: 'Shoots first, asks later', rat: 'Generous with other people\'s blood', mule: 'Carried someone else\'s shopping', choir: 'Best voice, dead or alive', lamp: 'This little light of mine', engine: 'Is everyone on? ...Yeah.', deepest: 'Knows the floor personally', shallow: 'Had a lovely paddle', bait: 'Smells delicious', late: 'Will take the next one', lungs: 'Thought gauges were a suggestion',
	litter: 'Feeds the wildlife', commuter: 'Loves a ladder', winch: 'Arms like an anchor chain', tug: 'Caught the biggest one: a friend', breath: 'Who needs a hose', crowd: 'The reef will remember', dry: 'Was also there',
};
export const END = { won: '{l} won', many: '{l} share it', drowned: 'Nobody got home. The drowned win.', nobody: 'Nobody got home.' };
export const fill = (t, o) => t.replace(/\{(\w)\}/g, (m, k) => o[k] ?? m);
export const names = (l) => (l.length < 2 ? l[0] || 'nobody' : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
