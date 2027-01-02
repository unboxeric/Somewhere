import { uiDesign, warn } from './uiCheck.js';
import './look.css';

const { colours, mapColours, fonts, fontFiles, sizes, pictures, icons } = uiDesign;
const root = document.documentElement;
const tall = {
    bookPage: 36, shopPage: 36, goalCard: 4.4, shopCard: 15.6, button: 2.1,
    slot: 4.7, slotChosen: 4.7
};
const cursors = { cursor: 'auto', cursorOnButton: 'pointer' };
const cssName = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const setValue = (name, value) => root.style.setProperty(`--${cssName(name)}`, value);

function setColours() {
    for (const [name, value] of Object.entries(colours)) setValue(name, value);
    setValue('mapWay', mapColours.way);
    setValue('mapYou', mapColours.you);
    const lines = `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='420'
        fill='none' stroke='${colours.paperPattern}' stroke-width='1.2'><g opacity='.2'>
        <path d='M0 105h420M0 315h420M105 0v420M315 0v420'/><path stroke-dasharray='2 7'
        d='M0 0l420 420M420 0L0 420M0 210l210-210 210 210-210 210z'/></g></svg>`;
    setValue('pattern', `url("data:image/svg+xml,${encodeURIComponent(lines)}")`);
}

function setFonts() {
    for (const [name, value] of Object.entries(fonts)) setValue(`${name}Font`, value);
    for (const [name, file] of Object.entries(fontFiles)) {
        if (!file) continue;
        const font = new FontFace(name, `url("${file}")`);
        document.fonts.add(font);
        font.load().catch(() => warn(name, file));
    }
}

async function openPicture(file) {
    const picture = new Image();
    picture.src = file;
    await picture.decode();
    return picture;
}

function redraw(picture, scale, wide, high) {
    const { naturalWidth, naturalHeight } = picture;
    const canvas = document.createElement('canvas');
    canvas.width = wide ?? Math.round(naturalWidth * scale);
    canvas.height = high ?? Math.round(naturalHeight * scale);
    canvas.getContext('2d').drawImage(picture, 0, 0,
        naturalWidth * scale, naturalHeight * scale);
    return canvas;
}

function drawCursor(picture, size) {
    const longest = Math.max(picture.naturalWidth, picture.naturalHeight);
    return redraw(picture, size / longest, size, size).toDataURL();
}

function setCursor(name, picture) {
    const sharp = `image-set(url("${drawCursor(picture, 64)}") 2x) 2 2, ${cursors[name]}`;
    const simple = `url("${drawCursor(picture, 32)}") 2 2, ${cursors[name]}`;
    setValue(`${name}Picture`, CSS.supports('cursor', sharp) ? sharp : simple);
}

function setPicture(name, picture) {
    const { naturalWidth, naturalHeight, src } = picture;
    const longest = Math.max(naturalWidth, naturalHeight);
    const drawn = /\.svg$/i.test(src) ? redraw(picture, 1500 / longest) : null;
    const wide = drawn?.width ?? naturalWidth;
    const high = drawn?.height ?? naturalHeight;
    const corner = name.startsWith('slot') ? 0 : Math.round(Math.min(wide, high) / 3);
    const size = (corner / high * tall[name]).toFixed(2);
    const picked = drawn?.toDataURL() ?? src;
    setValue(`${name}Picture`, `url("${picked}") ${corner} fill / ${size}em stretch`);
}

for (const [name, size] of Object.entries(sizes)) setValue(name, size);
setColours();
setFonts();
for (const file of Object.values(icons)) if (file) new Image().src = file;
for (const [name, file] of Object.entries(pictures)) {
    if (!file || name === 'logo') continue;
    openPicture(file).then((picture) => {
        if (cursors[name]) setCursor(name, picture);
        else setPicture(name, picture);
        root.classList.add(`with-${cssName(name)}`);
    }).catch(() => warn(name, file));
}
