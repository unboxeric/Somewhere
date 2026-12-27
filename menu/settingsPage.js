import {
    change, needsRestart, onChange, resetSettings, settings
} from '../world/settings.js';
import { create, createButton } from './dom.js';
import { tabs } from './options.js';

function read(name) {
    return name === 'fullScreen'
        ? Boolean(document.fullscreenElement)
        : settings[name];
}

function write(name, value) {
    if (name !== 'fullScreen') {
        change(name, value);
    } else if (value) {
        document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
        document.exitFullscreen();
    }
}

function createSwitch(option) {
    const words = create('span', 'value');
    const input = create('input', 'switch');
    input.type = 'checkbox';
    input.setAttribute('role', 'switch');
    input.setAttribute('aria-label', option.label);
    input.addEventListener('change', () => {
        write(option.name, input.checked);
    });
    input.addEventListener('keydown', ({ code }) => {
        const wanted = { ArrowLeft: false, ArrowRight: true }[code];
        if (code === 'Enter' || wanted === !input.checked) input.click();
    });

    function refresh() {
        input.checked = read(option.name);
        words.textContent = input.checked ? 'On' : 'Off';
    }
    return { element: create('div', 'control', words, input), refresh };
}

function createSlider(option) {
    const words = create('span', 'value');
    const input = create('input', 'slider');
    input.type = 'range';
    input.min = option.from;
    input.max = option.to;
    input.step = option.step;
    input.setAttribute('aria-label', option.label);

    function showValue() {
        const value = Number(input.value);
        const full = (value - option.from) / (option.to - option.from);
        input.style.setProperty('--full', `${full * 100}%`);
        words.textContent = option.show(value);
        input.setAttribute('aria-valuetext', words.textContent);
    }

    // Move the number at once, but change the game when you let go
    input.addEventListener('input', showValue);
    input.addEventListener('change', () => {
        write(option.name, Number(input.value));
    });

    function refresh() {
        input.value = read(option.name);
        showValue();
    }
    return { element: create('div', 'control', words, input), refresh };
}

function createChoices(option) {
    const element = create('div', 'control choices');
    element.setAttribute('role', 'radiogroup');
    element.setAttribute('aria-label', option.label);
    const inputs = option.choices.map(([value, text]) => {
        const input = create('input');
        input.type = 'radio';
        input.name = option.name;
        input.addEventListener('change', () => write(option.name, value));
        const label = create('label', '', input, create('span', '', text));
        element.append(label);
        return { input, label, value };
    });

    function refresh() {
        const now = read(option.name);
        for (const { input, label, value } of inputs) {
            input.checked = value === now;


            label.hidden = value === 'custom' && now !== 'custom';
        }
    }
    return { element, refresh };
}

export function createSettingsPage(onBack) {
    const rows = [];
    const lists = [];
    const about = create('p', 'about');
    const tabRow = create('div', 'tabs');
    tabRow.setAttribute('role', 'tablist');
    const area = create('div', 'area');
    const restart = createButton('Restart to apply', () => location.reload());
    restart.classList.add('restart');
    const page = create(
        'section', 'page settings',
        create('header', '', create('h2', '', 'Settings'), tabRow),
        area,
        create('footer', '', about, create(
            'div', 'buttons',
            createButton('Back', onBack),
            createButton('Reset all', resetSettings),
            restart
        ))
    );

    function createRow(option) {
        const { element, refresh } = option.choices
            ? createChoices(option)
            : option.show ? createSlider(option) : createSwitch(option);
        const mark = create('small', '', 'after a restart');
        const row = create(
            'div', 'row', create('div', 'label', option.label, mark), element
        );
        const explain = () => { about.textContent = option.about; };
        row.addEventListener('pointerenter', explain);
        row.addEventListener('focusin', explain);
        rows.push(() => {
            refresh();
            mark.hidden = !needsRestart(option.name);
        });
        return row;
    }

    function openTab(number) {
        lists.forEach(({ list, button }, i) => {
            list.hidden = i !== number;
            button.setAttribute('aria-selected', i === number);
            button.tabIndex = i === number ? 0 : -1;
        });
        area.scrollTop = 0;
        about.textContent = tabs[number].options[0].about;
    }

    for (const [i, { title, options }] of tabs.entries()) {
        const button = createButton(title, () => openTab(i));
        button.classList.add('tab');
        button.setAttribute('role', 'tab');
        const list = create('div', 'list', ...options.map(createRow));
        list.setAttribute('role', 'tabpanel');
        list.setAttribute('aria-label', title);
        tabRow.append(button);
        area.append(list);
        lists.push({ list, button });
    }

    tabRow.addEventListener('keydown', ({ code }) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[code];
        if (!step) return;
        const now = lists.findIndex(({ list }) => !list.hidden);
        const next = (now + step + lists.length) % lists.length;
        openTab(next);
        lists[next].button.focus();
    });

    function refresh() {
        for (const row of rows) row();
        restart.hidden = !needsRestart();
    }
    onChange(refresh);
    document.addEventListener('fullscreenchange', refresh);
    openTab(0);
    refresh();
    return page;
}