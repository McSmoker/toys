// What everybody wears. Skins only change what they name; the second one is for two of the same fighter.
const L = (id, o) => ({ id, ...o });
const LOOKS = {
	// The fighter Anne wears the Anna sprite from ../pixel-studio/out/anne/anna (Anne's call).
	anne: L('anne', { head: 'anna', top: '3c3a4f', pants: '3a6090', shoe: 'e4e6ee', string: 1, body: { w: 7.2, leg: 11.6, ar: 2.9, lr: 3.6 }, skins: [{}, { top: 'c05030', pants: '2c2c3c' }] }),
	vivian: L('vivian', { moves: 'v', head: 'anne', recolor: 1, hair: '1d1a2b', skin: 'f4c8a4', eye: '3a2a30', hat: ['bob:1d1a2b', 'bang'], ear: 'e8b83c', top: 'ece4d6', pants: 'ddd2c2', shoe: '6e1f30', shirt: '7a2036', tie: '2a1822', lapel: 'b8a894', chain: 'e8b83c', hs: 0.92,
		body: { w: 7, t: 19, arm: 11.4, leg: 13.6, ar: 2.9, lr: 3.5 }, smear: [0xfffaf0, 0xffd0a0, 0xc85060], skins: [{}, { top: '26364c', pants: '202c40', shirt: 'd8c8a0', lapel: '4a6080', smear: [0xf0faff, 0xa0d0f0, 0x4a78b0] }] }),
	doorman: L('doorman', { top: '2f4a42', pants: '22302e', shoe: '17141c', belt: '14121a', glove: 'e8e2d4', collar: 'c8a040', badge: 'e8c050', hair: '30241f', skin: 'c88860', hat: ['cap:2f4a42:e8c050', 'square', 'tache'],
		body: { w: 13.5, t: 21, arm: 13, leg: 12.4, ar: 4.7, lr: 5 }, skins: [{}, { top: '5a3040', hat: ['cap:5a3040:e8c050', 'square', 'beard:30241f'], skin: 'e8b088' }, { top: '34406a', hat: ['cap:34406a:f0f0f4', 'square', 'shades'], skin: '74442c' }, { top: '26242e', collar: 'b03038', hat: ['bald', 'square', 'shades'], skin: 'f0c0a0' }] }),
	manager: L('manager', { top: '2a2433', pants: '231d2b', shoe: '0f0c14', shirt: 'e8dcc4', tie: 'b8283c', lapel: '6a5880', belt: 'd8a840', hair: 'b8b0ac', skin: 'd8a07c', glove: 'c8b078', collar: 'e8dcc4', chain: 'e8c050', hat: ['fedora:3a2f48:b8283c', 'square', 'tache'], hs: 1.3,
		body: { w: 18.5, t: 28, arm: 17, leg: 15.6, ar: 6, lr: 6.6, belly: 0.25 }, smear: [0xfff0e0, 0xff9060, 0xb82840], skins: [{}] }),
};
export function lookOf(id, skin = 0) { const b = LOOKS[id], n = skin % b.skins.length; return { ...b, ...b.skins[n], id: id + n, key: id + n }; }
