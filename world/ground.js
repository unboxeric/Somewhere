import { worldSize } from './scale.js';


// Read the height and surface of the island 
export function createGround(geometry) {
    const positions = geometry.attributes.position;
    const normals = geometry.attributes.normal;
    const blend = geometry.attributes.terrainBlend;

    const cells = 768;
    const width = cells + 1;

    const result = {
        height: 0,
        up: 1,
        grass: 0,
        rock: 0,
        sand: 0,
        forest: 0
    };

    function sample(x, z) {
        const u = (x / worldSize + 0.5) * cells;
        const v = (z / worldSize + 0.5) * cells;

        const column = Math.floor(u);
        const row = Math.floor(v);

        if (
            column < 0 || row < 0 ||
            column >= cells || row >= cells
        ) {
            return null;
        }

        const a = row * width + column;
        const b = a + width;
        const c = b + 1;
        const d = a + 1;

        // Water starts below zero
        if (
            positions.getY(a) < 0 || positions.getY(b) < 0 ||
            positions.getY(c) < 0 || positions.getY(d) < 0
        ) {
            return null;
        }

        const s = u - column;
        const t = v - row;

        const first = s + t < 1;

        const i = first ? a : c;
        const j = first ? d : b;
        const k = first ? b : d;

        const p = first ? s : 1 - s;
        const q = first ? t : 1 - t;
        const o = 1 - p - q;

        const mix = (attribute, part) =>
            attribute.array[i * attribute.itemSize + part] * o +
            attribute.array[j * attribute.itemSize + part] * p +
            attribute.array[k * attribute.itemSize + part] * q;

        result.height = mix(positions, 1);
        result.up = mix(normals, 1);

        result.grass = mix(blend, 0);
        result.rock = mix(blend, 1);
        result.sand = mix(blend, 2);
        result.forest = mix(blend, 3);

        return result;
    }

    return {
        cells,
        cellSize: worldSize / cells,
        sample
    };
}