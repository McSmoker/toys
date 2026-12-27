// What the shop on the quay sells. of[level] is what you dive with; price[level] buys the next one. Every step costs a lot more.
export const DAYS = 5;
export const GEAR = [
	{ id: 'hose', name: 'Longer hose', what: 'Get further past the edge before you unhook.', unit: 'm', of: [112, 124, 137, 152], price: [100, 240, 480] },
	{ id: 'lungs', name: 'Bigger lungs', what: 'One breath lasts longer.', unit: 's', of: [40, 52, 64, 78], price: [100, 240, 480] },
	{ id: 'load', name: 'Faster reload', what: 'Less time helpless after a shot.', unit: 's', of: [3, 2.5, 2, 1.6], price: [80, 200, 420] },
	{ id: 'torch', name: 'Better torch', what: 'You see further. It sees your light from further, too.', unit: 'm', of: [17, 20, 24, 28], price: [80, 200, 420] },
	{ id: 'belt', name: 'Bigger belt', what: 'Carry one more fish. That is one more that bleeds.', unit: 'fish', of: [4, 5, 6], price: [160, 400] },
];
export const kitOf = (gear = {}) => Object.fromEntries(GEAR.map((g) => [g.id, g.of[gear[g.id] || 0]]));
