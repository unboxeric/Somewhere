import { design } from './design.js';
import { create } from './dom.js';

const strips = 7;

async function cutLogo(path) {
    const picture = new Image();
    picture.src = path;
    await picture.decode();
    const { naturalWidth: width, naturalHeight: height } = picture;
    const context = createCanvas(width, height);
    context.drawImage(picture, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const rows = [];
    const starts = [];
    let end = 0;
    let inside = false;
    for (let x = 0; x < width; x++) {
        let filled = false;
        for (let y = 0; y < height; y++) {
            const alpha = data[(y * width + x) * 4 + 3];
            if (alpha < 8) continue;
            end = x + 1;
            rows[y] = true;
            if (alpha > 127) filled = true;
        }
        if (filled && !inside) starts.push(x);
        inside = filled;
    }
    const top = rows.indexOf(true);
    const tall = rows.length - top;
    const letters = starts.map((x, i) => {
        const wide = (starts[i + 1] ?? end) - x;
        const letter = createCanvas(wide, tall);
        letter.drawImage(picture, x, top, wide, tall, 0, 0, wide, tall);
        return letter.canvas.toDataURL();
    });
    return { letters, shape: tall / (end - starts[0]) };
}

function createCanvas(width, height) {
    const canvas = create('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d', { willReadFrequently: true });
}

function createLogoLetter(source) {
    const letter = create('img', 'letter');
    letter.src = source;
    letter.alt = '';
    letter.draggable = false;
    return letter;
}

const createTextLetter = (text) =>
    create('span', 'letter', text === ' ' ? '\u00a0' : text);

function fillWord(word, letters) {
    for (const [i, letter] of letters.entries()) {
        letter.style.setProperty('--number', i);
        letter.style.setProperty('--side', i % 2 ? 1 : -1);
    }
    word.replaceChildren(...letters);
}

export function createTitle() {
    const water = create('div', 'water');
    const words = [create('span', 'word')];
    for (let i = 0; i < strips; i++) {
        words.push(create('span', 'word'));
        const strip = create('div', 'strip', words.at(-1));
        strip.style.setProperty('--strip', i);
        water.append(strip);
    }
    for (const word of words) word.setAttribute('aria-hidden', 'true');
    water.style.setProperty('--strips', strips);
    const slogan = create('p', 'slogan', design.slogan);
    const title = create('h1', 'title', words[0], water, slogan);
    title.setAttribute('aria-label', design.title);

    function useText() {
        for (const word of words) {
            fillWord(word, [...design.title].map(createTextLetter));
        }
    }

    async function useLogo() {
        const { letters, shape } = await cutLogo(design.logo);
        title.style.setProperty('--logo-height', design.logoSize * shape);
        for (const word of words) {
            word.classList.add('logo');
            fillWord(word, letters.map(createLogoLetter));
        }
    }
    if (design.logo) {
        useLogo().catch(() => {
            console.warn(`Could not open the logo ${design.logo}`);
            useText();
        });
    } else {
        useText();
    }

    function play() {
        title.classList.remove('shown');
        void title.offsetWidth;
        title.classList.add('shown');
    }

    function hide() {
        title.classList.remove('shown');
    }
    return { title, play, hide };
}

export function createLoading() {
    const words = create('span', 'words');
    const number = create('span', 'number');
    const fill = create('div', 'fill');
    const line = create('div', 'line', fill);
    const text = create('div', 'loading', words, number);
    line.setAttribute('role', 'progressbar');
    line.setAttribute('aria-label', 'Loading');

    function show(part, message) {
        fill.style.transform = `scaleX(${part})`;
        line.style.setProperty('--part', part);
        line.setAttribute('aria-valuenow', Math.round(part * 100));
        words.textContent = message;
        number.textContent = `${Math.round(part * 100)}%`;
    }
    return { line, text, show };
}