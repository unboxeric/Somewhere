export const ribbons = [
    { name: 'The Sandbar', at: [
        [-15.1275, -2.9203], [-15.0166, -2.2593], [-14.9825, -2.545],
        [-14.7736, -2.4341], [-15.8051, -2.2704]
    ] },
    { name: 'Gun Island', at: [
        [-10.3624, -0.3985], [-10.5879, -1.3265, 9.7], [-11.6157, -1.222],
        [-12.1442, 2.9922], [-11.9339, 7.0517]
    ] },
    { name: 'Empty Village', at: [
        [-2.72, -0.806], [-2.335, 0.53], [-4.25, -1.75], [-3.62, 0.2],
        [-3, -0.26]
    ] },
    { name: 'Jungle Way', at: [
        [-1.6017, 0.6408], [-1.0249, 0.241], [-0.1609, 0.1525],
        [1.393, 0.387], [-1.312, 0.4]
    ] },
    { name: 'Valley of Giants', at: [
        [0.4799, -11.4727], [1.4813, -10.2367], [0.6558, -9.7873],
        [-5.521, -8.1025, 9.6], [1.8402, -10.8488]
    ] },
    { name: 'Radio Ridge', at: [
        [-7.3147, -16.5002], [-6.5452, -15.9703], [-6.23, -16.83],
        [-2.9874, -15.3591], [-3.7835, -15.4028]
    ] },
    { name: 'White Forest', at: [
        [-13.5041, -20.9615], [-12.0405, -19.3288], [-16.1914, -19.2888],
        [-13.512, -19.05], [-12.8244, -19.8587]
    ] },
    { name: 'Drowned Resort', at: [
        [3.3998, 15.3804], [2.7876, 14.2406], [3.6319, 16.4931],
        [-0.125, 10.7], [3.8, 14.86]
    ] },
    { name: 'Lost Airfield', at: [
        [-6.7354, -29.8883], [-7.9091, -32.2052], [-5.2668, -33.0481],
        [-4.0686, -31.9313], [-5.31, -30.71]
    ] },
    { name: 'Red Coast', at: [
        [9.2302, -10.4319], [8.8429, -13.281], [10.3585, -11.1432],
        [9.49, -11.56], [9.1551, -11.6885]
    ] },
    { name: 'Pearl Reef', at: [
        [18.6595, 2.9484, 9.7], [19.6084, 13.8743], [18.9809, 2.636],
        [18.738, 6.3551], [16.52, 3.05]
    ] },
    { name: 'Otemanu', at: [
        [1.5942, 0.2854], [1.7724, -0.4096], [0.5062, -0.2368],
        [0.893, -1.565], [0.725, -2.425]
    ] }
];

export const rewards = [
    { at: 5, coins: 15, says: ['A note: "Five! Good eyes. **T.**"'] },
    {
        at: 15, bonus: { speed: 0.05 }, text: 'You walk 5% faster',
        says: ['"Fifteen. You walk like somebody from here. **T.**"']
    },
    {
        at: 30, coins: 30, gives: { fish: 2 },
        says: ['"Half of them! Sit down and eat something. **T.**"']
    },
    {
        at: 45, bonus: { boat: 0.1 }, text: 'Your boat is 10% faster',
        says: ['"I put new wax on your boat. **T.**"']
    },
    {
        at: 60, coins: 60, bonus: { wood: 1, coconut: 1 },
        text: 'More wood and coconuts from every tree',
        says: ['"All sixty! I only remember fifty-eight. **T.**"']
    }
];

export const ribbonLook = {
    colour: '#dd7400',

    xp: 3,

    reach: 2.4,
    boatReach: 7
};

export const ribbonWords = {
    name: 'Ribbons',
    take: 'E · Take the ribbon'
};
