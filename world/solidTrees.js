import { toWorld } from './scale.js';

const trunks = {
    tree_1: 0.27,
    tree_2: 0.27,
    tree_3: 0,
    palm: 0.24,
    deadTree: 0.3
};

const player = toWorld(0.28);

const square = toWorld(20);
const squareOf = (x) => Math.floor(x / square);
const nameOf = (i, j) => i * 10000 + j;

export function createSolidTrees(treeData) {
    const squares = new Map();
    for (const tree of treeData) {
        const thick = trunks[tree.name] * tree.scale;
        if (!thick) continue;
        const name = nameOf(squareOf(tree.x), squareOf(tree.z));
        if (!squares.has(name)) squares.set(name, []);
        squares.get(name).push({ tree, thick });
    }

    function push(point) {
        const column = squareOf(point.x);
        const row = squareOf(point.z);
        for (let i = column - 1; i <= column + 1; i++) {
            for (let j = row - 1; j <= row + 1; j++) {
                for (const { tree, thick } of squares.get(nameOf(i, j)) ?? []) {
                    const x = point.x - tree.x;
                    const z = point.z - tree.z;
                    const away = Math.hypot(x, z);
                    const room = thick + player;
                    if (away >= room || away === 0) continue;
                    point.x = tree.x + x / away * room;
                    point.z = tree.z + z / away * room;
                }
            }
        }
        return point;
    }

    function remove(tree) {
        const name = nameOf(squareOf(tree.x), squareOf(tree.z));
        const list = squares.get(name) ?? [];
        const place = list.findIndex((entry) => entry.tree === tree);
        if (place >= 0) list.splice(place, 1);
    }
    return { push, remove };
}