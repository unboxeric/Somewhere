export const presets = {
    low: {
        resolution: 0.65,
        shadows: 'low',
        smoothEdges: 0,
        edgeFilter: true,
        treeDistance: 0.7,
        farTreeDistance: 1,
        grassDistance: 0.7,
        rockDistance: 0.7,
        mountainDistance: 0.5,
        placeDistance: 1,
        grass: true,
        clouds: 'simple',
        haze: true,
        cloudShadows: false,
        sunRays: false,
        contactShadows: false,
        cornerShade: false,
        canopyShade: true,
        reflections: false,
        bloom: false,
        grading: true
    },
    medium: {
        resolution: 0.85,
        shadows: 'high',
        smoothEdges: 2,
        edgeFilter: true,
        treeDistance: 1,
        farTreeDistance: 1.5,
        grassDistance: 1,
        rockDistance: 1,
        mountainDistance: 1,
        placeDistance: 1.5,
        grass: true,
        clouds: 'low',
        haze: true,
        cloudShadows: true,
        sunRays: false,
        contactShadows: true,
        cornerShade: true,
        canopyShade: true,
        reflections: true,
        bloom: false,
        grading: true
    },
    high: {
        resolution: 1,
        shadows: 'high',
        smoothEdges: 4,
        edgeFilter: true,
        treeDistance: 1.5,
        farTreeDistance: 2,
        grassDistance: 1.5,
        rockDistance: 1.5,
        mountainDistance: 2,
        placeDistance: 2,
        grass: true,
        clouds: 'high',
        haze: true,
        cloudShadows: true,
        sunRays: true,
        contactShadows: true,
        cornerShade: true,
        canopyShade: true,
        reflections: true,
        bloom: false,
        grading: true
    },
    ultra: {
        resolution: 1.25,
        shadows: 'ultra',
        smoothEdges: 4,
        edgeFilter: true,
        treeDistance: 2.2,
        farTreeDistance: 3,
        grassDistance: 2.2,
        rockDistance: 2.2,
        mountainDistance: 3,
        placeDistance: 3,
        grass: true,
        clouds: 'high',
        haze: true,
        cloudShadows: true,
        sunRays: true,
        contactShadows: true,
        cornerShade: true,
        canopyShade: true,
        reflections: true,
        bloom: true,
        grading: true
    }
};

const builtIn = [
    'treeDistance', 'farTreeDistance', 'grassDistance',
    'rockDistance', 'mountainDistance', 'placeDistance'
];

const normal = {
    quality: 'high',
    ...presets.high,
    showFps: false,
    camera: 'first',
    fieldOfView: 52,
    mouseSpeed: 1,
    invertMouse: false,
    timeMoves: true,
    dayLength: 120
};
const place = 'somewhere-settings';
const listeners = [];
export const settings = load();
const atStart = { ...settings };

function load() {
    const result = { ...normal };
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(place)) ?? {};
    } catch {
        console.warn('Could not read the saved settings');
    }
    for (const name of Object.keys(normal)) {
        if (typeof saved[name] === typeof normal[name]) {
            result[name] = saved[name];
        }
    }
    return Object.assign(result, presets[result.quality]);
}

function save() {
    try {
        localStorage.setItem(place, JSON.stringify(settings));
    } catch {
        console.warn('Could not save the settings');
    }
}

function findPreset() {
    const names = Object.keys(presets.high);
    return Object.keys(presets).find((preset) => names.every(
        (name) => settings[name] === presets[preset][name]
    )) ?? 'custom';
}

export function change(name, value) {
    if (name === 'quality') Object.assign(settings, presets[value]);
    else settings[name] = value;
    settings.quality = findPreset();
    save();
    for (const listener of listeners) listener();
}

export function resetSettings() {
    Object.assign(settings, normal);
    save();
    for (const listener of listeners) listener();
}

// Call a function every time a setting changes
export function onChange(listener) {
    listeners.push(listener);
}

export function needsRestart(name) {
    const names = name ? [name] : builtIn;
    return names.some(
        (item) => builtIn.includes(item) && settings[item] !== atStart[item]
    );
}