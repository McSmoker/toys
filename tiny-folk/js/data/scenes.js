// Every night result, acted out in two or three funny versions. The result is already decided; these only show it.
// The one who does it ("a") starts on the left, the other ("b") on the right, five of each. The stage turns them round if needed.
// A scene is a script: one line for each thing, "second who what ...". Written for 7 seconds and stretched to fit.
//   who: a, b, one of them (a0..a4), a few (b1-3), or * for the stage
//   to dur x z shape gap | ring dur x z radius angle turns | do pose | face name | hold thing | bub icon | look x z | y height dur
//   poof (changes sides) | ride who | hide | show | back | front
//   * prop id type x z key=n.. | move id dur x z key=n.. | gone id | fx type x z | snd name | hit power
export const GEAR = { feast: [0, 0], raid: [1, 0], wall: [1, 2], theft: [3, 2], charm: [3, 1], guest: [0, 3], swap: [3, 3], none: [-1, -1] };
const RAW = {
	feast: {
		'the long table': `
0 * prop tab table -2 0.2
0 * prop tab2 table 0 0.2
0 * prop tab3 table 2 0.2
0 a to 1 -2.35 -0.95 x 0.95
0 b to 1 2.35 -0.95 x 0.95
1 a look 0 9
1 b look 0 9
1 a do eat
1 b do eat
1 a face happy
1 b face happy
1.2 * snd munch
2.4 * snd munch
2.6 a0 bub 🍗
3.4 a do cheer
3.4 b do cheer
3.4 a hold mug
3.4 b hold mug
3.4 * snd cheer
3.6 * fx hearts 0 0
4.6 * snd jig
4.7 * fx hearts 1 0.5
5 a do dance
5 b do dance
5 b4 do lie
5 b4 face sleep
5 b4 bub 💤`,
		'the enormous cake': `
0 * prop cake cake -5 0 y=1.35
0 a do carry
0 a to 2 -0.6 0 mob 0.8
0 * move cake 2 -0.4 0 y=1.35
0.6 b face shock
0.6 b2 bub ❗
2 * move cake 0.35 0 0 y=0
2.35 * hit 1
2.35 * snd thud
2.35 * fx dust 0 0
2.3 a to 0.6 -2.5 0 z 0.9
2.6 b do cheer
2.6 b face love
2.6 * snd cheer
3.2 b to 0.6 1.9 0 z 0.7
3.4 a to 0.5 -1.9 0 z 0.7
3.6 b do eat
3.9 a do eat
4 * snd munch
4 * fx crumbs 0 0
5 * snd munch
5 * fx crumbs 0 0
5.4 * gone cake
5.4 * fx hearts 0 0
5.4 * snd burp
5.4 a do lie
5.4 a face love
5.4 b do cheer`,
		'round the fire': `
0 * prop fire fire 0 0
0 a ring 5.6 0 0 2.5 0 1.1
0 b ring 5.6 0 0 2.5 0.5 1.1
0.8 a do dance
0.8 b do dance
0.8 a face happy
0.8 b face happy
1 * snd jig
2 * fx hearts 0 0
3 * snd jig
3.5 * fx hearts 0.5 0
4.8 b0 face dizzy
5.6 a do cheer
5.6 b do cheer
5.6 * snd cheer
5.6 * fx stars 0 0`,
	},
	raid: {
		'the flying table': `
0 * prop tab table 2.6 0 s=0.8
0 b to 0.5 2.6 -1 x 0.85
0 b look 0 9
0.5 b do eat
0 b face happy
0.4 * snd munch
0 a do angry
0 a face angry
1 * snd horn
1.4 a do charge
1.5 a to 1 1.7 0.3 mob 0.9
2.1 b face shock
2.1 b do shock
2.45 * hit 3
2.45 * snd crash
2.45 * move tab 1.5 8 -5 arc=5 r=9
2.45 * fx dust 2.4 0
2.45 * fx crumbs 2.6 0
2.5 b do flee
2.5 * snd scream
2.5 b3-4 to 2 8 2.5 z 1.2
2.5 b0-2 to 0.6 3.6 1.2 x 0.8
3.3 b0 ride a0
3.4 b1 ride a1
3.5 b2 ride a2
3.3 a0-2 do carry
3.3 a face smug
3.3 b face sad
3.6 a to 2.8 -5.2 0 mob 1
3.8 * snd laugh
4 a3-4 do cheer`,
		'they knocked first': `
0 * prop hut tent 3.8 -1.4
0 b to 0.6 3.4 0.8 x 0.8
0 b do dance
0 b face happy
0 a to 1.4 -0.2 0.8 z 0.8
1.5 a0 do wave
1.5 a face happy
1.6 a0 bub 👋
1.5 * snd hello
2 b do wave
2.1 b1 bub 👋
2.2 * snd hello
3.1 a face angry
3.1 a do angry
3.1 a0 bub ⚔️
3.1 * snd sting
3.4 b face shock
3.4 b do shock
3.9 a do charge
3.9 a to 0.45 2.8 0.8 mob 0.8
4.3 * hit 3
4.3 * snd crash
4.3 * fx dust 3 1
4.35 * move hut 1.2 9 -6 arc=5 r=7
4.4 * snd scream
4.4 b2-4 do flee
4.4 b2-4 to 1.6 8 1 z 1
4.5 b0 ride a0
4.6 b1 ride a1
4.5 b face sad
4.5 a do carry
4.5 a face smug
4.8 a to 2 -4.8 0.5 mob 0.9
5 * snd laugh`,
		'bowling': `
0 b to 0.8 3.2 0 pins 0.8
0 b do eat
0 b face happy
0 b hold mug
0 * prop ball turnip -3 0
0 a to 0.8 -4.4 0 mob 0.8
0.9 a do push
0.9 a face sly
1 a0 bub 🎳
1.6 * snd roll
1.6 a to 0.5 -3.4 0 mob 0.8
1.7 * move ball 1.2 3.2 0 r=7
2.4 b face shock
2.4 b do shock
2.8 * hit 3
2.8 * snd crash
2.8 * snd scream
2.8 b do tumble
2.8 b to 0.9 4.4 0 mob 1.5
2.9 * move ball 1 10 -2 r=5
2.8 * fx stars 3.2 0
2.9 a do cheer
3 * snd cheer
3.7 b do dizzy
3.7 b face dizzy
3.9 a do charge
3.9 a to 0.8 3.6 0 mob 1.4
4.7 b0 ride a0
4.8 b1 ride a1
4.9 b2 ride a2
4.7 a do carry
4.7 a face smug
5 a to 2 -4.8 0 mob 1
5.1 * snd laugh`,
	},
	wall: {
		'splat': `
0 * prop w wall 1.4 0
0 b to 0.6 1.9 0 z 0.95
0.4 b y 1.75 0.3
0.7 b do guard
0.7 b face flat
0 a do angry
0 a face angry
0.9 * snd horn
1.2 a do charge
1.2 a to 1.1 0.75 0 z 0.95
2.3 * hit 3
2.3 * snd splat
2.3 a do splat
2.3 a face dizzy
2.3 * fx stars 0.8 0
2.3 * fx dust 0.9 0
3 b do laugh
3 b face happy
3.1 * snd laugh
3.3 * snd slide
4 a do lie
4 * snd thud
4.9 a do dizzy
5 a face sad
5.1 a to 1.9 -5 0 mob 1
5.2 b2 bub 👋
5.2 b do wave`,
		'the ladder': `
0 * prop w wall 1.4 0
0 b to 0.6 1.9 0 z 0.95
0.4 b y 1.75 0.3
0 * prop l ladder -4 0.4 y=1.3 r=1.57
0 a do carry
0 a face sly
0 a to 1.5 0 0.4 x 0.8
0 * move l 1.5 0 0.4 y=1.3 r=1.57
1.5 * move l 0.5 0.75 0 y=0 r=-0.25
1.7 a to 0.4 -1.1 0 z 0.8
2 * snd thud
2.2 a2 do climb
2.2 a2 to 1.2 0.6 0 z 0
2.2 a2 y 1.7 1.2
2.3 * snd climb
3 b2 do wave
3.2 b2 bub 👋
3.4 a2 face shock
3.7 b2 do push
3.9 * move l 0.8 -0.4 0 y=0 r=1.5
3.9 a2 do tumble
3.9 a2 to 0.8 -2.6 0 z 0
3.9 a2 y 0 0.8
3.9 * snd scream
4.7 * hit 3
4.7 * snd crash
4.7 * fx dust -1.5 0
4.7 * fx stars -1.5 0
4.7 a do lie
4.7 a face dizzy
4.9 b do laugh
4.9 b face happy
4.9 * snd laugh
5.7 a do dizzy
5.8 a to 1.2 -4.8 0 mob 1
5.8 a face sad`,
		'the flower pot': `
0 * prop w wall 1.4 0
0 b to 0.6 2.3 0 z 0.95
0.6 b do lie
0.6 b face sleep
0 a to 1.1 0.2 0 z 0.8
0 a face angry
1.3 a2 do push
1.3 * snd knock
1.4 a2 bub ✊
2 b2 do stand
2.1 * snd knock
2.2 b2 to 0.4 1.8 0 z 0.95
2.2 b2 y 1.75 0.4
2.4 b2 face flat
2.7 b2 bub ❓
2.9 a do angry
2.9 * snd horn
3.4 b2 do push
3.5 * prop pot pot 0.95 0 y=2.6
3.6 * move pot 0.45 0.2 0 y=1.3
4.05 * hit 2
4.05 * snd pot
4.05 * gone pot
4.05 * fx dust 0.2 0
4.05 * fx stars 0.2 0
4.05 a do shock
4.05 a face shock
4.06 a2 do dizzy
4.06 a2 face dizzy
4.7 b2 do laugh
4.7 b2 face happy
4.7 * snd laugh
5 a do flee
5 a2 do dizzy
5 a to 1.8 -5 0 mob 1
5 * snd scream`,
	},
	theft: {
		'under the wall': `
0 * prop w wall 0.8 0
0 b to 0.6 2.8 0 z 0.95
0.6 b do guard
0 b face flat
0 b look -9 0
0 a do sneak
0 a face sly
0 a to 1.2 -2.4 0 mob 0.8
1.2 a y -1.9 0.5
1.2 * snd dig
1.3 * fx dust -2.4 0
1.7 * prop m mound -2.2 0
1.7 * move m 1.6 4.4 0
1.7 a to 1.6 4.4 0 mob 0.9
2.2 * snd dig
2.7 b1 bub ❓
3.4 a y 0 0.3
3.4 * gone m
3.4 * fx dust 4.4 0
3.4 * snd pop
3.8 b1 ride a1
3.9 b3 ride a3
3.8 b1 face shock
3.8 b3 face shock
3.8 a do carry
4 a to 2.6 -4.8 3 mob 0.9
4 * snd tiptoe
5.3 b look 9 0
5.3 b do shock
5.3 b face shock
5.3 b0 bub ❗
5.5 * snd scream`,
		'a perfectly normal bush': `
0 * prop w wall 4 -0.6 s=0.8
0 * prop bush bush -4.4 0.6
0 a hide
0 b to 0.6 2.6 0.6 z 0.9
0.5 b do guard
0 b face flat
0 b look 0 9
0.7 * move bush 0.6 -2.8 0.6 arc=0.3
0.7 * snd rustle
1.4 b look -9 0
1.4 b1 bub ❓
2.1 b look 0 9
2.3 * move bush 0.6 -0.8 0.6 arc=0.3
2.3 * snd rustle
3 b look -9 0
3 b1 bub 🌳
3.6 b look 0 9
3.8 * move bush 0.35 2.3 0.6 arc=0.8
4.1 * hit 2
4.1 * snd pop
4.1 * snd scream
4.1 * fx leaves 2.4 0.6
4.1 b1-3 hide
4.2 b do shock
4.2 b face shock
4.2 b look 0 0
4.4 * move bush 2.2 -6 0.6 arc=0.5 r=0.4
4.4 * snd tiptoe
4.8 b0 bub ❗`,
		'special delivery': `
0 * prop w wall 1 -1.9 s=0.75
0 * prop box box -4 0.4
0 a1-4 hide
0 b to 0.6 3.4 0.4 z 0.9
0 b face flat
0 a0 to 0.3 -4.9 0.4 z 0
0.3 a0 do push
0.3 a0 face sly
0.4 * move box 1.4 0.9 0.4
0.4 a0 to 1.4 -0.2 0.4 z 0
0.4 * snd slide
1.9 a0 do bow
1.9 * snd hello
1.9 a0 bub 🎁
2.4 a0 to 0.8 -3 0.4 z 0
2.5 b face love
2.5 b do cheer
2.6 * snd cheer
2.8 b to 0.6 2.4 0.4 z 0.7
3.7 * hit 2
3.7 * snd pop
3.7 * gone box
3.7 * fx crumbs 0.9 0.4
3.6 a1-4 to 0.05 1 0.4 mob 0.8
3.7 a1-4 show
3.7 a1-4 do cheer
3.7 a face sly
3.75 b face shock
3.75 b do shock
3.8 * snd scream
4.3 b1 ride a1
4.4 b2 ride a2
4.5 b3 ride a3
4.3 a1-4 do carry
4.6 a to 2.2 -4.8 0.4 mob 1
4.6 * snd laugh
5 b0 do cry
5 b4 do cry
5 b face sad`,
	},
	charm: {
		'a flower for the captain': `
0 b do angry
0 b face angry
0 b to 1.2 1.4 0 z 0.95
0.1 * snd march
0 a do sneak
0 a to 1.2 -2 0 z 0.95
1.3 a2 to 0.6 0.1 0 z 0
1.3 a2 hold flower
2 a do bow
2 * snd hello
2.1 a2 bub 🌸
2.8 b2 do shy
2.8 b2 face love
2.8 b2 hold none
2.8 * fx hearts 1.4 0
2.9 * snd aww
3.6 b do shy
3.6 b face love
3.6 b hold none
3.7 * fx hearts 1.4 0.5
3.7 * snd aww
4.6 b1-3 poof
4.6 * snd poof
4.6 * hit 1
4.6 * fx poof 1.4 0
4.7 b do shock
4.7 b face shock
4.71 b1-3 do cheer
4.71 b1-3 face happy
4.7 a do cheer
5.2 b1-3 to 1.8 -3.6 0 mob 1
5.2 a to 1.8 -5 0 mob 1
5.2 * snd laugh`,
		'now you see them': `
0 b to 1 2 0 z 0.95
0 b face angry
0 * prop c curtain -1 -1.4
0 a to 0.9 -3 0.6 z 0.9
0 a face sly
1 a0 do bow
1 * snd drum
1.2 a0 bub 🎩
1.7 b face flat
1.7 b1-3 to 1 -1 -0.5 x 0.6
2.8 * move c 0.4 -1 0.3
2.8 a0 do cheer
3 * snd drum
4 b1-3 poof
4 * hit 2
4 * snd poof
4 * fx poof -1 0.2
4.1 * gone c
4.1 b do shock
4.1 b face shock
4.11 b1-3 do cheer
4.11 b1-3 face happy
4.1 * fx stars -1 0
4.2 a do cheer
4.3 * snd cheer
4.6 b4 bub ❗
5.2 b1-3 to 1.8 -3.6 0 mob 1
5.2 a to 1.8 -5 0 mob 1`,
	},
	guest: {
		'caught with a spoon': `
0 * prop tab table -1.6 0 s=0.8
0 a to 0.6 -1.6 -1 x 0.8
0 a look -9 -5
0.6 a do laugh
0 a face happy
0 b do sneak
0 b face sly
0.3 b to 2 0.9 0.2 z 0.85
0.4 * snd tiptoe
2.4 b look -9 4
2.5 b2 do eat
2.5 * snd munch
3 a look 0 9
3 a do stand
3 * snd sting
3 b do shock
3 b face shock
3.1 b2 bub ❗
4 a2 do wave
4 a2 bub 🍲
4 * snd hello
4.5 b do eat
4.5 b face love
4.5 * snd munch
4.6 * fx hearts 0.9 0.2
5.4 b1-3 poof
5.4 * snd poof
5.4 * fx poof 0.9 0.2
5.5 b do shock
5.51 b1-3 do cheer
5.5 a do cheer
5.5 * snd cheer`,
		'the soup smells too good': `
0 * prop pot pot -2 0 s=2.2
0 a ring 0.8 -2 0 1.8 0 0.1
0.8 a do dance
0 a face happy
0 b do sneak
0 b to 1.5 2.4 0 z 0.9
0 b face sly
0.2 * snd tiptoe
1.6 * fx smell -1 0
1.8 b face love
2 b2 bub 🍲
2 * snd aww
2.2 b do float
2.2 b to 1.8 0.6 0 z 0.8
2.2 b y 0.7 0.6
2.4 * fx smell 0 0
3.8 b y 0 0.3
4.1 * snd thud
4.1 b do eat
4.2 * snd munch
5 b1-3 poof
5 * snd poof
5 * fx poof 0.5 0
5.1 b do shrug
5.11 b1-3 do dance
5.1 a do cheer
5.1 * snd cheer
5.2 * fx hearts -1 0`,
	},
	swap: {
		'same idea': `
0 * prop ha tent -4.6 -2.2
0 * prop hb tent 4.6 -2.2
0 a do sneak
0 b do sneak
0 a face sly
0 b face sly
0 a to 2.4 3.6 1.1 x 0.8
0 b to 2.4 -3.6 -0.3 x 0.8
0 * snd tiptoe
1.1 a2 bub 👋
1.2 b2 bub 👋
1.2 * snd hello
2.5 a hold sack
2.5 b hold sack
2.5 * snd pop
2.9 a to 2 -3.6 1.1 x 0.8
2.9 b to 2 3.6 -0.3 x 0.8
2.9 * snd tiptoe
5 a do shock
5 b do shock
5 a face shock
5 b face shock
5 * snd scream
5 a1 bub ❗
5 b1 bub ❗
5.8 a do shrug
5.8 b do shrug
5.8 a face flat
5.8 b face flat`,
		'backing into each other': `
0 a do sneak
0 b do sneak
0 a hold sack
0 b hold sack
0 a face sly
0 b face sly
0 a back
0 b back
0 a to 2.6 -0.5 0 z 0.95
0 b to 2.6 0.5 0 z 0.95
0 * snd tiptoe
1.3 * snd tiptoe
2.6 * hit 1
2.6 * snd thud
2.6 a do stand
2.6 b do stand
2.6 a face flat
2.6 b face flat
3.5 a front
3.5 b front
3.8 a do shock
3.8 b do shock
3.8 a face shock
3.8 b face shock
3.8 * snd scream
3.8 * hit 2
3.8 a2 bub ❗
3.8 b2 bub ❗
4.5 a do flee
4.5 b do flee
4.5 a to 1.4 5 1.2 mob 1
4.5 b to 1.4 -5 -0.6 mob 1
4.5 * fx dust 0 0
5.9 a2 bub ❓
5.9 b2 bub ❓`,
	},
	none: {
		'the tumbleweed': `
0 a to 1.4 -1.7 0 z 0.95
0 b to 1.4 1.7 0 z 0.95
0 a face flat
0 b face flat
2 * prop tw weed 0 -7
2 * move tw 3 0 7 arc=0.9 r=12
2 * snd wind
2.6 a2 bub 💬
3.4 b2 do shrug
3.5 * snd cough
4.4 a do shrug
4.4 b2 do stand
5.2 b do wave
5.2 a do wave
5.3 * snd hello`,
		'the handshake': `
0 a to 1 -2 0 z 0.95
0 b to 1 2 0 z 0.95
1.1 a2 to 0.8 -0.6 0 z 0
1.1 b2 to 0.8 0.6 0 z 0
0 a face flat
0 b face flat
2 a2 do wave
2 b2 do bow
2 * snd hello
3 a2 do bow
3 b2 do wave
3 * snd hello
4 a2 do bow
4 b2 do bow
4.25 * hit 2
4.25 * snd bonk
4.25 * fx stars 0 0
4.35 a2 do dizzy
4.35 b2 do dizzy
4.35 a2 face dizzy
4.35 b2 face dizzy
5 a0-1 do shrug
5 b0-1 do shrug
5 a3-4 do shrug
5 b3-4 do shrug
5.2 * snd cough`,
		'the staring contest': `
0 a to 1.2 -1.1 0 z 0.95
0 b to 1.2 1.1 0 z 0.95
1.2 a do stare
1.2 b do stare
1.2 a face angry
1.2 b face angry
1.4 * snd drum
3.2 * snd drum
4.2 b2 face shock
4.7 b2 do bow
4.7 * snd sneeze
4.7 * hit 2
4.7 * fx dust 0.2 0
4.8 a2 do lie
4.8 a2 face shock
5.3 a0-1 do shrug
5.3 a3-4 do shrug
5.3 b do shrug
5.3 b face flat`,
	},
};
const num = (x) => (x !== '' && !Number.isNaN(Number(x)) ? Number(x) : x);
const parse = (text) => text.trim().split('\n').map((l) => { const o = {}, w = l.trim().split(' ').filter((x) => { const i = x.indexOf('='); if (i > 0) o[x.slice(0, i)] = Number(x.slice(i + 1)); return i <= 0; }).map(num); return { t: w[0], who: String(w[1]), k: w[2], x: w.slice(3), o }; }).sort((p, q) => p.t - q.t);
export const SCENES = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, Object.entries(v).map(([name, text]) => ({ name, go: parse(text) }))]));
export const SCENE_SECONDS = 7;
