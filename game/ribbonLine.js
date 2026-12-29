import { create } from '../menu/dom.js';
import { words } from './design.js';
import { createIcon } from './icons.js';
import { createGains, createMeter, iconOfReward } from './parts.js';

export function createRibbonLine() {
    const number = create('b', 'number');
    const meter = createMeter();
    const gifts = create('div', 'gifts');
    const text = create('p', 'text faint');
    const element = create('section', 'ribbons', create('header', '',
        createIcon('ribbon'), create('h3', '', words.ribbons), number),
    create('div', 'rope', meter.element, gifts), text);

    function draw(ribbons) {
        element.hidden = !ribbons;
        if (!ribbons) return;
        const { found, total, rewards = [] } = ribbons;
        const next = rewards.find(({ at }) => at > found);
        number.textContent = `${found} / ${total}`;
        meter.set(found / total);
        text.replaceChildren(...next ? [create('b', 'number', `${next.at}:`),
            ...createGains({ ...next, bonusText: next.text })] : [words.allRibbons]);
        gifts.replaceChildren(...rewards.map((reward) => {
            const gift = create('span', found >= reward.at ? 'has' : '',
                createIcon(iconOfReward(reward)), create('small', '', String(reward.at)));
            gift.style.left = `${reward.at / total * 100}%`;
            return gift;
        }));
    }
    return { element, draw };
}
