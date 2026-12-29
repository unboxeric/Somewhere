export const rules = {
    most: 3,
    offers: 3,

    xp: 5,
    lastXp: 12,

    sign: ' T.',
    bonusIcons: {
        speed: 'shoes', boat: 'boat', hunger: 'bread', hits: 'axe',
        wood: 'wood', coconut: 'coconut'
    },
    icons: {
        cut: 'axe', eat: 'bread', buy: 'coins', open: 'backpack', walk: 'shoes',
        run: 'shoes', sail: 'boat', climb: 'map', visit: 'map', watch: 'spyglass',
        look: 'spyglass', stay: 'lamp', bring: 'backpack', mend: 'hammer', find: 'shell'
    }
};

export const areas = [
    { name: 'The Sandbar', after: 'repairBoat', box: [-15.1062, -2.2593] },
    { name: 'Gun Island', after: 'gunIsland', box: [-9.93, -0.72] },
    { name: 'Empty Village', after: 'village', box: [-2.99, -0.215] },
    { name: 'Jungle Way', after: 'jungle', box: [-1.8, 0.224] },
    { name: 'Valley of Giants', after: 'village', box: [-0.2, -10.5] },
    { name: 'Radio Ridge', after: 'village', box: [-7.427, -15.86] },
    { name: 'White Forest', after: 'village', box: [-12.06, -18.925] },
    { name: 'Drowned Resort', after: 'village', box: [3.17, 15.4] },
    { name: 'Lost Airfield', after: 'village', box: [-5.253, -30.085] },
    { name: 'Red Coast', after: 'village', box: [10.4, -11.215] },
    { name: 'Pearl Reef', after: 'village', box: [18.08, 3.505] }
];

export const spots = {
    'north tip': [-15.119, -2.882], 'east beach': [-14.893, -2.366],
    'south beach': [-15.285, -2.153], 'west beach': [-15.661, -2.298],
    'fire place': [-15.149, -2.234], 'wreck bow': [-15.072, -2.195],
    'sea north': [-15.13, -3.08, 40], 'sea east': [-14.7, -2.48, 40],
    'sea south': [-15.24, -1.93, 40], 'sea west': [-15.9, -2.3, 40],
    'the sandbar': [-15.2, -2.4],

    'goat hill': [-10.92, -0.98, 25], 'landing boat': [-11.505, -1.7],
    'tower steps': [-10.575, -1.305], 'old dock': [-9.899, -0.78],
    'guns': [-10.86, -0.55, 25], 'dock bay': [-9.75, -0.8, 40],
    'barge bay': [-11.9, -1.52, 40], 'mountain sail': [0.773, -2.456],

    'hen yard': [-2.9, -0.1, 20], 'long table': [-2.994, -0.17],
    'second table': [-2.53, -0.071], 'door of T.': [-2.742, -0.752],
    'palm garden': [-2.4, 0.5, 20], 'garden fence': [-2.45, 0.545],
    'mast': [-3.29, 0.03], 'village dock': [-3.39, 0.057],
    'myna tree': [-2.86, -0.42, 18], 'main street': [-3.086, -0.092],
    'village bay': [-3.55, 0.1, 40],

    'view bench': [0.612, 0.25], 'stone men': [1.078, 0.497],
    'clearing': [0.227, 0.13], 'banyan': [-1.29, 0.345, 14],
    'wave stone': [-0.62, 0.35], 'pig path': [-0.3, 0.36, 25],
    'first giant': [-1.47, 0.252], 'second giant': [-0.758, 0.268],
    'third giant': [-0.4, 0.35], 'fourth giant': [-0.035, 0.3],

    'dark pool': [1.225, -11.15, 20], 'marae door': [0.56, -10.73, 25],
    'high marae': [2.392, -8.4, 25], 'bay stairs': [-5.505, -8.09],
    'giant one': [0.4, -10.36], 'giant two': [0.52, -10.08],
    'giant three': [1.02, -10.62], 'giant four': [0.9, -10.87],

    'bent gate': [-7.428, -16.165], 'wind bench': [-6.944, -16.496],
    'radio door': [-6.13, -16.66, 14], 'far summit': [-2.95, -15.37, 25],
    'ridge beach': [-7.44, -15.82],

    'white giants': [-13.1, -18.8, 20], 'song stones': [-13.36, -18.98, 25],
    'crab ground': [-12.2, -19.05, 25],

    'beach bar': [3.25, 15.42], 'resort beach': [2.31, 14.791],
    'last hill': [2.68, 14.1, 14], 'walkway': [3.07, 14.43],
    'raft bay': [3.655, 14.5, 40], 'bar bay': [3.55, 15.35, 40],
    'south hill': [-0.161, 10.63, 25],

    'runway south': [-5.55, -31.56, 14], 'runway north': [-6.05, -32.42, 14],
    'plane place': [-5.25, -30.7, 14], 'tower door': [-5.8, -32.03, 14],
    'fish camp': [5.54, -28.2, 20],

    'burnt ground': [9.75, -11.1], 'red finger': [10.06, -11.53],
    'red hill': [9.945, -12.6, 25], 'boar ground': [9.95, -11.7, 60],

    'bird trees': [18.66, 2.25, 25], 'ocean beach': [19.03, 2.6],
    'first tent': [20.6, 13.4, 20], 'lookout foot': [18.63, 2.94],
    'crab roots': [18.62, 2.08, 25], 'pearl dock': [18.02, 3.59]
};

export const words = {
    take: 'E · Take it',
    give: 'E · Give ',
    use: 'E · Use 1 ',
    needs: 'It needs ',
    many: { coconut: 'coconuts', breadfruit: 'breadfruits' },
    wait: 'E · Wait for ',

    times: [
        [9, 'the sunrise', 'after sunrise'], [12, 'noon', 'by day'],
        [17.7, 'the evening', 'in the evening'], [25, 'the night', 'at night']
    ],
    close: 'very close',
    glass: 'You need a spyglass',
    late: 'Too slow. Try again!'
};

export const series = [
    {
        id: 'storm', area: 'The Sandbar', name: 'Lost in the storm',
        jobs: [
            {
                name: 'The wet suitcase', text: 'Open the suitcase behind the wreck',
                note: 'A plane on the name tag. Not yours, not mine.',
                find: '', at: [[-14.944, -2.204]], press: 'E · Open the suitcase',
                coins: 1, gives: { water: 1 }
            },
            {
                name: 'The blue barrel', text: 'Look into the barrel on the west beach',
                note: 'Knock first. A crab moved in last night.',
                find: '', at: [[-15.584, -2.217]], press: 'E · Look into the barrel',
                coins: 2
            },
            {
                name: 'The bell of your ship', text: 'Find the bell on the south beach',
                note: 'I heard it ring in the storm.',
                find: 'bell', at: [[-15.396, -2.156]], coins: 3
            },
            {
                name: 'A warm fire', text: 'Bring 3 wood to the fire place',
                note: 'Wet people need a warm fire. Old rule.',
                bring: { wood: 3 }, to: 'fire place', icon: 'wood',
                choices: [{ coins: 7 }, { gives: { metal: 1 } }]
            }
        ]
    },
    {
        id: 'neighbours', area: 'The Sandbar', name: 'Small neighbours',
        jobs: [
            {
                name: 'House on the back', text: 'Stand still next to a hermit crab',
                note: 'It carries the whole house. No rent.',
                watch: 'hermitCrab', near: 4, seconds: 4,
                at: [-15.456, -2.212, 40], coins: 1
            },
            {
                name: 'The three gossips', text: 'Stand still under the white birds',
                note: 'They live at the north tip and talk all day.',
                watch: 'whiteTern', near: 35, seconds: 5,
                at: [-15.115, -2.878, 60], hours: [6, 18], coins: 2
            },
            {
                name: 'A very small shark', text: 'Watch the shark from the south beach',
                note: 'He is one metre long. He thinks he is ten.',
                watch: 'blacktipShark', near: 45, seconds: 5,
                at: [-15.392, -2.05, 90], coins: 2
            },
            {
                name: 'Ghosts in the sand', text: 'Watch a ghost crab at night',
                note: 'They wait until the birds sleep. Clever.',
                watch: 'ghostCrab', near: 16, seconds: 5, hours: [18.4, 7.2],
                at: 'south beach', coins: 4, gives: { fish: 1 }
            }
        ]
    },
    {
        id: 'palms', area: 'The Sandbar', name: 'Room for new palms',
        jobs: [
            {
                name: 'Sun for the small ones', text: 'Cut 2 palms',
                note: 'The young palms below them need the sun.',
                cut: 'palm', count: 2, coins: 2
            },
            {
                name: 'Nuts for T.', text: 'Bring 3 coconuts to the orange box',
                note: 'I do not climb anymore. Do not tell anybody.',
                bring: { coconut: 3 }, to: 'box', icon: 'coconut', coins: 4
            },
            {
                name: 'Taste the island', text: 'Eat 2 coconuts',
                note: 'Drink first, then eat. Then nap.',
                eat: 'coconut', count: 2, icon: 'coconut', coins: 1
            },
            {
                name: 'Wood that dries', text: 'Bring 5 wood to the orange box',
                note: 'A good fire begins one year before.',
                bring: { wood: 5 }, to: 'box', icon: 'wood', coins: 6,
                bonus: { coconut: 1 }, bonusText: '1 more coconut from every palm'
            }
        ]
    },
    {
        id: 'round', area: 'The Sandbar', name: 'Know your island',
        jobs: [
            {
                name: 'All four ends', text: 'Visit all four ends of the sandbar',
                note: 'First learn your own island, then the next one.',
                visit: ['north tip', 'east beach', 'south beach', 'west beach'], coins: 2
            },
            {
                name: 'Soft sand', text: 'Run 300 metres',
                note: 'Sand is good for old knees. Young ones too.',
                run: 300, coins: 2
            },
            {
                name: 'Faster than the tide', text: 'Run from north tip to wreck, 45 seconds',
                note: 'My record is 41. I was seventy.',
                visit: ['north tip', 'wreck bow'], inOrder: true, seconds: 45, coins: 4,
                bonus: { speed: 0.05 }, bonusText: 'You walk 5% faster'
            }
        ]
    },
    {
        id: 'strokes', area: 'The Sandbar', name: 'A boat is like a goat',
        jobs: [
            {
                name: 'Show it who is boss', text: 'Sail 500 metres',
                note: 'Pull left, it goes right. You will see.',
                sail: 500, coins: 1
            },
            {
                name: 'The coral head', text: 'Stop the boat above the small fish',
                note: 'East side, one big coral. They never pay rent too.',
                watch: 'reefFish', near: 22, seconds: 5, at: [-14.791, -2.409, 40],
                hours: [6, 18], icon: 'fish', coins: 2
            },
            {
                name: 'Around the sandbar', text: 'Sail once around the sandbar',
                note: 'Four corners, any order. Mind the coral.',
                visit: ['sea north', 'sea east', 'sea south', 'sea west'], by: 'boat',
                icon: 'boat', coins: 3
            },
            {
                name: 'The sandbar cup', text: 'Around the sandbar in 150 seconds',
                note: 'North, east, south, west. I count from the beach.',
                visit: ['sea north', 'sea east', 'sea south', 'sea west'], by: 'boat',
                inOrder: true, seconds: 150, icon: 'boat', coins: 5,
                bonus: { boat: 0.05 }, bonusText: 'Your boat is 5% faster'
            }
        ]
    },

    {
        id: 'goats', area: 'Gun Island', name: 'Four goats',
        jobs: [
            {
                name: 'Say hello', text: 'Stand still near the goats',
                note: 'If you run, they run. They are better at it.',
                watch: 'goat', near: 40, seconds: 5,
                at: [-10.92, -0.98, 85], hours: [5, 19], coins: 2
            },
            {
                name: 'Goat breakfast', text: 'Bring 2 coconuts to the goat hill',
                note: 'They ate my hat. Give them something better.',
                bring: { coconut: 2 }, to: 'goat hill', icon: 'coconut', coins: 3
            },
            {
                name: 'The lost goat bell', text: 'Find the goat bell near the guns',
                note: 'The brown one lost it. She says she did not.',
                find: 'bell', at: [[-10.7, -0.63]], coins: 4
            },
            {
                name: 'Hill legs', text: 'Climb 90 metres over the sea',
                note: 'The goats do it before breakfast.',
                climb: 90, coins: 3,
                bonus: { hunger: 0.1 }, bonusText: 'You get hungry 10% more slowly'
            }
        ]
    },
    {
        id: 'round2', area: 'Gun Island', name: 'The evening round',
        jobs: [
            {
                name: 'My old camp', text: 'Visit the old camp',
                note: 'The fire is cold. The tea was good.',
                visit: ['Old camp'], coins: 1
            },
            {
                name: 'Forty steps', text: 'Climb to the top of the watch tower',
                note: 'Count the steps. I stop at thirty.',
                visit: ['Watch tower'], high: 7, coins: 2
            },
            {
                name: 'The whole round', text: 'Visit camp, guns, tower and old dock',
                note: 'In this order. I walked it every evening.',
                visit: ['Old camp', 'guns', 'tower steps', 'old dock'], inOrder: true,
                coins: 4
            },
            {
                name: 'The last light', text: 'Watch the sunset from the old guns',
                note: 'I always look west first. Then I sigh. Then tea.',
                stay: 'guns', seconds: 12, hours: [17.3, 18.3],
                choices: [{ coins: 8 }, { gives: { fish: 2 } }]
            }
        ]
    },
    {
        id: 'salt', area: 'Gun Island', name: 'Salt eats everything',
        jobs: [
            {
                name: 'Old iron', text: 'Take iron from the landing boat',
                note: 'The sea wants it back. Be faster.',
                find: '', at: ['landing boat'], press: 'E · Pull out some iron',
                icon: 'metal', coins: 1, gives: { metal: 1 }
            },
            {
                name: 'The loose step', text: 'Repair the steps of the watch tower',
                note: 'Number seven. My foot still remembers.',
                mend: { wood: 2 }, at: 'tower steps', coins: 4
            },
            {
                name: 'A dock for guests', text: 'Repair the old dock',
                note: 'Nobody comes. But if somebody comes, it is nice.',
                mend: { wood: 3, metal: 1 }, at: 'old dock', coins: 15,
                bonus: { wood: 1 }, bonusText: '1 more wood from every tree'
            }
        ]
    },
    {
        id: 'firewood', area: 'Gun Island', name: 'Red earth, hard wood',
        jobs: [
            {
                name: 'Thin ones first', text: 'Cut 3 small trees',
                note: 'They hide the path. And my reading place.',
                cut: 'tree_2', count: 3, coins: 2
            },
            {
                name: 'The big sound', text: 'Cut 2 big trees',
                note: 'Stand back. Then say sorry to the birds.',
                cut: 'tree_1', count: 2, coins: 3
            },
            {
                name: 'Wood for the camp', text: 'Bring 8 wood to the old camp',
                note: 'For a cold night. There is always one.',
                bring: { wood: 8 }, to: [-11.244, -1.608], icon: 'wood', coins: 10
            }
        ]
    },
    {
        id: 'eyes', area: 'Gun Island', name: 'Good eyes',
        jobs: [
            {
                name: 'Eyes for sale', text: 'Buy the spyglass',
                note: 'I have two. One is enough for one old man.',
                buy: 'spyglass', all: true, coins: 4
            },
            {
                name: 'Your little island', text: 'Look at the Sandbar from the guns',
                note: 'Right mouse button. So small, and it saved you.',
                look: 'the sandbar', from: 'guns', seconds: 3, coins: 2
            },
            {
                name: 'The brown hunter', text: 'Find the harrier with the spyglass',
                note: 'He circles above the guns. He sees you first.',
                watch: 'harrier', glass: true, seconds: 3,
                at: [-10.8, -0.4, 300], hours: [8, 17], coins: 4
            },
            {
                name: 'Orange on the mountain', text: 'Look at the sail on the mountain',
                note: 'From the guns, far in the east. Not yet. Later.',
                look: 'mountain sail', from: 'guns', seconds: 3,
                choices: [{ coins: 8 }, { bonus: { speed: 0.05 }, text: 'You walk 5% faster' }]
            }
        ]
    },
    {
        id: 'turtles', area: 'Gun Island', name: 'The turtle count',
        jobs: [
            {
                name: 'Two at the dock', text: 'Watch a shark at the old dock',
                note: 'They wait for fish heads. So do I.',
                watch: 'blacktipShark', near: 45, seconds: 5, at: [-9.8, -0.74, 60], coins: 2
            },
            {
                name: 'One is missing', text: 'Sail to the turtle east of here',
                note: 'My turtle count is one short.',
                watch: 'turtle', near: 24, seconds: 5, at: [-8.385, -0.729, 60], coins: 4
            },
            {
                name: 'Spots under water', text: 'Stop the boat near an eagle ray',
                note: 'East of your sandbar. A carpet that forgot the floor.',
                watch: 'eagleRay', near: 32, seconds: 4, coins: 6,
                bonus: { boat: 0.05 }, bonusText: 'Your boat is 5% faster'
            }
        ]
    },
    {
        id: 'bays', area: 'Gun Island', name: 'From bay to bay',
        jobs: [
            {
                name: 'Longer than a goat', text: 'Sail 2000 metres',
                note: 'No hurry. The sea is never late.',
                sail: 2000, coins: 2
            },
            {
                name: 'The post boat', text: 'Sail from the dock to the barge',
                note: 'I was the postman for one summer. Wet summer.',
                visit: ['dock bay', 'barge bay'], by: 'boat', inOrder: true,
                icon: 'letter', coins: 3
            },
            {
                name: 'Fast post', text: 'Dock to barge in 200 seconds',
                note: 'My cousin did it in 180. He cheated.',
                visit: ['dock bay', 'barge bay'], by: 'boat', inOrder: true, seconds: 200,
                icon: 'letter', choices: [{ coins: 8 }, { gives: { metal: 2 } }]
            }
        ]
    },

    {
        id: 'hens', area: 'Empty Village', name: 'Six hens, one loud man',
        jobs: [
            {
                name: 'Good morning, ladies', text: 'Stand still near a hen',
                note: 'Slowly. They tell each other everything.',
                watch: 'hen', near: 12, seconds: 5,
                at: [-2.9, -0.1, 100], hours: [5, 19], coins: 1
            },
            {
                name: 'The loud man', text: 'Stand still near the rooster',
                note: 'He wakes nobody. He tries every day.',
                watch: 'rooster', near: 16, seconds: 5,
                at: [-2.9, -0.1, 80], hours: [5, 19], coins: 2
            },
            {
                name: 'Hen dinner', text: 'Bring 3 coconuts to the hen yard',
                note: 'Break them on a stone. The hens clap.',
                bring: { coconut: 3 }, to: 'hen yard', icon: 'coconut',
                choices: [{ coins: 6 }, { gives: { breadfruit: 2 } }]
            }
        ]
    },
    {
        id: 'tables', area: 'Empty Village', name: 'Clean plates',
        jobs: [
            {
                name: 'Bread for nobody', text: 'Put 2 coconut breads on the table',
                note: 'If they come tonight, the table is ready.',
                bring: { bread: 2 }, to: 'long table', icon: 'bread', coins: 15
            },
            {
                name: 'Six cups', text: 'Bring 2 water to the second table',
                note: 'Fresh water every day. Fifteen years.',
                bring: { water: 2 }, to: 'second table', icon: 'water', coins: 10
            },
            {
                name: 'Lights out', text: 'Walk through all four streets',
                note: 'I check every door. They are all open.',
                visit: ['main street', 'hen yard', 'myna tree', 'palm garden'], coins: 3
            },
            {
                name: 'Leave it at my door', text: 'Bring 1 cooked fish to my house',
                note: 'I am not at home. I am never at home.',
                bring: { fish: 1 }, to: 'door of T.', icon: 'fish', coins: 12,
                bonus: { hunger: 0.1 }, bonusText: 'You get hungry 10% more slowly'
            }
        ]
    },
    {
        id: 'garden', area: 'Empty Village', name: 'The palm garden',
        jobs: [
            {
                name: 'Rows of eight', text: 'Visit the palm garden',
                note: 'The children planted them. Straight like soldiers.',
                visit: ['palm garden'], coins: 1
            },
            {
                name: 'Green heads', text: 'Collect 3 breadfruits under their trees',
                note: 'Two near the houses, one on the jungle path.',
                find: 'breadfruit', at: [[-3.13, -0.36], [-2.9, 0.02], [-2.066, 0.13]],
                icon: 'breadfruit', coins: 2, gives: { breadfruit: 1 }
            },
            {
                name: 'The hole in the fence', text: 'Repair the fence of the palm garden',
                note: 'The hens found it. They are proud.',
                mend: { wood: 4 }, at: 'garden fence', coins: 6
            },
            {
                name: 'Do not cut these', text: 'Cut 6 trees outside the village',
                note: 'Not the garden! I count the palms. I do.',
                cut: 'tree', count: 6, coins: 6
            }
        ]
    },
    {
        id: 'mast', area: 'Empty Village', name: 'The white mast',
        jobs: [
            {
                name: 'A new foot', text: 'Repair the foot of the mast',
                note: 'It stood in every storm. It leans a little, like me.',
                mend: { wood: 3 }, at: 'mast', coins: 5
            },
            {
                name: 'Boards with nails', text: 'Repair the village dock',
                note: 'Thirty boats need a good dock. One day.',
                mend: { wood: 4, metal: 1 }, at: 'village dock', coins: 18
            },
            {
                name: 'Evening at the mast', text: 'Watch the sunset at the mast',
                note: 'The lamp goes on. Somebody could see it.',
                stay: 'mast', seconds: 12, hours: [17.3, 18.3],
                choices: [{ coins: 8 }, { bonus: { boat: 0.05 }, text: 'Your boat is 5% faster' }]
            }
        ]
    },
    {
        id: 'mynas', area: 'Empty Village', name: 'The loud tree',
        jobs: [
            {
                name: 'Yellow noses', text: 'Stand still near the mynas',
                note: 'They copy my voice. Badly.',
                watch: 'myna', near: 20, seconds: 4,
                at: [-2.86, -0.42, 80], hours: [6, 19], coins: 1
            },
            {
                name: 'Six in the evening', text: 'Stay at the myna tree at sunset',
                note: 'All of them, one tree, one big fight. Every evening.',
                stay: 'myna tree', seconds: 10, hours: [17.6, 18.8], coins: 4
            },
            {
                name: 'White in the sky', text: 'Find a white tern with the spyglass',
                note: 'She lays her egg on a branch. No nest. Brave.',
                watch: 'whiteTern', glass: true, seconds: 3,
                at: [-3.38, 0.05, 250], hours: [6, 18], coins: 4
            }
        ]
    },
    {
        id: 'runner', area: 'Empty Village', name: 'The island runner',
        jobs: [
            {
                name: 'From dock to door', text: 'Run from dock to my door, 75 seconds',
                note: 'The children did it every day. I miss the noise.',
                visit: ['village dock', 'door of T.'], inOrder: true, seconds: 75, coins: 4
            },
            {
                name: 'Post for Gun Island', text: 'Sail from the village to Gun Island',
                note: 'The bag is empty. We practise.',
                visit: ['village bay', 'dock bay'], by: 'boat', inOrder: true,
                icon: 'letter', coins: 4
            },
            {
                name: 'The record', text: 'Village to Gun Island in 170 seconds',
                note: 'Nobody beat my brother. Try it.',
                visit: ['village bay', 'dock bay'], by: 'boat', inOrder: true, seconds: 170,
                icon: 'letter', coins: 7,
                bonus: { boat: 0.05 }, bonusText: 'Your boat is 5% faster'
            }
        ]
    },

    {
        id: 'way', area: 'Jungle Way', name: 'The old way',
        jobs: [
            {
                name: 'The first picture', text: 'Visit the picture stone beside the way',
                note: 'I am no artist. The wave was bigger.',
                visit: ['wave stone'], coins: 1
            },
            {
                name: 'A bench with a view', text: 'Repair the bench at the forest edge',
                note: 'Sit there once. Then go on.',
                mend: { wood: 2 }, at: 'view bench', coins: 4
            },
            {
                name: 'Stone men', text: 'Visit the row of stone men',
                note: 'One for every hard year. Count them.',
                visit: ['stone men'], coins: 2
            },
            {
                name: 'Camp without rain', text: 'Repair the camp in the clearing',
                note: 'The roof has more holes than roof.',
                mend: { wood: 4 }, at: 'clearing',
                choices: [{ coins: 10 }, { gives: { bread: 2, water: 1 } }]
            }
        ]
    },
    {
        id: 'giants', area: 'Jungle Way', name: 'Trees with names',
        jobs: [
            {
                name: 'Four old friends', text: 'Visit the four giant trees',
                note: 'Put your hand on them. They are never cold.',
                visit: ['first giant', 'second giant', 'third giant', 'fourth giant'],
                coins: 3
            },
            {
                name: 'Too many children', text: 'Cut 4 small trees',
                note: 'The giants need light. The small ones understand.',
                cut: 'tree_2', count: 4, coins: 3
            },
            {
                name: 'Night under the banyan', text: 'Stay under the banyan at night',
                note: 'The roots talk. Mostly about the weather.',
                stay: 'banyan', seconds: 15, hours: [19, 23], coins: 6,
                bonus: { hits: 1 }, bonusText: '1 hit less for every tree'
            }
        ]
    },
    {
        id: 'oldGarden', area: 'Jungle Way', name: 'The garden in the forest',
        jobs: [
            {
                name: 'The orange cup', text: 'Find the cup in the old garden',
                note: 'Somebody drank tea there. The forest took the rest.',
                find: 'cup', at: [[-0.955, 0.425]], coins: 2
            },
            {
                name: 'Nobody picks them', text: 'Collect 3 breadfruits in the old garden',
                note: 'Two trees in a row. They still wait for people.',
                find: 'breadfruit', at: [[-0.968, 0.395], [-0.992, 0.452], [-0.94, 0.47]],
                icon: 'breadfruit', coins: 2, gives: { breadfruit: 1 }
            },
            {
                name: 'Half for me', text: 'Bring 1 breadfruit to the orange box',
                note: 'Baked in the fire it tastes like bread. Almost.',
                bring: { breadfruit: 1 }, to: 'box', icon: 'breadfruit', coins: 4
            }
        ]
    },
    {
        id: 'blueKing', area: 'Jungle Way', name: 'Small, blue, fast',
        jobs: [
            {
                name: 'Orange wings', text: 'Stand still near a butterfly',
                note: 'The clearing is full of them. My colour!',
                watch: 'butterfly', near: 7, seconds: 5,
                at: [0.227, 0.12, 40], hours: [7, 17], coins: 2
            },
            {
                name: 'The blue fisherman', text: 'Stand still near a kingfisher',
                note: 'Near the banyan. He fishes where no fish is.',
                watch: 'kingfisher', near: 24, seconds: 4,
                at: [-1.35, 0.33, 85], hours: [6, 18], coins: 4
            },
            {
                name: 'Pigs at dusk', text: 'Watch the wild pigs, but not too near',
                note: 'They come out late and eat everything.',
                watch: 'wildPig', near: 40, seconds: 4, at: 'pig path', hours: [17, 23],
                coins: 6
            }
        ]
    },

    {
        id: 'marae', area: 'Valley of Giants', name: 'Only for looking',
        jobs: [
            {
                name: 'The old stones', text: 'Visit the old marae',
                note: 'A holy place. Look, do not touch.',
                visit: ['marae door'], coins: 2
            },
            {
                name: 'The long climb', text: 'Climb up to the high marae',
                note: 'Who built it carried every stone. Think of that.',
                visit: ['high marae'], coins: 5
            },
            {
                name: 'First light', text: 'Watch the sunrise at the old marae',
                note: 'Take your hat off. The sun does the rest.',
                stay: 'marae door', seconds: 12, hours: [6, 7.4],
                choices: [
                    { coins: 8 },
                    { bonus: { hunger: 0.1 }, text: 'You get hungry 10% more slowly' }
                ]
            }
        ]
    },
    {
        id: 'giantsValley', area: 'Valley of Giants', name: 'Under the leaves',
        jobs: [
            {
                name: 'The dark pool', text: 'Visit the dark pool',
                note: 'Look into it. Somebody looks back. It is you.',
                visit: ['dark pool'], coins: 2
            },
            {
                name: 'Taller than masts', text: 'Visit the four giants of the valley',
                note: 'Our boats came from trees like these.',
                visit: ['giant one', 'giant two', 'giant three', 'giant four'], coins: 4
            },
            {
                name: 'Fallen branches', text: 'Bring 6 wood to the orange box',
                note: 'Not from the giants. From the noisy ones around.',
                bring: { wood: 6 }, to: 'box', icon: 'wood',
                choices: [{ coins: 10 }, { gives: { metal: 1, fish: 1 } }]
            }
        ]
    },
    {
        id: 'valleyLife', area: 'Valley of Giants', name: 'Who lives here now',
        jobs: [
            {
                name: 'Flying flowers', text: 'Watch the butterflies in the valley',
                note: 'They sleep when the sun goes. Good habit.',
                watch: 'butterfly', near: 8, seconds: 5,
                at: [0.6, -10.7, 70], hours: [8, 17], coins: 2
            },
            {
                name: 'The blue one again', text: 'Stand still near a kingfisher here',
                note: 'Between the marae and the pool. Listen first.',
                watch: 'kingfisher', near: 24, seconds: 4,
                at: [1.1, -10.9, 85], hours: [6, 18], coins: 4
            },
            {
                name: 'The pig family', text: 'Watch the pigs at the dark pool',
                note: 'Four of them. The small one is the boss.',
                watch: 'wildPig', near: 45, seconds: 5, at: [1.225, -11.15, 60],
                hours: [16.5, 23], coins: 6
            }
        ]
    },
    {
        id: 'bay', area: 'Valley of Giants', name: 'The bay lookout',
        jobs: [
            {
                name: 'Over the bay', text: 'Climb the bay lookout, on top',
                note: 'A tower on a hill. Somebody liked stairs.',
                visit: ['Bay lookout'], high: 7, coins: 4
            },
            {
                name: 'Stairs, again', text: 'Repair the stairs of the bay lookout',
                note: 'I fixed them once. You see how well.',
                mend: { wood: 3 }, at: 'bay stairs', coins: 5
            },
            {
                name: 'The tower with the lamp', text: 'Look at the radio tower from there',
                note: 'North. Its red light never sleeps. Like me.',
                look: 'Radio tower', from: 'Bay lookout', seconds: 3, coins: 7,
                bonus: { speed: 0.05 }, bonusText: 'You walk 5% faster'
            }
        ]
    },

    {
        id: 'ridge', area: 'Radio Ridge', name: 'Wind and wires',
        jobs: [
            {
                name: 'Bent by the wind', text: 'Visit the bent trees above the beach',
                note: 'Lean forward. Everybody here does.',
                visit: ['bent gate'], coins: 1
            },
            {
                name: 'Half way', text: 'Rest 10 seconds at the wind bench',
                note: 'My knees named this place. I can not say how.',
                stay: 'wind bench', seconds: 10, coins: 3
            },
            {
                name: 'The door of the tower', text: 'Repair the door of the radio tower',
                note: 'The wind opens it. I close it. We are old friends.',
                mend: { wood: 3, metal: 1 }, at: 'radio door',
                choices: [{ coins: 18 }, { coins: 8, gives: { bread: 2 } }]
            }
        ]
    },
    {
        id: 'high', area: 'Radio Ridge', name: 'High and higher',
        jobs: [
            {
                name: 'Ridge goats', text: 'Stand still near the ridge goats',
                note: 'Cousins of my four. They do not write.',
                watch: 'goat', near: 45, seconds: 5,
                at: [-6.7, -16.75, 130], hours: [5, 19], coins: 3
            },
            {
                name: 'Two hundred', text: 'Climb 200 metres over the sea',
                note: 'Follow the ridge to the east. Do not look down.',
                climb: 200, coins: 4
            },
            {
                name: 'The far summit', text: 'Visit the far summit in the east',
                note: 'I was there once. I left a stone.',
                visit: ['far summit'], coins: 6,
                bonus: { speed: 0.05 }, bonusText: 'You walk 5% faster'
            }
        ]
    },
    {
        id: 'lights', area: 'Radio Ridge', name: 'Lights far away',
        jobs: [
            {
                name: 'Where it began', text: 'Look at the Sandbar from the tower',
                note: 'South-west. That small white line was your bed.',
                look: 'the sandbar', from: 'radio door', seconds: 3, coins: 3
            },
            {
                name: 'Birds with long tails', text: 'Find a tropicbird with the spyglass',
                note: 'White, with one long feather. They ride the wind up.',
                watch: 'tropicbird', glass: true, seconds: 3,
                at: [-6.3, -16.85, 300], hours: [9, 16], coins: 4
            },
            {
                name: 'Night at the tower', text: 'Stay at the radio tower at night',
                note: 'Listen to the wires. Sometimes I hear names.',
                stay: 'radio door', seconds: 15, hours: [19, 23], coins: 7
            }
        ]
    },

    {
        id: 'silence', area: 'White Forest', name: 'The place without birds',
        jobs: [
            {
                name: 'Listen', text: 'Stay 15 seconds between the white giants',
                note: 'No birds. No leaves. Only you.',
                stay: 'white giants', seconds: 15, coins: 3
            },
            {
                name: 'Stones that sleep', text: 'Visit the singing stones',
                note: 'By day they sleep. Be polite.',
                visit: ['song stones'], coins: 3
            },
            {
                name: 'Stones that wake', text: 'Stay at the singing stones at night',
                note: 'Sit down. Wait. Do not sing first.',
                stay: 'song stones', seconds: 15, hours: [19, 23],
                choices: [
                    { coins: 10 },
                    { bonus: { hunger: 0.1 }, text: 'You get hungry 10% more slowly' }
                ]
            }
        ]
    },
    {
        id: 'whiteCrabs', area: 'White Forest', name: 'The night shift',
        jobs: [
            {
                name: 'Big houses', text: 'Watch a big hermit crab at night',
                note: 'Twice as big as yours. Same bad mood.',
                watch: 'hermitCrab', near: 7, seconds: 4, at: 'crab ground', hours: [19, 5],
                coins: 4
            },
            {
                name: 'One big arm', text: 'Watch a land crab at night',
                note: 'He waves. He does not mean hello.',
                watch: 'tupaCrab', near: 15, seconds: 5, at: 'crab ground', hours: [18, 6],
                coins: 5
            }
        ]
    },
    {
        id: 'flood', area: 'White Forest', name: 'What the water left',
        jobs: [
            {
                name: 'Shells in a forest', text: 'Collect 4 shells south of the path',
                note: 'So far from the beach. Now you know how high it was.',
                find: 'shell',
                at: [[-12.79, -19.4], [-12.83, -19.44], [-12.87, -19.47], [-12.945, -19.49]],
                coins: 4
            },
            {
                name: 'The wet book', text: 'Find the book behind the big rock',
                note: 'On the beach, south of the boats. The ink is gone.',
                find: 'book', at: [[-12.052, -19.309]], icon: 'letter', coins: 4
            },
            {
                name: 'Something green', text: 'Bring 2 coconuts to the orange box',
                note: 'I plant them here. Every year. One day it works.',
                bring: { coconut: 2 }, to: 'box', icon: 'coconut', coins: 6,
                bonus: { coconut: 1 }, bonusText: '1 more coconut from every palm'
            }
        ]
    },

    {
        id: 'guests', area: 'Drowned Resort', name: 'The last guests',
        jobs: [
            {
                name: 'Three cups', text: 'Collect 3 cups on the resort path',
                note: 'They walked away with the cups in their hands.',
                find: 'cup', at: [[3.12, 15.24], [2.765, 14.985], [2.42, 14.737]], coins: 3
            },
            {
                name: 'Boards over water', text: 'Repair the start of the long walkway',
                note: 'Eight houses. Now the fish live there.',
                mend: { wood: 4 }, at: 'walkway', coins: 7
            },
            {
                name: 'The bar is open', text: 'Bring 3 water to the beach bar',
                note: 'The glasses are clean. I had time.',
                bring: { water: 3 }, to: 'beach bar', icon: 'water',
                choices: [{ coins: 15 }, { coins: 5, gives: { fish: 2 } }]
            }
        ]
    },
    {
        id: 'below', area: 'Drowned Resort', name: 'Under the houses',
        jobs: [
            {
                name: 'Yellow and quick', text: 'Stop the boat above butterflyfish',
                note: 'Always two together. Like shoes.',
                watch: 'butterflyfish', near: 30, seconds: 5, at: [3.5, 14.4, 70],
                hours: [6, 18], icon: 'fish', coins: 3
            },
            {
                name: 'Carpets', text: 'Stop the boat near a resort ray',
                note: 'Five of them clean the sand every day.',
                watch: 'eagleRay', near: 36, seconds: 5, at: [4, 14.7, 160],
                hours: [6, 20], coins: 4
            },
            {
                name: 'The pink one', text: 'Stop the boat near a pink ray',
                note: 'She lies in the sand and thinks nobody sees her.',
                watch: 'pinkWhipray', near: 36, seconds: 5, at: [3.55, 15, 90],
                hours: [7, 17], coins: 6,
                bonus: { boat: 0.05 }, bonusText: 'Your boat is 5% faster'
            }
        ]
    },
    {
        id: 'southView', area: 'Drowned Resort', name: 'The far south',
        jobs: [
            {
                name: 'The last hill', text: 'Climb the hill above the resort',
                note: 'All eight houses in one picture.',
                visit: ['last hill'], coins: 2
            },
            {
                name: 'Bar to raft', text: 'Sail from bar to raft, 60 seconds',
                note: 'The guests did this for fun. For money!',
                visit: ['bar bay', 'raft bay'], by: 'boat', inOrder: true, seconds: 60,
                icon: 'boat', coins: 4
            },
            {
                name: 'Guns without war', text: 'Visit the south guns on the hill',
                note: 'They never shot once. Best guns I know.',
                visit: ['south hill'], coins: 6
            }
        ]
    },

    {
        id: 'bags', area: 'Lost Airfield', name: 'The bags of nobody',
        jobs: [
            {
                name: 'Four suitcases', text: 'Open 4 suitcases on the way',
                note: 'They ran to the plane. The bags were too slow.',
                find: 'suitcase',
                at: [[-5.255, -30.44], [-5.285, -30.35], [-5.24, -30.235], [-5.3, -30.565]],
                press: 'E · Open the suitcase', coins: 4
            },
            {
                name: 'The last plane', text: 'Visit the place of the last plane',
                note: 'It flew away full. Everybody was fine.',
                visit: ['plane place'], coins: 2
            },
            {
                name: 'A radio without voice', text: 'Find the small radio at the runway',
                note: 'Under the south end. It only says shhh.',
                find: 'radio', at: [[-5.575, -31.545]], icon: 'metal',
                choices: [{ coins: 8 }, { gives: { metal: 2 } }]
            }
        ]
    },
    {
        id: 'runway', area: 'Lost Airfield', name: 'Ready for take off',
        jobs: [
            {
                name: 'Grass on the runway', text: 'Walk 1000 metres',
                note: 'No plane comes. You can stay in the middle.',
                walk: 1000, coins: 3
            },
            {
                name: 'Faster than a plane', text: 'Run the runway in 65 seconds',
                note: 'From the south end to the north end. Arms out!',
                visit: ['runway south', 'runway north'], inOrder: true, seconds: 65,
                coins: 6
            },
            {
                name: 'Stars over the airfield', text: 'Stay at the airfield tower at night',
                note: 'No lamps here. That is why the sky is so full.',
                stay: 'tower door', seconds: 15, hours: [19, 23], coins: 6,
                bonus: { speed: 0.05 }, bonusText: 'You walk 5% faster'
            }
        ]
    },
    {
        id: 'farSky', area: 'Lost Airfield', name: 'Black wings',
        jobs: [
            {
                name: 'The pirates', text: 'Find a frigatebird with the spyglass',
                note: 'Very high, very black. They steal fish from friends.',
                watch: 'frigatebird', glass: true, seconds: 3,
                at: [-5.85, -32, 400], hours: [8, 18], coins: 4
            },
            {
                name: 'The fishing camp', text: 'Visit the fishing camp in the east',
                note: 'Between here and the Red Coast. Best fish of my life.',
                visit: ['fish camp'], coins: 6
            }
        ]
    },

    {
        id: 'red', area: 'Red Coast', name: 'Red earth',
        jobs: [
            {
                name: 'Burnt ground', text: 'Visit the burnt ground above the beach',
                note: 'I come here once a year and say sorry.',
                visit: ['burnt ground'], coins: 2
            },
            {
                name: 'Water for small roots', text: 'Bring 3 water to the burnt ground',
                note: 'Something green comes back. Slowly. Good.',
                bring: { water: 3 }, to: 'burnt ground', icon: 'water', coins: 14
            },
            {
                name: 'The red finger', text: 'Stay 10 seconds at the red finger',
                note: 'It points up. Nobody knows at what.',
                stay: 'red finger', seconds: 10,
                choices: [{ coins: 7 }, { bonus: { wood: 1 }, text: '1 more wood from every tree' }]
            }
        ]
    },
    {
        id: 'boars', area: 'Red Coast', name: 'Do not run',
        jobs: [
            {
                name: 'Goats on red', text: 'Stand still near the red goats',
                note: 'They were white once. Look at their feet.',
                watch: 'goat', near: 45, seconds: 5,
                at: [9.7, -12, 160], hours: [5, 19], coins: 3
            },
            {
                name: 'Boars', text: 'Watch the boars, but not too near',
                note: 'Do not run. They like that game.',
                watch: 'wildPig', near: 45, seconds: 5,
                at: [9.95, -11.7, 160], coins: 4
            },
            {
                name: 'The yellow shark', text: 'Stop the boat near the lemon shark',
                note: 'Three metres, very slow, very polite. In the bay.',
                watch: 'lemonShark', near: 60, seconds: 5, at: [10.75, -11.15, 110], coins: 6
            }
        ]
    },
    {
        id: 'redHill', area: 'Red Coast', name: 'The other side',
        jobs: [
            {
                name: 'Up to the red guns', text: 'Climb 110 metres to the red guns',
                note: 'From here the sun comes first.',
                climb: 110, coins: 4
            },
            {
                name: 'The first sun', text: 'Watch the sunrise at the red guns',
                note: 'I am an evening man. But this one is good.',
                stay: 'red hill', seconds: 12, hours: [6, 7.4], coins: 6
            },
            {
                name: 'Somebody is there', text: 'Look at the reef lookout from there',
                note: 'Far in the south-east. A small roof over the trees.',
                look: 'Reef lookout', from: 'red hill', seconds: 3, coins: 7
            }
        ]
    },

    {
        id: 'quiet', area: 'Pearl Reef', name: 'Big and quiet',
        jobs: [
            {
                name: 'Black tips', text: 'Watch the sharks at the pearl dock',
                note: 'Three young ones. They play tag.',
                watch: 'blacktipShark', near: 40, seconds: 5, at: [17.82, 3.95, 90], coins: 3
            },
            {
                name: 'The reef turtle', text: 'Stop the boat near the reef turtle',
                note: 'She is older than me. Nobody is older than me.',
                watch: 'turtle', near: 32, seconds: 5, at: [17.6, 2.6, 100], coins: 4
            },
            {
                name: 'The manta', text: 'Stop the boat near a manta ray',
                note: 'West of the reef, by day. Turn everything off. Look.',
                watch: 'mantaRay', near: 40, seconds: 6, at: [16.5, 3.02, 130],
                hours: [7, 17], choices: [
                    { coins: 11 }, { bonus: { boat: 0.1 }, text: 'Your boat is 10% faster' }
                ]
            }
        ]
    },
    {
        id: 'birds', area: 'Pearl Reef', name: 'Twenty-four noddies',
        jobs: [
            {
                name: 'The bird trees', text: 'Stand still under the bird trees',
                note: 'Wear a hat. You know why.',
                watch: 'noddy', near: 40, seconds: 5, at: 'bird trees', hours: [6, 19],
                coins: 3
            },
            {
                name: 'The ocean side', text: 'Visit the beach on the ocean side',
                note: 'After this water comes nothing. For a long time.',
                visit: ['ocean beach'], coins: 2
            },
            {
                name: 'The coconut thief', text: 'Watch the giant crab at night',
                note: 'He opens nuts with his hands. Keep your fingers.',
                watch: 'coconutCrab', near: 30, seconds: 4, at: 'crab roots', hours: [19.2, 4.8],
                coins: 8
            }
        ]
    },
    {
        id: 'firstDays', area: 'Pearl Reef', name: 'The first days',
        jobs: [
            {
                name: 'Over the reef', text: 'Climb to the top of the reef lookout',
                note: 'So many steps. I counted them every morning.',
                visit: ['Reef lookout'], high: 7, coins: 3
            },
            {
                name: 'A better first step', text: 'Repair the stairs of the reef lookout',
                note: 'Now even I could go up. I will not.',
                mend: { wood: 3 }, at: 'lookout foot', coins: 5
            },
            {
                name: 'My very first tent', text: 'Visit the first camp in the south',
                note: 'Here I slept in the first year. It rained inside.',
                visit: ['first tent'], coins: 6
            },
            {
                name: 'Home, from far away', text: 'Look at the mountain from the reef',
                note: 'From the lookout, to the west. I did it every evening.',
                look: [2.6, -4.3], from: 'Reef lookout', seconds: 4, coins: 8,
                bonus: { speed: 0.05 }, bonusText: 'You walk 5% faster'
            }
        ]
    },

    {
        id: 'collector', area: 'The Sandbar', name: 'The box counter',
        jobs: [
            {
                name: 'Curious hands', text: 'Open 3 chests, anywhere',
                note: 'They are for you. Who else is here?',
                open: 'chest', count: 3, all: true, icon: 'metal', coins: 3
            },
            {
                name: 'More boxes', text: 'Open 8 chests, anywhere',
                note: 'I hid them well. Then I forgot where.',
                open: 'chest', count: 8, all: true, icon: 'metal', coins: 6
            },
            {
                name: 'The big list', text: 'Open 14 chests, anywhere',
                note: 'My list says fourteen. Or forty. Bad ink.',
                open: 'chest', count: 14, all: true, icon: 'metal',
                choices: [{ coins: 18 }, { coins: 7, gives: { metal: 3 } }]
            }
        ]
    },
    {
        id: 'cook', area: 'Gun Island', name: 'An empty stomach',
        jobs: [
            {
                name: 'Something warm', text: 'Buy 1 coconut bread',
                note: 'I bake at night. You smell it, yes?',
                buy: 'bread', icon: 'bread', coins: 3
            },
            {
                name: 'Good eater', text: 'Eat 3 things',
                note: 'Thin people fall over in the wind.',
                eat: 'food', count: 3, coins: 2
            },
            {
                name: 'The guest', text: 'Buy 3 things at the orange box',
                note: 'A shop without guests is only a box.',
                buy: 'thing', count: 3, coins: 6, bonus: { hunger: 0.1 },
                bonusText: 'You get hungry 10% more slowly'
            }
        ]
    },
    {
        id: 'legs', area: 'Empty Village', name: 'Long legs',
        jobs: [
            {
                name: 'One round', text: 'Walk 800 metres',
                note: 'Old rule: first walk, then sit.',
                walk: 800, coins: 1
            },
            {
                name: 'Out of breath', text: 'Run 1000 metres',
                note: 'Nobody hunts you. Run anyway.',
                run: 1000, coins: 3
            },
            {
                name: 'The long water', text: 'Sail 6000 metres',
                note: 'That is once across the lagoon. Take bread.',
                sail: 6000, coins: 6
            }
        ]
    }
];
