// From a fighter's state to the name of the picture. The game and the contact sheets use the same function.
import { F, ST } from '../sim/core.js';
import { MOVES } from '../sim/moves.js';
import { moveKey } from './sprites.js';
const AIRBORN = new Set(['airhook', 'airkick', 'axe', 'airelbow', 'flykick', 'flop', 'dive', 'vaflick', 'vakick', 'vaheel', 'varaise', 'vaslap', 'flipkick', 'uppercutj']);
export function poseKey(s, e, t, threat) {
	const st = s[e + F.st], f = s[e + F.f], vy = s[e + F.vy], low = s[e + F.low], air = s[e + F.y] > 0;
	switch (st) {
		case ST.attack: { const m = MOVES[s[e + F.mv]]; return moveKey(m, f) + (air && !AIRBORN.has(m.an) ? '^' : ''); }
		case ST.idle: return 'idle:' + ((t >> 3) & 7) + ':8';
		case ST.walk: return 'walk:' + ((f >> 2) & 7) + ':8';
		case ST.back: return threat ? 'block' : 'back:' + ((f >> 2) & 7) + ':8';
		case ST.run: return 'run:' + (f < 7 ? 0 : ((f - 6) >> 1) & 7) + ':8'; // a dash starts as one long stride
		case ST.crouch: return threat ? 'cblock' : 'crouch';
		case ST.squat: return 'squat'; case ST.air: return vy > -120 ? 'jumpup' : 'jumpdn'; case ST.adash: return 'adash'; case ST.bdash: return 'bdash'; case ST.land: return 'land';
		case ST.bstun: return air ? 'ablock' : low ? 'cblock' : 'block';
		case ST.hurt: return low ? 'chit' : s[e + F.cc] % 2 ? 'hurt1' : 'hurt2';
		case ST.fall: return vy > 500 ? 'air0' : vy > -500 ? 'air1' : 'air2';
		case ST.ko: return air ? 'air1' : 'down'; case ST.down: return 'down'; case ST.getup: return 'getup'; case ST.held: return 'held'; case ST.tech: return 'tech'; case ST.hop: return 'jumpup'; case ST.drop: return 'adash'; case ST.win: return 'win:' + ((f >> 3) & 7) + ':8';
	}
	return 'guard';
}
