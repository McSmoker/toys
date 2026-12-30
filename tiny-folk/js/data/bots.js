// Computer players. Chances are in percent; weights are whole numbers.
// truth: how often a banner is meant. banner: how often one is raised. trust: how much a stranger's banner is believed.
// spite: extra joy per person taken from somebody it holds a grudge against. feast: taste for feasting. wild: how often it does not think.
// build: taste for the next upgrade, in thousandths of a person for each coin.
// quiet: raises no banner when it is up to something.
export const STYLES = {
	honest: { name: 'keeps promises', truth: 95, banner: 95, trust: 50, spite: 1, feast: 1, build: 60, wild: 8, quiet: 1 },
	greedy: { name: 'wants everything', truth: 55, banner: 70, trust: 30, spite: 0, feast: 0, build: 90, wild: 8 },
	grudge: { name: 'never forgets', truth: 75, banner: 80, trust: 45, spite: 2, feast: 1, build: 60, wild: 8 },
	liar: { name: 'smiles a lot', truth: 12, banner: 100, trust: 30, spite: 0, feast: 0, build: 60, wild: 8 },
};
export const STYLE_IDS = ['honest', 'greedy', 'grudge', 'liar'];
export const BOT_NAMES = { honest: ['Old Marrow', 'Plain Pim'], greedy: ['Big Dollop', 'Mister More'], grudge: ['Aunt Thistle', 'Sour Bram'], liar: ['Sweet Nettle', 'Dear Fennick'] };
// What to claim when planning [feast, swords, walls, tricks] and lying: a claim that makes others walk into it.
export const LIES = [[2, 3], [0, 0, 2], [0, 0, 1], [1, 2, 0]];
// If a banner is a lie, what was it probably hiding? One row per banner shown.
export const LIED = [[1, 1, 1, 2], [3, 3, 0, 2], [3, 1, 1, 0], [0, 0, 1, 2]];
