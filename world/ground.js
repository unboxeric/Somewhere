import { worldSize } from './scale.js';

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
        forest: 0,
        open: 0
    };

    const squares = 3072;
    const openLand = new Uint8Array(squares * squares);

    function clear(x, z, radius, bare = false) {
        const size = squares / worldSize;
        const reach = Math.ceil(radius * size * 1.2);
        const middleX = Math.round((x / worldSize + 0.5) * squares);
        const middleZ = Math.round((z / worldSize + 0.5) * squares);
        for (let j = -reach; j <= reach; j++) {
            for (let i = -reach; i <= reach; i++) {
                const angle = Math.atan2(j, i);

                // Nature never makes a perfect circle
                const edge = radius * size * (
                    1 + Math.sin(angle * 3 + x * 9) * 0.1
                    + Math.sin(angle * 7 + z * 9) * 0.06
                );
                if (Math.hypot(i, j) > edge) continue;
                const index = (middleZ + j) * squares + middleX + i;
                openLand[index] = Math.max(openLand[index] ?? 0, bare ? 2 : 1);
            }
        }
    }

    function heightAt(x, z) {
        const u = (x / worldSize + 0.5) * cells;
        const v = (z / worldSize + 0.5) * cells;
        const column = Math.floor(u);
        const row = Math.floor(v);
        if (column < 0 || row < 0 || column >= cells || row >= cells) {
            return -Infinity;
        }
        const s = u - column;
        const t = v - row;
        const a = row * width + column;
        const left = positions.getY(a + width);
        const top = positions.getY(a + 1);
        if (s + t < 1) {
            const corner = positions.getY(a);
            return corner + (top - corner) * s + (left - corner) * t;
        }
        const corner = positions.getY(a + width + 1);
        return corner + (left - corner) * (1 - s) + (top - corner) * (1 - t);
    }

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
        result.open = openLand[
            Math.floor((z / worldSize + 0.5) * squares) * squares +
            Math.floor((x / worldSize + 0.5) * squares)
        ];
        return result;
    }
    return {
        cells,
        cellSize: worldSize / cells,
        sample,
        heightAt,
        clear
    };
}