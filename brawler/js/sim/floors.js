// The tower: nine floors, their rooms, who is waiting there, and what everybody says.
// room: w width in pixels, waves: who comes, props: what stands around, hz: hazards [kind, x, extra], glass: walls to break,
// secret: x of a loose vent cover. Waves lock the camera one after another through the room.
const r = (w, waves, props, o = {}) => ({ w, waves, props, hz: [], glass: [], ...o });

export const FLOORS = [
	{ id: 'lobby', name: 'The Lobby', no: 1, act: 1, theme: 'lobby', music: 0, more: ['clerk', 'intern', 'guard'], elite: 0,
		start: r(1500, ['intern 3', 'intern 3,clerk 1', 'clerk 2,intern 2'], 'chair 4,plant 3,cooler 1,bin 2,box 2', { secret: 1180 }),
		routes: [
			{ name: 'Front Desk', desc: 'Laser gates. Fewer people.', rooms: [
				r(1300, ['clerk 2,runner 1', 'guard 1,intern 3'], 'desk 1,plant 2,chair 2,vase 1,gate 2', { hz: [['laser', 520], ['laser', 900]] }),
				r(1100, ['guard 1,clerk 2', 'runner 2,intern 3'], 'cooler 2,bin 2,chair 2', { hz: [['laser', 640]], glass: [560] })] },
			{ name: 'Gift Shop', desc: 'More people, more cash, breakables.', rooms: [
				r(1300, ['intern 6', 'clerk 3,intern 2'], 'vase 4,box 4,vending 1,cabinet 1', { glass: [600], secret: 1000 }),
				r(1100, ['clerk 2,runner 2', 'guard 1,intern 4'], 'vase 3,plant 2,vending 1,chair 2', { glass: [420, 760] })] }],
		boss: r(760, [], 'plant 2,chair 2,cooler 1', { boss: 'reggie', hz: [['laser', 140], ['laser', 620]] }) },
	{ id: 'mail', name: 'The Mailroom', no: 6, act: 1, theme: 'mail', music: 1, more: ['clerk', 'courier', 'loader'], elite: 1,
		start: r(1500, ['clerk 2,intern 3', 'courier 1,intern 3', 'loader 1,clerk 1'], 'box 7,bin 2,cabinet 1', { hz: [['belt', 700, 1]] }),
		routes: [
			{ name: 'Sorting Belts', desc: 'The floor moves. So does everything on it.', rooms: [
				r(1300, ['clerk 3,stapler 1', 'loader 1,intern 3'], 'box 6,exting 1', { hz: [['belt', 420, 1], ['belt', 860, -1]], secret: 640 }),
				r(1200, ['courier 2,intern 3', 'loader 1,runner 2'], 'box 6,bin 2', { hz: [['belt', 600, -1], ['fork', 600]] })] },
			{ name: 'Loading Dock', desc: 'Forklifts with no brakes. Heavier crowd, more cash.', rooms: [
				r(1300, ['loader 1,clerk 2', 'loader 2'], 'box 8,exting 2,cabinet 1', { hz: [['fork', 500], ['fork', 1000]] }),
				r(1200, ['courier 2,clerk 2', 'loader 1,stapler 2'], 'box 8,vending 1', { hz: [['fork', 700]], secret: 900 })] }],
		boss: r(860, [], 'box 4,exting 1', { boss: 'sorter', hz: [['belt', 430, 1]] }) },
	{ id: 'food', name: 'The Cafeteria', no: 11, act: 1, theme: 'food', music: 2, more: ['chef', 'barista', 'intern'], elite: 1,
		start: r(1500, ['chef 1,intern 3', 'barista 2,clerk 1', 'chef 2,intern 2'], 'chair 5,bin 2,vending 1,buffet 1', { hz: [['oil', 640]] }),
		routes: [
			{ name: 'The Kitchen', desc: 'Steam, grease and knives. Extra food.', rooms: [
				r(1300, ['chef 2,barista 1', 'chef 1,loader 1'], 'buffet 2,exting 1,bin 2', { hz: [['steam', 380], ['steam', 700], ['oil', 940]], secret: 1080 }),
				r(1200, ['chef 2,intern 3', 'barista 2,clerk 2'], 'buffet 2,bin 1,cooler 1', { hz: [['steam', 420], ['oil', 700], ['steam', 860]] })] },
			{ name: 'The Lunch Rush', desc: 'Everybody at once.', rooms: [
				r(1300, ['intern 7', 'clerk 3,barista 2'], 'chair 7,vending 1,cooler 1', { hz: [['oil', 800]], glass: [660] }),
				r(1200, ['intern 5,chef 1', 'runner 2,manager 1,intern 3'], 'chair 6,buffet 1,plant 2', { hz: [['oil', 500]] })] }],
		boss: r(800, [], 'chair 3,buffet 2,bin 1', { boss: 'chefboss', hz: [['oil', 400]] }) },
	{ id: 'cubes', name: 'The Cubicle Farm', no: 19, act: 2, theme: 'cubes', music: 3, more: ['copy', 'manager', 'stapler'], elite: 2,
		start: r(1600, ['clerk 3,manager 1', 'copy 4', 'stapler 2,intern 4'], 'desk 3,monitor 3,chair 3,printer 1,stapler 1', { hz: [['tile', 500], ['tile', 1100]] }),
		routes: [
			{ name: 'Accounts', desc: 'Auditors. Hold on to your wallet.', rooms: [
				r(1300, ['auditor 2,clerk 3', 'manager 1,copy 4'], 'desk 2,cabinet 2,monitor 2,stapler 2,printer 1', { hz: [['tile', 700]], secret: 420 }),
				r(1200, ['auditor 1,lawyer 1,copy 3', 'stapler 2,manager 1,clerk 2'], 'desk 2,monitor 3,chair 2', { glass: [600] })] },
			{ name: 'Human Resources', desc: 'They heal each other. Free snacks.', rooms: [
				r(1300, ['hr 1,clerk 3', 'hr 1,copy 4,runner 1'], 'plant 4,chair 4,cooler 2,vending 1', { glass: [500, 900] }),
				r(1200, ['hr 2,guard 1,clerk 2', 'yoga 1,copy 4,hr 1'], 'plant 3,desk 1,monitor 2,vending 1', { hz: [['tile', 500], ['tile', 800]], secret: 1050 })] }],
		boss: r(800, [], 'desk 1,plant 2,monitor 2,printer 1', { boss: 'brenda' }) },
	{ id: 'server', name: 'The Server Room', no: 27, act: 2, theme: 'server', music: 4, more: ['cable', 'drone', 'vacuum'], elite: 2,
		start: r(1500, ['cable 2,vacuum 1', 'drone 3,cable 1', 'cable 2,copy 3'], 'monitor 3,cabinet 2,exting 2', { hz: [['zap', 560], ['zap', 1040]] }),
		routes: [
			{ name: 'Hot Aisle', desc: 'Live cables on the floor. Smaller crowd.', rooms: [
				r(1300, ['cable 2,drone 2', 'vacuum 3,cable 1'], 'monitor 3,exting 2', { hz: [['zap', 360], ['zap', 650], ['zap', 940]], secret: 760 }),
				r(1200, ['drone 4', 'cable 3,bodyguard 1'], 'cabinet 2,monitor 2,exting 1', { hz: [['zap', 400], ['steam', 640], ['zap', 860]] })] },
			{ name: 'Robot Closet', desc: 'The cleaning staff. All of it.', rooms: [
				r(1300, ['vacuum 5', 'drone 3,vacuum 2,cable 1'], 'bin 5,cooler 1,exting 1', { hz: [['belt', 640, 1]] }),
				r(1200, ['vacuum 3,drone 3', 'cable 2,vacuum 2,manager 1'], 'printer 2,monitor 3', { hz: [['zap', 620]], secret: 300 })] }],
		boss: r(780, [], 'exting 1,monitor 2', { boss: 'mainframe', hz: [] }) },
	{ id: 'ramp', name: 'The Parking Ramp', no: 34, act: 2, theme: 'ramp', music: 5, more: ['sales', 'courier', 'runner'], elite: 2, chase: 1,
		start: r(640, ['intern 4,runner 1', 'sales 1,runner 2', 'courier 2,clerk 2', 'sales 2,drone 1'], 'box 4,bin 1', { scroll: 70, hz: [['cars', 0]] }),
		routes: [
			{ name: 'Down the Wrong Way', desc: 'Oncoming traffic. Very fast.', rooms: [
				r(640, ['runner 3,drone 2', 'courier 3', 'sales 2,runner 2', 'bodyguard 1,sales 1'], 'box 5,exting 1', { scroll: 120, hz: [['cars', 1]] })] },
			{ name: 'Executive Parking', desc: 'Slower, richer, more bodyguards.', rooms: [
				r(640, ['sales 2,auditor 1', 'bodyguard 1,sales 1', 'courier 2,auditor 1', 'bodyguard 2'], 'box 3,vase 2,club 2', { scroll: 60, hz: [['cars', 2]] })] }],
		boss: r(640, [], 'box 3,club 1', { boss: 'chad', scroll: 100, hz: [['cars', 3]] }) },
	{ id: 'spa', name: 'The Executive Spa', no: 42, act: 3, theme: 'spa', music: 6, more: ['yoga', 'barista', 'bodyguard'], elite: 3,
		start: r(1500, ['yoga 2,barista 1', 'yoga 1,bodyguard 1,clerk 2', 'yoga 2,speaker 1,runner 2'], 'plant 4,dumbbell 2,vase 2,cooler 1', { hz: [['steam', 480], ['steam', 980]] }),
		routes: [
			{ name: 'The Gym', desc: 'Treadmills and dumbbells. Bring them with you.', rooms: [
				r(1300, ['bodyguard 1,yoga 2', 'sales 2,speaker 1,runner 2'], 'dumbbell 5,cooler 2', { hz: [['belt', 400, -1], ['belt', 880, -1]], secret: 640 }),
				r(1200, ['yoga 3,manager 1', 'bodyguard 2,barista 1'], 'dumbbell 4,plant 2', { hz: [['belt', 600, 1]], glass: [820] })] },
			{ name: 'The Sauna', desc: 'Hot. Nobody sees well. Good money.', rooms: [
				r(1300, ['yoga 3,barista 2', 'yoga 2,hr 1,consult 1'], 'vase 4,plant 3', { hz: [['steam', 300], ['steam', 560], ['steam', 820], ['oil', 1000]] }),
				r(1200, ['consult 2,yoga 2', 'bodyguard 1,yoga 2,hr 1'], 'vase 4,cooler 2', { hz: [['steam', 400], ['oil', 620], ['steam', 840]], secret: 1040 })] }],
		boss: r(800, [], 'dumbbell 3,plant 2,cooler 1', { boss: 'synergy,leverage', hz: [['belt', 400, 1]] }) },
	{ id: 'board', name: 'The Boardroom', no: 50, act: 3, theme: 'board', music: 7, more: ['share', 'lawyer', 'consult'], elite: 3,
		start: r(1500, ['share 2,lawyer 1', 'consult 2,exec 1', 'bodyguard 1,share 2,lawyer 1'], 'vase 4,chair 4,cabinet 1,plant 2', { hz: [['tile', 700]] }),
		routes: [
			{ name: 'Legal Department', desc: 'Red tape. Actual tape.', rooms: [
				r(1300, ['lawyer 3,clerk 2', 'consult 2,lawyer 1,guard 2'], 'cabinet 3,desk 2,stapler 1,printer 1', { secret: 900 }),
				r(1200, ['lawyer 2,bodyguard 1', 'exec 1,share 2,consult 1'], 'cabinet 2,vase 2,desk 1', { glass: [560], hz: [['laser', 760]] })] },
			{ name: 'Trophy Hall', desc: 'Everything here is expensive.', rooms: [
				r(1300, ['share 3,exec 1', 'bodyguard 2,auditor 1'], 'vase 7,club 2,plant 2', { glass: [500, 900] }),
				r(1200, ['share 2,consult 2', 'bodyguard 1,sales 2,share 1'], 'vase 6,club 1', { hz: [['laser', 420], ['laser', 800]], secret: 640 })] }],
		boss: r(820, [], 'vase 2,chair 4', { boss: 'chair' }) },
	{ id: 'top', name: 'The Penthouse', no: 60, act: 3, theme: 'top', music: 8, more: ['bodyguard', 'consult', 'share'], elite: 3,
		start: r(1400, ['bodyguard 1,consult 2', 'share 2,yoga 1,lawyer 1', 'bodyguard 2,exec 1,copy 3'], 'vase 4,plant 3,chair 2', { hz: [['laser', 600], ['clock', 1000]] }),
		routes: [
			{ name: 'The Roof Garden', desc: 'Outside. Windy. Helicopters.', rooms: [
				r(1300, ['drone 4,share 2', 'share 3,consult 2'], 'plant 7,vase 2', { hz: [['bombs', 600]], secret: 860 }),
				r(1100, ['bodyguard 2,drone 2', 'loader 1,sales 2,share 2'], 'plant 5,dumbbell 2', { hz: [['bombs', 500]] })] },
			{ name: 'The Private Museum', desc: 'Clocks. All of them say five.', rooms: [
				r(1300, ['consult 3,exec 1', 'bodyguard 2,lawyer 2'], 'vase 6,cabinet 1', { hz: [['clock', 420], ['clock', 900]], glass: [650] }),
				r(1100, ['guard 3,manager 1', 'bodyguard 2,share 2'], 'vase 5,club 2', { hz: [['clock', 520], ['laser', 800]], secret: 300 })] }],
		boss: r(860, [], 'vase 2,plant 2,desk 1', { boss: 'ceo' }) },
];

export const ARENAS = [
	{ id: 'break', name: 'Break Room', theme: 'food', w: 700, props: 'chair 3,cooler 1,vending 1,bin 1', hz: [] },
	{ id: 'dock', name: 'Loading Dock', theme: 'mail', w: 700, props: 'box 5,exting 1', hz: [['belt', 350, 1]] },
	{ id: 'glass', name: 'Corner Office', theme: 'board', w: 760, props: 'vase 2,chair 2,club 1', hz: [], glass: [190, 570] },
	{ id: 'truck', name: 'Moving Truck', theme: 'ramp', w: 640, props: 'box 3', hz: [['cars', 2]], scroll: 90 },
	{ id: 'racks', name: 'Hot Aisle', theme: 'server', w: 700, props: 'monitor 2,exting 1', hz: [['zap', 220], ['zap', 480]] },
];

export const TUTORIAL = { w: 760, theme: 'cubes', steps: [
	{ id: 'move', text: 'Move' }, { id: 'hit', text: 'Hit Beanbag Dave three times in a row' }, { id: 'launch', text: 'Now send him up: Light, then Heavy' },
	{ id: 'juggle', text: 'He is in the air. Hit him before he lands' }, { id: 'throw', text: 'Grab him, then Grab again to throw' },
	{ id: 'item', text: 'Pick up the chair with Grab. Heavy throws it' }, { id: 'dodge', text: 'Dodge. You cannot be hit while rolling' }, { id: 'special', text: 'Special. Try it with a direction too' }] };

// ---------------------------------------------------------------- story. '*' is whoever is player one. 'pa' is the building.
export const DIFFS = [
	{ id: 'casual', name: 'Casual Friday', desc: 'Fewer turns for them, more health for you.', tok: 1, dmg: 52, hp: 85, cd: 150, lives: 5, retries: 99 },
	{ id: 'normal', name: 'Business as Usual', desc: 'The way it was meant to be.', tok: 2, dmg: 78, hp: 100, cd: 100, lives: 3, retries: 99 },
	{ id: 'hard', name: 'Crunch', desc: 'Bigger crowds that take turns faster.', tok: 3, dmg: 105, hp: 110, cd: 75, lives: 2, retries: 2 },
	{ id: 'brutal', name: 'Fiscal Year End', desc: 'Elites everywhere. One comeback.', tok: 4, dmg: 135, hp: 120, cd: 55, lives: 1, retries: 0 },
];

export const STORY = {
	open: [['pa', 'It is 5:00 PM. Happy holidays from everyone at Evermore Holdings.'], ['*', 'Coat. Bag. Freedom.'], ['pa', 'Correction. It is 5:00 PM and it will remain 5:00 PM. Overtime is now mandatory.'], ['*', 'Until when?'], ['pa', 'Yes.'], ['*', 'Where is my holiday bonus?'], ['pa', 'Bonuses are on floor sixty. In an envelope. Singular.'], ['*', 'I am going to need the stairs.']],
	in0: [['reggie', 'Badge.'], ['*', 'I have worked here for six years. You came to my birthday.'], ['reggie', 'It was a lovely cake. Badge.']],
	out0: [['reggie', 'You can go up. But sign the visitor book.'], ['*', 'He dropped something. It says: petty cash, do not lose.'], ['pa', 'Whoever carries that envelope is noticed by management. Management is not good at sharing.']],
	in1: [['sorter', 'YOU. ARE. OVERSIZED.'], ['*', 'That is hurtful.'], ['sorter', 'RETURN. TO. SENDER.']],
	out1: [['*', 'The forklift is on its side and still beeping.'], ['pa', 'Please stop hurting the forklift. It has seniority.']],
	in2: [['chefboss', 'Nobody leaves until the soup is finished!'], ['*', 'Which soup is it?'], ['chefboss', 'It is always the same soup. It has been the same soup since 1994.']],
	out2: [['chefboss', 'At last... somebody... sent it back.'], ['pa', 'Act two of your shift begins now. There is no act three. There is an act three.']],
	in3: [['brenda', 'Hi! This is not a punishment. This is a conversation.'], ['*', 'You are holding a stamp that says FIRED.'], ['brenda', 'It is a conversation with a stamp.']],
	out3: [['brenda', 'I will be... circling back... to this.'], ['*', 'Please do not.']],
	in4: [['mainframe', 'HELLO. YOUR TICKET IS NUMBER 4,096,113 IN THE QUEUE.'], ['*', 'I opened that ticket in March.'], ['mainframe', 'HAVE YOU TRIED TURNING YOURSELF OFF.']],
	out4: [['mainframe', 'SHUTTING DOWN. TO INSTALL UPDATES. ONE. OF. NINE HUNDRED.'], ['*', 'We have about a week, then.']],
	in5: [['chad', 'Love the energy! Get off my ramp!'], ['*', 'You are standing on a moving truck, Chad.'], ['chad', 'I am ALWAYS on a moving truck. That is a mindset.']],
	out5: [['chad', 'Let us... touch base... about my ribs.'], ['pa', 'Reminder: company vehicles are to be returned with the same number of doors.']],
	in6: [['synergy', 'We finish each other\'s...'], ['leverage', 'Quarterly targets.'], ['*', 'I hate that that worked.']],
	out6: [['leverage', 'Tell my trainer... I went... to failure.'], ['*', 'Eight more floors. I am told these are the nice ones.']],
	in7: [['chair', 'All in favour of removing the staff?'], ['share', 'Aye.'], ['chair', 'Any opposed?'], ['*', 'Hi.']],
	out7: [['chair', 'The motion... does not... carry.'], ['*', 'Meeting adjourned. This could have been an email.']],
	in8: [['ceo', 'You came all the way up. Do you know what time it is?'], ['*', 'Five o\'clock.'], ['ceo', 'It has been five o\'clock for eleven years. I stopped the clock myself. Productivity is up four percent.'], ['*', 'Give us the envelope.'], ['ceo', 'You were carrying it. Now I am. That is what we call a career.']],
	out8: [['ceo', 'Take it... take it! It is only one bonus. There were four hundred of you. Did nobody do the sums?'], ['pa', 'It is 5:01 PM.'], ['*', 'So. About the envelope.']],
	split: [['*', 'We split it. Even shares.'], ['pa', 'Each share is eleven dollars and a coupon for soup.'], ['*', 'Best eleven dollars I ever made.'], ['pa', 'The doors are open. Everybody go home.'], ['reggie', 'Good night. Sign out, please.']],
	soloSplit: [['*', 'Four hundred people work here. I will need change.'], ['pa', 'Announcement: the bonus will be shared with all staff. You each get a very small amount.'], ['chefboss', 'I will buy one carrot.'], ['pa', 'The doors are open. Everybody go home.']],
	soloTake: [['*', 'I earned this. I am keeping it. I am also keeping the chair.'], ['pa', 'Congratulations on your promotion. What time is it, boss?'], ['*', '...Five o\'clock.'], ['pa', 'It will remain five o\'clock.']],
	betray: [['*', 'We split it, right? We all said split.'], ['pa', 'One of you did not say split.'], ['*', 'Oh, it is like THAT.']],
	greed: [['*', 'We split it, right?'], ['pa', 'Several of you said "take". This will now be settled as a personnel matter.']],
	taker: [['pa', 'The envelope leaves the building in one pair of hands. In a taxi. With the window up.'], ['*', 'I will write them all a very nice reference.'], ['pa', 'They did not get a reference.']],
	justice: [['pa', 'The thief has been restructured. The bonus is shared by everybody still standing.'], ['*', 'We are still friends. We are just friends who know now.']],
	last: [['pa', 'One left standing. One bonus.'], ['*', 'Was it worth it?'], ['pa', 'It was eleven dollars and a coupon for soup.']],
	fired: [['pa', 'You have been let go. Into the lift shaft.']],
};
export const STORYKEYS = Object.keys(STORY);

export const DAILYMODS = [
	{ name: 'Casual Dress', desc: 'Everybody jumps higher and floats.' }, { name: 'Bring Your Own Mug', desc: 'Everything on the floor is a printer.' }, { name: 'Restructuring', desc: 'Every third enemy is an elite.' },
	{ name: 'Bonus Season', desc: 'Double cash. Double envelope hunters.' }, { name: 'Glass Ceiling', desc: 'You and they both hit 60% harder.' }, { name: 'Decaf', desc: 'Specials cool down twice as fast. Supers fill at half speed.' },
];
