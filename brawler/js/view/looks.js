// What everybody wears. hat entries stack: 'cap:colour:badge', 'glasses', 'bun:colour'...
// skins: the outfits in the locker. Each one only changes what it names.
const L = (id, o) => ({ id, ...o });
const SK = ['fbceaf', 'e8b088', 'c88860', '9a6040', '74442c', 'f6d8c0'], HR = ['491f22', '2a2030', '8a5a2c', 'c89040', '6a3a5a', '30384a', 'b04a30', '5a5a66'];

export const FIGHTER_LOOKS = [
	L('anne', { head: 'anne', top: '3c3a4f', pants: '3a6090', shoe: 'e4e6ee', string: 1, skins: [{ name: 'Black hoodie' }, { name: 'On-call', top: 'c05030', pants: '2c2c3c' }, { name: 'Interview', top: 'e8e4da', tie: 'a03048', string: 0, pants: '2a2a3a', shoe: '3a2a28' }, { name: 'Night build', top: '2c5a6a', pants: '26263a', shoe: 'f0b040' }] }),
	L('anna', { head: 'anna', top: '3c3a4f', pants: '3a6090', shoe: 'e4e6ee', string: 1, body: { w: 7.2, leg: 11.6, ar: 2.9, lr: 3.6 }, skins: [{ name: 'Black hoodie' }, { name: 'Gallery', top: 'c04868', pants: '26222e', string: 0 }, { name: 'Dark mode', top: '22202c', pants: '22202c', shoe: '60d0c0' }, { name: 'Cowboy Friday', top: '9a5a34', pants: '4a6a9a', shoe: '6a3a24', collar: 'c83838', string: 0, belt: 'e8c040' }, { name: 'The Family Business', over: 'mob', top: '34323f', pants: '2c2a36', shoe: '221e28', string: 0, shirt: 'b22434', tie: '19111e', collar: 'b22434', stripe: '545b71', lapel: '6a6f86', chain: 'e3a344', coat: '24222c', lining: '8a1c2a', spats: 'e8e6ee' }] }),
	L('ribbit', { head: 'ribbit', tails: 1, top: '4c8a48', pants: '2e2a3c', shoe: 'dce8f0', string: 1, body: { w: 7.4, t: 15, leg: 10, ar: 2.9, lr: 3.7 }, skins: [{ name: 'Frog hoodie' }, { name: 'Pond scum', top: '6a7a30', pants: '4a3a2c' }, { name: 'Raincoat', top: 'e8c038', pants: '3a5a8a', shoe: 'd04838' }, { name: 'Formal frog', top: '2a2a3a', pants: '2a2a3a', collar: 'f0f0f4', string: 0 }] }),
	L('dolores', { hair: 'c4c0cc', hat: ['bun:c4c0cc', 'glasses:8a3050', 'wrinkle'], skin: 'f2c4a4', top: 'a04a78', sleeve: 'a04a78', skirt: '4a4060', shirt: 'f4ead8', shoe: '3a2a38', collar: 'f0e0f0', body: { w: 12.5, t: 19, arm: 11, leg: 10.5, ar: 4.6, lr: 4.6, belly: 0.4 }, skins: [{ name: 'Cardigan' }, { name: 'Tax season', top: '3f7a6a', sleeve: '3f7a6a', skirt: '2c3a4a' }, { name: 'Leopard', top: 'c88a3a', sleeve: 'c88a3a', skirt: '4a2a20' }, { name: 'Retirement', top: 'f0a0b0', sleeve: 'f0a0b0', skirt: '60a0c0' }] }),
	L('marv', { hair: '8a4a24', hat: ['mohawk:8a4a24', 'phones:e0a030', 'beard:8a4a24'], skin: 'f6d0b0', top: '4a7a4a', pants: '6a5a48', shoe: '3a3a48', badge: 'f4f4f8', belt: '2c2430', body: { w: 8, arm: 10.4, leg: 11.4 }, skins: [{ name: 'Polo' }, { name: 'Black T-shirt', top: '26242e', bare: 1 }, { name: 'Hi-vis', top: 'e8903a', vest: 'f0e050' }, { name: 'Wizard', top: '4a3a8a', pants: '3a2a6a' }] }),
	L('octavia', { hair: '2c1c24', hat: ['puff:2c1c24', 'glasses:e8c050'], skin: '8a5638', top: '30304c', sleeve: '30304c', shirt: 'f4f0ea', tie: 'c8a040', pants: '30304c', shoe: '1e1a26', prop: 'umbrella', body: { w: 7.6, leg: 12, ar: 3, lr: 3.7 }, skins: [{ name: 'Power suit' }, { name: 'White after Labour Day', top: 'ece6dc', sleeve: 'ece6dc', pants: 'ece6dc', tie: 'b03050' }, { name: 'Burgundy', top: '7a2438', sleeve: '7a2438', pants: '4a1a28' }, { name: 'Casual', top: '5a8ab0', sleeve: '5a8ab0', pants: '3a4a6a', tie: 0 }] }),
	L('gus', { hair: '9a98a4', hat: ['cap:3a6a8a:f0d050', 'tache:b8b4be', 'wrinkle'], skin: 'd8a078', top: '4a7a98', pants: '3a5a78', shoe: '4a3428', belt: '3a2820', badge: 'f0f0d8', prop: 'mop', body: { w: 10.5, t: 18, arm: 11, ar: 4, lr: 4.4, belly: 0.25 }, skins: [{ name: 'Coveralls' }, { name: 'Night shift', top: '3a3a4a', pants: '2c2c3a' }, { name: 'Orange', top: 'd87030', pants: 'b05a28' }, { name: 'Holiday', top: 'b83038', pants: 'b83038', collar: 'f4f4f4' }] }),
	L('juno', { hair: 'd06a9a', hat: ['pony:d06a9a', 'helmet:e8b838:c83848'], skin: 'c88a5c', top: 'e86a4a', sleeve: 'f4ead8', shorts: 1, pants: '34507a', shoe: 'f0f0f4', skates: 1, bag: '8a5a34', body: { w: 7.2, leg: 11.6, ar: 2.9, lr: 3.7 }, skins: [{ name: 'Courier' }, { name: 'Roller disco', top: '8a4ad0', sleeve: 'f0d050', pants: 'd04a9a' }, { name: 'Express', top: '3a9a8a', sleeve: '2a4a5a', pants: '2a3a4a' }, { name: 'Return to sender', top: 'f4f0e8', sleeve: 'c83848', pants: 'c83848' }] }),
];
export const SKINCOST = 25;
export function fighterLook(ch, skin) { const b = FIGHTER_LOOKS[ch], k = b.skins[skin % b.skins.length]; return { ...b, ...k, name: undefined, id: b.id, key: b.id + skin }; }

const big = { w: 13, t: 21, arm: 12.5, leg: 12.5, ar: 5, lr: 5.2 };
const E = {
	intern: { hat: ['band:5a9ad0'], top: 'f0e8d8', tie: '4a8ad0', pants: '6a6a80', shoe: '3a3038', vary: ['tie', ['4a8ad0', 'e0a030', '60b060', 'd05870']], body: { w: 6.6, t: 14, arm: 8.6, leg: 9.4, ar: 2.7, lr: 3.4 }, prop: 'cup' },
	clerk: { top: 'e8e4ee', tie: 'b03848', pants: '3a3a52', shoe: '2a2028', vary: ['top', ['e8e4ee', 'b8d0e8', 'e8d0c0', 'c8e0c8']], hat: ['bald'], alt: [['glasses'], [], ['bald', 'tache'], ['bob']] },
	runner: { top: '40a0a8', pants: '2c2c44', shoe: 'f0a030', hat: ['band:f0f0f0', 'pony'], collar: 'f0f0f0', body: { w: 7, leg: 12.4 }, vary: ['top', ['40a0a8', 'e07050', '8a60c0']] },
	stapler: { top: '6a7a4a', pants: '4a4438', shoe: '2a2028', hat: ['glasses', 'fedora:6a5a3a:a03030'], prop: 'stapler', collar: 'c8b878' },
	manager: { top: '8a6a4a', shirt: 'f4f0e0', tie: 'e0a020', pants: '5a4a3a', shoe: '2a1c1c', hat: ['bald', 'tache'], prop: 'folder', body: { w: 10.4, belly: 0.45, t: 18, ar: 3.7, lr: 4 } },
	guard: { top: '3a4a6a', pants: '26304a', shoe: '1c1a24', hat: ['cap:2a3450:e8c850'], prop: 'shield', belt: '14121c', badge: 'e8c850', body: { w: 10.2, t: 18, ar: 3.9, lr: 4.4 } },
	cable: { top: '2c6a9a', pants: '4a4a58', shoe: '2c2830', hat: ['phones:f0f0f0', 'beard'], prop: 'cable', badge: 'f4f4f8' },
	hr: { top: 'd888a8', skirt: '7a4a7a', shirt: 'fdf4ec', shoe: '5a2a4a', hat: ['bob', 'glasses:60a0c0'], collar: 'f8e0ec', prop: 'folder', body: { w: 7.4 } },
	sales: { top: '7ab0e0', pants: 'e8dcc0', shoe: '6a4028', hat: ['shades'], prop: 'club', collar: 'f4f4fa', belt: '6a4028', hair: 'd8a040', body: { w: 9.4, t: 18, ar: 3.7 } },
	copy: { top: 'd4d4dc', tie: '70707e', pants: '8a8a98', shoe: '5a5a68', skin: 'e4e4ea', hair: '8a8a98', hat: ['bald', 'glasses:50505e'] },
	speaker: { top: 'e8a828', shirt: 'f8f4e8', pants: '2c2c3c', shoe: 'f0f0f0', hat: ['phones:2a2a34', 'mohawk:e8e0c8'], prop: 'horn', hair: 'e8e0c8' },
	auditor: { top: '3a3a42', shirt: 'e4e4e4', tie: '2a6a4a', pants: '3a3a42', shoe: '1a1a20', hat: ['fedora:3a3a42:2a6a4a', 'mask:2a6a4a'], bag: '4a7a4a', body: { w: 6.8, leg: 12.4 } },
	yoga: { top: '60c0b0', bare: 1, pants: '8a4aa0', shoe: 'e8c0a0', hat: ['bun', 'band:f0d060'], body: { w: 7, leg: 12.4 } },
	chef: { top: 'f0ece4', apron: 'd8d4cc', pants: '50505e', shoe: '26222c', hat: ['chef:f4f0ea', 'tache'], prop: 'pan', body: { w: 10.4, belly: 0.35, t: 18, ar: 3.9 } },
	barista: { top: '5a3a2a', apron: '3f8f5f', bare: 1, pants: '2c2830', shoe: 'e0d8d0', hat: ['bun:6a3a5a', 'beard:6a3a5a'], hair: '6a3a5a', prop: 'mug' },
	loader: { top: 'e88830', vest: 'f0e040', bare: 1, pants: '4a5a78', shoe: '5a3a22', hat: ['cap:f0e040:e88830', 'beard', 'square'], body: big, glove: '8a6a3a' },
	courier: { top: 'd04a5a', shorts: 1, pants: '26263a', shoe: 'f0f0f0', hat: ['helmet:40c0c8:f0f0f0', 'shades'], bag: '34344a', bike: 1 },
	lawyer: { top: '4a3a5a', shirt: 'f0ece8', tie: 'd04848', pants: '4a3a5a', shoe: '1c1620', hat: ['glasses'], prop: 'folder' },
	exec: { top: 'c04a50', skirt: '30283a', shirt: 'fdf6ee', shoe: '1c1620', hat: ['bun'], prop: 'phone', body: { w: 7 } },
	bodyguard: { top: '26242e', shirt: 'f0f0f0', tie: '16141c', pants: '26242e', shoe: '100e14', hat: ['bald', 'shades', 'square'], body: { ...big, w: 14 } },
	share: { top: 'd8b048', vest: '8a6a20', shirt: 'fdf8e8', tie: '6a2a6a', pants: '4a3a4a', shoe: 'f0e8d8', hat: ['fedora:30283a:d8b048', 'tache:e8e4e4'], hair: 'd8d4dc', prop: 'cane', body: { w: 9.6, belly: 0.4 } },
	consult: { top: '26303e', shirt: 'c0d8e8', pants: '26303e', shoe: '6a4a34', hat: ['glasses:e04848'], hair: '30384a', prop: 'folder', body: { leg: 12.2 } },
	dummy: { top: 'c89a60', sleeve: 'c89a60', pants: 'a87a48', shoe: 'a87a48', glove: 'c89a60', skin: 'd8b078', hat: ['bald'], body: { w: 11, belly: 0.5, ar: 4, lr: 4.4 } },
	reggie: { top: '2e3c60', pants: '1e2840', shoe: '14121a', hat: ['cap:1e2840:f0d050', 'square', 'tache'], tie: '14121a', belt: '100e14', badge: 'f0d050', body: { w: 17, t: 24, arm: 14, leg: 13, ar: 5.8, lr: 5.8, belly: 0.15 } },
	sorter: { top: 'c86a28', vest: 'f0e040', pants: '3a3a4a', shoe: '2a2028', hat: ['helmet:f0e040:26242e', 'shades'], body: { w: 14, t: 20, arm: 13, ar: 5.2 }, fork: 1, nolegs: 1 },
	chefboss: { top: 'f8f4ec', apron: 'c83838', collar: 'c83838', pants: '2c2834', shoe: '14121a', hat: ['chef:fcfaf4', 'tache:2a2030', 'square'], hair: '2a2030', prop: 'pan', body: { w: 18, t: 23, arm: 13.5, leg: 11.5, ar: 5.6, lr: 5.6, belly: 0.4 } },
	brenda: { top: '48a8a0', skirt: '285a68', shirt: 'fdf6ee', collar: 'f0d060', shoe: 'c84868', hat: ['puff:c86a30', 'glasses:c84868'], hair: 'c86a30', prop: 'gavel', body: { w: 9, t: 19, leg: 13, arm: 11 } },
	chad: { top: 'f07890', collar: 'f8f8fc', pants: 'f0ead8', shoe: '6a4028', belt: '6a4028', hat: ['shades'], hair: 'e8c050', prop: 'club', body: { w: 12, t: 20, arm: 12, leg: 12.6, ar: 4.6, lr: 4.4 } },
	synergy: { top: 'e84a7a', bare: 1, pants: '2a2438', shoe: 'f0f0f4', hat: ['pony:f0e0a0', 'band:f0f0f4'], hair: 'f0e0a0', body: { w: 8.4, leg: 13.4, arm: 11.4, t: 19 } },
	leverage: { top: '3a90d8', bare: 1, pants: '2a2438', shoe: 'f0f0f4', hat: ['bald', 'band:f0f0f4', 'square', 'beard:4a2a1a'], body: { w: 18, t: 24, arm: 14, leg: 12.6, ar: 6.4, lr: 5.4 } },
	chair: { top: '5a2a5a', shirt: 'fdf8f0', collar: 'f0d060', skirt: '3a1a3a', shoe: '1c1420', cape: '7a3a70', hat: ['bun:e8e4f0', 'glasses:f0d060', 'wrinkle'], hair: 'e8e4f0', prop: 'gavel', body: { w: 10.4, t: 21, leg: 13, arm: 12 } },
	ceo: { top: '1e1c28', shirt: 'fdf8ec', tie: 'f0c040', vest: '4a1a2a', pants: '1e1c28', shoe: 'f0c040', cape: '8a1a30', hat: ['tache:f0ece8', 'crown:f0c040', 'wrinkle'], hair: 'e4e0e8', prop: 'cane', body: { w: 12, t: 22, leg: 13.4, arm: 12.6, ar: 4.2, lr: 4.4 } },
};
// Ordinary people come in several skins, hair colours and shirts.
const ONE = new Set(['reggie', 'sorter', 'chefboss', 'brenda', 'chad', 'synergy', 'leverage', 'chair', 'ceo', 'copy', 'dummy']);
export function foeLook(id, pal) {
	if (ONE.has(id)) pal = 0;
	const b = E[id] || E.clerk, o = { hair: HR[(pal * 3 + id.length) % HR.length], skin: SK[(pal * 5 + id.length * 2) % SK.length], ...b, id: id + pal, key: id + pal };
	if (b.vary) o[b.vary[0]] = b.vary[1][pal % b.vary[1].length]; if (b.alt) o.hat = b.alt[pal % b.alt.length];
	return o;
}
export const HUMAN = (id) => !!E[id];
