// Every number that decides a game. Whole numbers only.
export const DAYS = 5, COINS = 10, START = 10, FLOOR = 3; // people at the start, and the fewest a people can have
export const DAY_SECONDS = 120;
export const OLD = 8; // this many old coins count as one coin of tonight
export const BONUS_FRIEND = 1, BONUS_KEPT = 1; // bonus coins for a good night: made a friend, kept your banner. Never more than these 2
// People per 10 coins that met, rounded down.
export const RATE = {
	feast: 4, // Feast met Feast: both grow by this
	raid: 6, // Swords met Feast: taken
	hurt: 2, // Swords met Walls: raiders lost...
	stuck: 3, // ...and raiders who stay with the wall builders
	theft: 3, // Tricks met Walls: carried off
	charm: 2, // Tricks met Swords: won over
	guest: 4, // Feast met Tricks: sneaks who stay for dinner
};
export const FRIEND_COINS = 4; // both put this much in Feast tonight: friends tomorrow
export const FRIEND_HELP = 2; // a raid on somebody's friend is this much weaker
export const BETRAY = 2; // extra people for raiding or robbing a friend
export const GRUDGE = 2; // extra Swords and Tricks against whoever wronged you last night
