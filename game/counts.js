import { metresPerUnit } from '../world/scale.js';

const runs = 3.4;

export function createCounts() {
    let numbers = {};
    let x = 0;
    let z = 0;

    let pace = 0;

    const get = (name) => numbers[name] ?? 0;

    function add(name, amount = 1) {
        numbers[name] = get(name) + amount;
    }

    function move(delta, feet, isRiding) {
        const way = Math.hypot(feet.x - x, feet.z - z) * metresPerUnit;
        x = feet.x;
        z = feet.z;

        if (delta <= 0 || way > 40 * delta + 0.5) return;
        const now = way / delta;
        pace += (now - pace) * Math.min(delta * 6, 1);
        if (way === 0) return;
        add(isRiding ? 'sail' : 'walk', way);
        if (!isRiding && now > runs) add('run', way);
    }

    function save() {
        return Object.fromEntries(Object.entries(numbers).map(
            ([name, amount]) => [name, Math.round(amount)]
        ));
    }

    function load(saved = {}) {
        numbers = { ...saved };
        pace = 0;
    }
    return { get, add, move, save, load, get pace() { return pace; } };
}
