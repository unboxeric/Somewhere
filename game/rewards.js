import { words } from './design.js';
import { itemOf } from './inventory.js';
import { rules, words as jobWords } from './jobList.js';

export function sumBonuses(list) {
    const sum = {};
    for (const { bonus } of list) {
        for (const [name, amount] of Object.entries(bonus ?? {})) {
            sum[name] = (sum[name] ?? 0) + amount;
        }
    }
    return sum;
}

export const amountOf = (id, amount) =>
    `${amount} ${(amount > 1 && jobWords.many[id]) || itemOf(id).name.toLowerCase()}`;

export function rewardText({ coins, gives, text }) {
    const items = Object.entries(gives ?? {}).map(([id, amount]) => amountOf(id, amount));
    return [coins && `${coins} ${words.coins}`, ...items, text]
        .filter(Boolean).join(' + ');
}

export function rewardIcon({ gives, bonus }) {
    return Object.keys(gives ?? {})[0]
        ?? rules.bonusIcons[Object.keys(bonus ?? {})[0]] ?? 'coins';
}
