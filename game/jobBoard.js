import { create } from '../menu/dom.js';
import { shop, words } from './design.js';
import { createIcon, pictureOf } from './icons.js';
import { createGains, createPress, createStamp, move, wordsOf } from './parts.js';

export function createJobBoard(game) {
    const row = create('div', 'notes');
    const count = create('p', 'text');
    const element = create('div', 'spread board', create('header', '',
        create('h2', '', shop.title), count), row);
    let offers = [];

    const isTaken = (job) => game.jobs.taken.includes(job);

    function createOffer(job, i) {
        const paper = create('div', 'paper',
            createIcon(pictureOf(job)), create('p', 'faint', job.series ?? job.area),
            create('h3', '', job.name), create('p', 'words', wordsOf(job)),
            create('p', 'sign', words.sign),
            create('p', 'task', job.text),
            create('p', 'reward', ...createGains(job)));
        const offer = create('article', 'offer', create('div', 'top-strip'), paper);
        const button = createPress(words.take, () => take(job, i));
        button.disabled = game.jobs.taken.length >= game.jobs.max;
        paper.append(button);
        offer.style.setProperty('--i', i);
        if (isTaken(job)) {
            paper.remove();
            offer.classList.add('empty');
            offer.append(createLeft(job, i));
        }
        return offer;
    }

    function createLeft(job, i) {
        const back = createPress(words.drop, () => {
            game.jobs.drop(job.id);
            draw(i);
            const paper = row.children[i].querySelector('.paper');
            move(paper, [
                { opacity: 0, transform: 'translateY(4em) rotate(8deg)' },
                { opacity: 1, transform: 'none' }
            ], 0.4);
        }, 'plain');
        return create('div', 'left-over', createStamp(words.taken), create('h3', '', job.name),
            create('p', '', words.inBook), back);
    }

    function take(job, i) {
        const paper = row.children[i].querySelector('.paper');
        if (!game.jobs.take(job.id)) return;
        const fall = move(paper, [
            { transform: 'none', opacity: 1 },
            { transform: 'translate(0.6em, 0.5em) rotate(3deg)', opacity: 1, offset: 0.3 },
            { transform: 'translate(1.6em, 15em) rotate(17deg)', opacity: 0 }
        ], 0.65, { easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)', fill: 'forwards' });
        if (fall) fall.onfinish = () => draw(i, true);
        else draw(i);
    }
    
    function draw(i = null, isNew = false) {
        const { taken, max } = game.jobs;
        const isFull = taken.length >= max;
        count.textContent = isFull ? words.tooMany : offers.length ? words.offers : words.noOffers;
        row.classList.toggle('still', i !== null);
        row.replaceChildren(...offers.map(createOffer));
        if (i === null) return;
        if (isNew) row.children[i].querySelector('.stamp').classList.add('new');
        row.children[i].querySelector('button')?.focus({ preventScroll: true });
    }

    function show() {
        offers = game.jobs.board();
        draw();
        return element;
    }
    return { show };
}
