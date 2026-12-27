
export const design = {
    title: 'Somewhere',

    slogan: 'off the map',

    logo: '/logo.svg',

    titleSize: 11.5,
    logoSize: 58,
    colours: {
        text: '#fff4e3',
        quiet: '#cfdad8',
        accent: '#ffb978',
        deep: '#06171e'
    },

    fonts: {
        title: `Optima, Candara, 'Gill Sans Nova', 'Gill Sans', Carlito,
            'Noto Sans', sans-serif`,
        text: `Optima, Candara, 'Gill Sans Nova', 'Gill Sans', Carlito,
            'Noto Sans', sans-serif`
    },

    timing: {
        letter: 2.6,
        betweenLetters: 0.13,
        slogan: 2.6,
        entries: 3.2,
        toBlack: 0.9,
        fromBlack: 1.8
    },

    view: {
        x: 19.16,
        z: 9.02,
        lookX: 2.3,
        lookZ: -1.6,
        hour: 17.3,
        fieldOfView: 40,

        horizon: 0.62,

        height: 2.8,
        sway: 4,
        seconds: 50
    },

    start: { x: -15.2, z: -2.67, lookX: 3.4, lookZ: -4.5 },
    entries: {
        start: 'Start',
        resume: 'Resume',
        settings: 'Settings',
        controls: 'Controls',
        credits: 'Credits',
        leave: 'Main menu',
        back: 'Back',
        paused: 'Paused'
    },

    loading: {
        sky: [0.05, 'Lighting the sky'],
        terrain: [0.15, 'Raising the mountain'],
        ocean: [0.4, 'Filling the lagoon'],
        plants: [0.5, 'Planting the forest'],
        trees: [0.65, 'Growing the trees'],
        rocks: [0.8, 'Placing the rocks'],
        light: [0.92, 'Waiting for the sun']
    },
    controls: [
        ['W A S D', 'Walk'],
        ['Mouse', 'Look around'],
        ['Shift', 'Run'],
        ['Space', 'Jump'],
        ['E', 'Open a chest'],
        ['R', 'First or third person'],
        ['Scroll', 'Move the camera behind you'],
        ['Z', 'Mask up or down'],
        ['Esc', 'Pause']
    ],

    madeBy: '',
    credits: [
        ['Trees, ground and rock', 'Poly Haven, CC0'],
        ['Island height', 'Terrain Tiles on AWS'],
        ['Island outlines', '© OpenStreetMap contributors'],
        ['Lagoon and reef', 'Contains modified Copernicus Sentinel data 2023–2025'],
        ['Player body', 'MakeHuman, CC0'],
        ['Walking and running', 'mocap.cs.cmu.edu, BVH version by Bruce Hahne'],
        ['3D engine', 'three.js'],
        ['Help with the code', 'Claude, an AI']
    ]
};