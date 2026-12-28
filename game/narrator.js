import { typing } from './words.js';
import './narrator.css';

const make = (tag, name, text = '') => {
    const element = document.createElement(tag);
    element.className = name;
    element.textContent = text;
    return element;
};

function readLine(line) {
    const letters = [];
    line.split(/(\*\*.+?\*\*)/).forEach((part) => {
        const wiggles = part.startsWith('**') && part.length > 4;
        const isPlace = wiggles && part[2] === ' ';
        const text = wiggles && !isPlace ? part.slice(2, -2) : part;
        for (const letter of text) letters.push({ letter, wiggles });
    });
    return letters;
}

export function createNarrator({ onLetter } = {}) {
    const root = make('div', 'narrator');
    root.setAttribute('aria-live', 'polite');
    document.body.append(root);
    let waiting = [];
    let timer = 0;
    let busy = false;

    function remove(line) {
        line.classList.add('gone');
        setTimeout(() => line.remove(), 900);
    }

    function showLine(text, stay) {
        const line = make('p', 'line');
        const letters = readLine(text).map(({ letter, wiggles }, i) => {
            const span = make('span', wiggles ? 'wiggle' : '', letter);
            span.style.setProperty('--number', i);
            span.setAttribute('aria-hidden', 'true');
            return span;
        });

        let word = make('span', 'word');
        for (const span of letters) {
            if (span.textContent === ' ') {
                line.append(word, ' ');
                word = make('span', 'word');
            } else {
                word.append(span);
            }
        }
        line.append(word);
        line.setAttribute('aria-label', text.replaceAll('**', '').trim());
        root.append(line);
        const old = root.querySelectorAll('.line:not(.gone)');
        if (old.length > typing.lines) remove(old[0]);
        let count = 0;
        let due = performance.now();

        function type() {
            letters[count - 1]?.classList.remove('now');
            while (count < letters.length && due <= performance.now()) {
                const letter = letters[count++];
                const { textContent } = letter;
                letter.classList.add('typed');
                if (textContent !== ' ') onLetter?.();

                const pause = /[.!?,]/.test(textContent) ? 4 : 1;
                due += 1000 / typing.lettersPerSecond * pause
                    * (0.6 + Math.random() * 0.8);
            }
            if (count === letters.length) {
                setTimeout(remove, (stay + letters.length * 0.03) * 1000, line);
                timer = setTimeout(next, 350);
                return;
            }
            letters[count - 1]?.classList.add('now');
            timer = setTimeout(type, due - performance.now());
        }
        type();
    }

    function next() {
        busy = waiting.length > 0;
        if (busy) showLine(...waiting.shift());
    }

    function say(lines, { stay = typing.stay } = {}) {
        for (const text of [lines].flat()) waiting.push([text, stay]);
        if (!busy) next();
    }

    function clear() {
        clearTimeout(timer);
        waiting = [];
        busy = false;
        for (const line of root.querySelectorAll('.line:not(.gone)')) remove(line);
    }
    return { say, clear };
}
