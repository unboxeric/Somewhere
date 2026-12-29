import { create } from '../menu/dom.js';
import { words } from './design.js';
import { createIcon, pictureOf } from './icons.js';
import {
    createChips, createGains, createMeter, createNote, createPress, iconOfReward, wordsOf
} from './parts.js';
import './jobs.css';

const filters = ['open', 'taken', 'done'];

export function createJobsPage(game) {
    const sum = create('span', 'number');
    const meter = createMeter();
    const parts = create('div', 'parts scroll');
    const chips = createChips([words.open, words.taken, words.done], (i) => {
        filter = filters[i];
        draw();
    }, words.show);
    const list = create('div', 'jobs scroll');
    const element = create('div', 'spread work',
        create('div', 'side',
            create('header', '', create('h2', '', words.jobs), meter.element, sum), parts),
        create('div', 'side', create('header', '', chips.row), list));
    let filter = 'open';
    let place = null;
    let opened = null;

    const isTaken = (job) => game.jobs.taken.includes(job);
    const stateOf = (job) => game.jobs.isDone(job.id) ? 'done'
        : isTaken(job) ? 'taken' : 'open';
    const areaOf = (job) => game.jobs.areas.find(({ name }) => name === job.area);

    function createPart(area) {
        const isOpen = area === null || area.isOpen;
        const jobs = area?.jobs ?? game.jobs.list;
        const done = jobs.filter(({ id }) => game.jobs.isDone(id)).length;
        const bar = createMeter();
        const button = create('button', 'part', create('span', 'name',
            area === null ? words.allAreas : isOpen ? area.name : words.secret));
        button.type = 'button';
        button.disabled = !isOpen;
        button.setAttribute('aria-pressed', place === (area?.name ?? null));
        bar.set(done / jobs.length, done / jobs.length);
        if (isOpen) {
            button.append(bar.element, create('span', 'number', `${done} / ${jobs.length}`));
        } else button.append(createIcon('lock'));
        button.addEventListener('click', () => {
            place = area?.name ?? null;
            draw(true);
        });
        return button;
    }

    function findJobs() {
        const { jobs } = game;
        const offered = new Set(jobs.areas.flatMap(({ name }) => jobs.board(name)));
        const found = jobs.list.filter((job) => stateOf(job) === filter
            && (place === null || job.area === place) && areaOf(job).isOpen);
        if (filter !== 'open') return found.map((job) => [job, true]);
        return [
            ...found.filter((job) => offered.has(job)).map((job) => [job, true]),

            ...place === null ? []
                : found.filter((job) => !offered.has(job)).map((job) => [job, false])
        ];
    }

    function createJob([job, canTake]) {
        const { jobs } = game;
        const state = stateOf(job);
        const isOpen = canTake && (state === 'taken' || opened === job.id);
        const isTracked = jobs.tracked === job.id;
        const top = create('button', 'top', createIcon(pictureOf(job)),
            create('span', 'name', canTake ? job.name : words.secret,
                create('small', '', canTake ? job.text : `${words.after} ${job.series}`)),
            ...state === 'done' ? [createIcon('smile')] : canTake
                ? createGains({ coins: job.coins }) : [createIcon('lock')]);
        top.type = 'button';
        top.disabled = !canTake;
        top.setAttribute('aria-expanded', isOpen);
        top.addEventListener('click', () => {
            opened = opened === job.id ? null : job.id;
            draw(true, job.id);
        });
        const card = create('article', `job ${state}${isOpen ? ' opened' : ''}${
            isTracked ? ' tracked' : ''}`, top);
        card.dataset.job = job.id;
        if (state === 'taken') {
            const bar = createMeter();
            bar.set(jobs.part(job), 0);
            card.append(create('div', 'progress', bar.element,
                create('span', 'number', String(jobs.amount(job)))));
        }
        if (isOpen) card.append(createMore(job, state, isTracked));
        return card;
    }

    function createMore(job, state, isTracked) {
        const { jobs } = game;
        const more = create('div', 'more');
        if (job.note) more.append(createNote(wordsOf(job), words.sign));
        const act = (change) => () => {
            change();
            draw(true, job.id);
        };
        const buttons = create('div', 'buttons');
        if (state === 'open') {
            const button = createPress(words.take, () => {
                if (!jobs.take(job.id)) return;
                filter = 'taken';
                draw(false, job.id);
            });
            button.disabled = jobs.taken.length >= jobs.max;
            buttons.append(button);
            if (button.disabled) buttons.append(create('span', 'faint', words.tooMany));
        } else if (state === 'taken') {
            buttons.append(
                createPress(isTracked ? words.unfollow : words.follow,
                    act(() => jobs.track(isTracked ? null : job.id)), isTracked ? 'plain' : ''),
                createPress(words.drop, act(() => jobs.drop(job.id)), 'plain'));
        }
        more.append(create('p', 'reward', ...createGains({ ...job, coins: 0 })), buttons);
        return more;
    }

    function createChoice(job) {
        return create('section', 'choice', create('h3', '', words.choose),
            create('p', 'faint', job.name),
            create('div', 'two', ...job.choices.map((choice, i) => {
                const button = create('button', 'gift',
                    createIcon(iconOfReward(choice)),
                    ...createGains({ ...choice, bonusText: choice.text }));
                button.type = 'button';
                button.addEventListener('click', () => {
                    game.jobs.choose(job.id, i);
                    draw();
                    list.querySelector('button')?.focus();
                });
                return button;
            })));
    }

    function draw(keepScroll = false, focusOn = null) {
        const { jobs } = game;
        const scroll = parts.scrollTop;
        const found = findJobs();
        sum.textContent = `${jobs.doneCount} / ${jobs.total}`;
        meter.set(jobs.doneCount / jobs.total);
        chips.choose(filters.indexOf(filter));
        chips.buttons[1].textContent = `${words.taken} ${jobs.taken.length} / ${jobs.max}`;
        parts.replaceChildren(...[null, ...jobs.areas].map(createPart));
        parts.scrollTop = scroll;
        const cards = found.flatMap((item, i) => {
            const { area } = item[0];
            const card = createJob(item);
            card.style.setProperty('--i', Math.min(i, 9));

            const isFirst = place === null && area !== found[i - 1]?.[0].area;
            return isFirst ? [create('h3', '', area), card] : [card];
        });
        list.classList.toggle('still', keepScroll);
        list.replaceChildren(...(jobs.waiting ?? []).map(createChoice), ...cards);
        if (!cards.length) list.append(create('p', 'none', createIcon('smile'), words.noJobs));
        if (focusOn) {
            list.querySelector(`[data-job="${focusOn}"] button`)?.focus({ preventScroll: keepScroll });
        } else if (keepScroll) parts.querySelector('[aria-pressed="true"]')?.focus();
    }

    return function show() {
        const { jobs } = game;
        filter = jobs.taken.length ? 'taken' : 'open';
        place = null;
        opened = null;
        draw();
        return element;
    };
}
