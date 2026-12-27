const percent = (value) => `${Math.round(value * 100)}%`;

const distance = (value) => value < 1000
    ? `${Math.round(value)} m`
    : `${(value / 1000).toFixed(1)} km`;

export const tabs = [
    {
        title: 'Graphics',
        options: [
            {
                name: 'quality',
                label: 'Quality',
                choices: [
                    ['low', 'Low'], ['medium', 'Medium'],
                    ['high', 'High'], ['ultra', 'Ultra'], ['custom', 'Custom']
                ],
                about: 'Sets all graphics options at once. Choose Low if the game is slow.'
            },
            {
                name: 'resolution',
                label: 'Resolution',
                from: 0.5, to: 1.5, step: 0.05,
                show: percent,
                about: 'Fewer pixels make every part of the picture faster.'
            },
            {
                name: 'shadows',
                label: 'Shadows',
                choices: [
                    ['off', 'Off'], ['low', 'Low'],
                    ['high', 'High'], ['ultra', 'Ultra']
                ],
                about: 'Shadows of trees, buildings and the mountain.'
            },
            {
                name: 'smoothEdges',
                label: 'Smooth edges',
                choices: [[0, 'Off'], [2, '2×'], [4, '4×']],
                about: 'Draws every edge several times, so leaves and rocks look clean.'
            },
            {
                name: 'edgeFilter',
                label: 'Edge filter',
                about: 'Smooths the edges in the finished picture. This one is fast.'
            },
            {
                name: 'fullScreen',
                label: 'Full screen',
                about: 'Uses the whole screen. This is not saved, because browsers ask every time.'
            },
            {
                name: 'showFps',
                label: 'Show FPS',
                about: 'Shows how many pictures the game draws in one second.'
            }
        ]
    },
    {
        title: 'Distance',
        options: [
            {
                name: 'treeDistance',
                label: 'Trees',
                from: 0.5, to: 3, step: 0.1,
                show: (value) => distance(value * 88),
                about: 'Real 3D trees and ferns. Trees further away are pictures.'
            },
            {
                name: 'farTreeDistance',
                label: 'Far trees',
                from: 0.5, to: 4, step: 0.25,
                show: (value) => distance(value * 2110),
                about: 'The whole forest is drawn up to here. Further away it gets thinner.'
            },
            {
                name: 'grassDistance',
                label: 'Grass',
                from: 0.5, to: 3, step: 0.1,
                show: (value) => distance(Math.round(value * 4.5 - 0.5) * 7),
                about: 'Grass and small plants around you.'
            },
            {
                name: 'rockDistance',
                label: 'Rocks',
                from: 0.5, to: 3, step: 0.1,
                show: (value) => distance(value * 75),
                about: 'How far you see a rock of one metre. You see big rocks from further away.'
            },
            {
                name: 'mountainDistance',
                label: 'Mountain detail',
                from: 0.5, to: 3, step: 0.25,
                show: (value) => distance(value * 7500),
                about: 'The mountain has rough walls up to here, and simple ones further away.'
            },
            {
                name: 'placeDistance',
                label: 'Places',
                from: 0.5, to: 3, step: 0.25,
                show: (value) => distance(value * 2600),
                about: 'Villages, towers and ruins.'
            }
        ]
    },
    {
        title: 'Effects',
        options: [
            {
                name: 'grass',
                label: 'Grass and plants',
                about: 'Grass, taro and other small plants on the ground.'
            },
            {
                name: 'reflections',
                label: 'Water reflections',
                about: 'The island and the trees in the water.'
            },
            {
                name: 'sunRays',
                label: 'Sun rays',
                about: 'Beams of light between the trees and around the sun.'
            },
            {
                name: 'contactShadows',
                label: 'Contact shadows',
                about: 'Small shadows where things touch the ground.'
            },
            {
                name: 'cornerShade',
                label: 'Corner shade',
                about: 'Soft shade in corners, gaps and under leaves.'
            },
            {
                name: 'canopyShade',
                label: 'Forest shade',
                about: 'Darker ground under the trees far away.'
            },
            {
                name: 'cloudShadows',
                label: 'Cloud shadows',
                about: 'Shadows of clouds that move over the island.'
            },
            {
                name: 'clouds',
                label: 'Clouds',
                choices: [
                    ['off', 'Off'], ['simple', 'Painted'],
                    ['low', 'Low'], ['high', 'High']
                ],
                about: 'Low and High are real 3D clouds around the mountain. Painted is fast.'
            },
            {
                name: 'haze',
                label: 'Haze',
                about: 'Air that makes far mountains soft and blue.'
            },
            {
                name: 'bloom',
                label: 'Bloom',
                about: 'A soft glow around very bright things.'
            },
            {
                name: 'grading',
                label: 'Film colours',
                about: 'Warm colours and contrast, like in a film.'
            }
        ]
    },
    {
        title: 'Game',
        options: [
            {
                name: 'camera',
                label: 'Camera',
                choices: [['first', 'First person'], ['third', 'Third person']],
                about: 'You can also change this with R while you play.'
            },
            {
                name: 'fieldOfView',
                label: 'Field of view',
                from: 40, to: 100, step: 1,
                show: (value) => `${value}°`,
                about: 'How much you see at once.'
            },
            {
                name: 'mouseSpeed',
                label: 'Mouse speed',
                from: 0.2, to: 3, step: 0.1,
                show: percent,
                about: 'How fast you look around.'
            },
            {
                name: 'invertMouse',
                label: 'Invert mouse',
                about: 'Move the mouse forward to look down.'
            },
            {
                name: 'timeMoves',
                label: 'Time moves',
                about: 'Turn this off to stop the sun and the moon.'
            },
            {
                name: 'dayLength',
                label: 'Length of a day',
                from: 4, to: 120, step: 4,
                show: (value) => `${value} min`,
                about: 'Real minutes for one day and one night in the game.'
            }
        ]
    }
];