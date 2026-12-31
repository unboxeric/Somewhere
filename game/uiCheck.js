import { uiDesign as yours } from './uiDesign.js';
import { uiStart } from './uiStart.js';

const limits = {
    menuSize: [0.6, 1.3], hudSize: [0.6, 1.3], bookSize: [0.6, 1.06], storySize: [0.5, 1.8],
    iconSize: [0.5, 1.3], borderSize: [0, 2], shadowSize: [0, 3], roundness: [0, 3]
};

export const warn = (name, value) =>
    globalThis.showMistake?.(`uiDesign.js: ${name} "${value}" does not work`);

export const fileOf = (file) => file.trim().replaceAll('\\', '/')
    .replace(/^(?!\w+:)[./]*(public\/)?/, './');

const works = (kind, value) => typeof CSS === 'undefined' || CSS.supports(kind, value);

function checkColour(value) {
    const text = String(value).trim();
    return [text, `#${text}`].find((colour) => works('color', colour));
}

function checkColours(value) {
    const good = [value].flat().map(checkColour).filter(Boolean);
    return good.length ? good : null;
}

function checkFont(value) {
    const font = `${value}, sans-serif`;
    return works('font-family', font) ? font : null;
}

function checkSize(value, name) {
    const [least, most] = limits[name] ?? [0, 1];
    const size = Number.parseFloat(value);
    return Number.isNaN(size) ? null : Math.min(Math.max(size, least), most);
}

function checkFile(value) {
    if (typeof value !== 'string') return null;
    return value.trim() && fileOf(value);
}

function checkList(list, check, start = uiStart[list]) {
    const result = { ...start };
    for (const [name, value] of Object.entries(yours[list] ?? {})) {
        const good = start && !(name in start) ? null : check(value, name);
        if (good === null || good === undefined) warn(`${list}, ${name}`, value);
        else result[name] = good;
    }
    return result;
}

export const uiDesign = {
    colours: checkList('colours', checkColour),
    fonts: checkList('fonts', checkFont),
    fontFiles: checkList('fontFiles', checkFile),
    sizes: checkList('sizes', checkSize),
    pictures: checkList('pictures', checkFile),
    icons: checkList('icons', checkFile),
    iconColours: checkList('iconColours', checkColour),
    mapColours: checkList('mapColours', checkColour),
    partyColours: checkList('partyColours', checkColours),
    lastPageColours: checkList('lastPageColours', checkColour)
};
