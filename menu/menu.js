import { design } from './design.js';
import { create, createButton } from './dom.js';
import { createSettingsPage } from './settingsPage.js';
import { createLoading, createTitle } from './title.js';

const wait = (seconds) => new Promise((done) => {
    setTimeout(done, seconds * 1000);
});

function useDesign(root) {
    const { colours, fonts, timing, view, titleSize } = design;
    const values = {
        '--text': colours.text,
        '--quiet': colours.quiet,
        '--accent': colours.accent,
        '--deep': colours.deep,
        '--title-font': fonts.title,
        '--text-font': fonts.text,
        '--title-size': titleSize,
        '--letter': `${timing.letter}s`,
        '--between': `${timing.betweenLetters}s`,
        '--slogan': `${timing.slogan}s`,
        '--entries': `${timing.entries}s`,
        '--to-black': `${timing.toBlack}s`,
        '--from-black': `${timing.fromBlack}s`,
        '--horizon': `${view.horizon * 100}%`
    };
    for (const [name, value] of Object.entries(values)) {
        root.style.setProperty(name, value);
    }
}

function createTextPage(name, title, lines, onBack) {
    const list = create('dl', name);
    for (const [first, second] of lines) {
        list.append(create('dt', '', first), create('dd', '', second));
    }
    return create(
        'section', `page ${name}`,
        create('header', '', create('h2', '', title)),
        create('div', 'area', list),
        create('footer', '', create('div', 'buttons', createButton('Back', onBack)))
    );
}

export function createMenu() {
    const words = design.entries;
    const { title, play, hide } = createTitle();
    const { line, text, show } = createLoading();
    const names = design.madeBy ? [['Made by', design.madeBy]] : [];
    const pages = {
        title: create(
            'nav', 'entries',
            createButton(words.start, startGame),
            createButton(words.settings, () => openPage('settings')),
            createButton(words.controls, () => openPage('controls')),
            createButton(words.credits, () => openPage('credits'))
        ),
        pause: create(
            'section', 'page pause',
            create('h2', '', words.paused),
            createButton(words.resume, resumeGame),
            createButton(words.settings, () => openPage('settings')),
            createButton(words.controls, () => openPage('controls')),
            createButton(words.leave, leaveGame)
        ),
        settings: createSettingsPage(back),
        controls: createTextPage(
            'controls', words.controls, design.controls, back
        ),
        credits: createTextPage(
            'credits', words.credits, [...names, ...design.credits], back
        )
    };
    const black = create('div', 'black');
    const root = create(
        'main', 'menu', create('div', 'dawn'), create('div', 'shade'),
        line, text, title, ...Object.values(pages), black
    );
    root.tabIndex = -1;
    root.dataset.page = 'loading';
    useDesign(root);
    document.body.append(root);

    for (const page of [pages.title, pages.pause]) {
        for (const button of page.querySelectorAll('button')) {
            button.addEventListener('pointerenter', () => {
                button.focus({ preventScroll: true });
            });
        }
    }

    let open = true;
    let atTitle = true;
    let busy = false;
    let pauseSoon = false;
    let openedAt = 0;
    let game = null;
    let drawn = 0;
    const lastFocus = {};

    function openPage(name) {
        const { page } = root.dataset;
        lastFocus[page] = document.activeElement;
        root.dataset.page = name;
        if (!pages[name]) return;
        const before = lastFocus[name];
        const item = pages[name].contains(before)
            ? before
            : pages[name].querySelector('button, input');
        item.focus({ preventScroll: true });
    }

    function back() {
        const { page } = root.dataset;
        if (page === 'pause') resumeGame();
        else if (pages[page] && page !== 'title') openPage(atTitle ? 'title' : 'pause');
    }

    async function waitForPictures(count) {
        const end = drawn + count;
        while (drawn < end) await wait(0.05);
    }

    async function goDark(action) {
        busy = true;
        black.classList.add('on');
        await wait(design.timing.toBlack);
        action();
        await waitForPictures(4);
        black.classList.remove('on');
        busy = false;
        if (pauseSoon) pause();
    }

    function startGame() {
        if (busy) return;
        game.lockMouse();
        goDark(() => {
            hide();
            game.start();
            atTitle = false;
            close();
        });
    }

    function resumeGame() {
        close();
        game.resume();
    }

    function leaveGame() {
        if (busy) return;
        goDark(() => {
            game.leave();
            showTitle();
        });
    }

    function showTitle() {
        atTitle = true;
        openPage('title');
        play();
    }

    function close() {
        open = false;
        root.dataset.page = 'none';
        document.activeElement?.blur();
    }

    function pause() {
        pauseSoon = busy;
        if (open || busy) return;
        open = true;
        openedAt = performance.now();
        if (document.pointerLockElement) document.exitPointerLock();
        lastFocus.pause = null;
        openPage('pause');
    }

    async function step(name) {
        const [part, message] = design.loading[name];
        show(part, message);
        await wait(0.03);
    }

    async function ready(actions) {
        game = actions;

        if (window.location.search === '?dev') {
            atTitle = false;
            close();
            return;
        }
        await step('light');
        await waitForPictures(3);
        show(1, '');
        await wait(0.9);
        showTitle();
    }

    function fail(message) {
        show(0, message);
        root.dataset.page = 'failed';
        text.append(createButton('Try again', () => location.reload()));
    }

    function moveFocus(step) {
        const page = pages[root.dataset.page];
        if (!page) return;
        const items = [...page.querySelectorAll('button, input')].filter(
            (item) => item.offsetParent && item.tabIndex >= 0 &&
                (item.type !== 'radio' || item.checked)
        );
        const now = items.indexOf(document.activeElement);
        const next = (now + step + items.length) % items.length;
        items[now < 0 ? 0 : next]?.focus();
    }

    function onKeyDown(event) {
        if (!open) return;
        if (!root.contains(event.target)) event.stopPropagation();
        const { code } = event;
        const inRow = root.dataset.page === 'title';
        if (code === 'Escape') {
            if (performance.now() - openedAt > 300 && !busy) back();
        } else if (code === 'ArrowDown' || inRow && code === 'ArrowRight') {
            event.preventDefault();
            moveFocus(1);
        } else if (code === 'ArrowUp' || inRow && code === 'ArrowLeft') {
            event.preventDefault();
            moveFocus(-1);
        }
    }

    window.addEventListener('keydown', onKeyDown, true);
    root.addEventListener('keydown', (event) => event.stopPropagation());
    return {
        step,
        ready,
        fail,
        pause,
        countPicture() { drawn++; },
        get open() { return open; },
        get atTitle() { return atTitle; }
    };
}