import { MathUtils } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { worldSize } from './scale.js';

const { clamp, smoothstep } = MathUtils;
const noise = new ImprovedNoise();

const amount = {
    lava: 0.3,

    scree: 0.35,

    red: 0.06,

    coral: 0.35
};
export const kinds = ['lava', 'scree', 'red', 'coral'];

let map = null;
let side = 0;

function blur(values, reach) {
    const sums = new Float64Array((side + 1) ** 2);
    for (let row = 0; row < side; row++) {
        let line = 0;
        for (let column = 0; column < side; column++) {
            line += values[row * side + column];
            sums[(row + 1) * (side + 1) + column + 1] =
                sums[row * (side + 1) + column + 1] + line;
        }
    }
    const result = new Float32Array(side * side);
    for (let row = 0; row < side; row++) {
        const top = Math.max(row - reach, 0);
        const bottom = Math.min(row + reach + 1, side);
        for (let column = 0; column < side; column++) {
            const left = Math.max(column - reach, 0);
            const right = Math.min(column + reach + 1, side);
            const total =
                sums[bottom * (side + 1) + right] -
                sums[top * (side + 1) + right] -
                sums[bottom * (side + 1) + left] +
                sums[top * (side + 1) + left];
            result[row * side + column] =
                total / ((bottom - top) * (right - left));
        }
    }
    return result;
}

function findVolcanoes(land, metres) {
    const volcanic = new Uint8Array(land.length);
    const seen = new Uint8Array(land.length);
    for (let start = 0; start < land.length; start++) {
        if (!land[start] || seen[start]) continue;
        const island = [start];
        let highest = 0;
        seen[start] = 1;
        for (let k = 0; k < island.length; k++) {
            const i = island[k];
            highest = Math.max(highest, metres[i]);
            for (const j of [i - 1, i + 1, i - side, i + side]) {
                if (!land[j] || seen[j]) continue;
                seen[j] = 1;
                island.push(j);
            }
        }
        if (highest > 15) for (const i of island) volcanic[i] = 1;
    }
    return volcanic;
}

export function createCoast(land, metres, width) {
    side = width;
    map = new Float32Array(land.length * 4);
    const volcanic = findVolcanoes(land, metres);
    const around = blur(land, 11);
    const near = blur(volcanic, 5);
    for (let i = 0; i < land.length; i++) {
        const x = ((i % width) / (width - 1) - 0.5) * worldSize;
        const z = (Math.floor(i / width) / (width - 1) - 0.5) * worldSize;
        const patch =
            noise.noise(x * 0.55, z * 0.55, 140) +
            noise.noise(x * 1.9, z * 1.9, 141) * 0.4;

        const point = 0.5 - around[i];
        map[i * 4] = near[i] > 0.02 ? smoothstep(
            point * 2.2 + patch * 0.8 + amount.lava - 0.5, 0.05, 0.3
        ) : 0;
        map[i * 4 + 3] = near[i] > 0.02 ? 0 : smoothstep(
            patch + point * 0.8 + amount.coral - 0.5, 0.05, 0.3
        );
    }
}

export function createGeology(positions, normals, inland) {
    const heights = new Float32Array(side * side);
    for (let i = 0; i < heights.length; i++) heights[i] = positions.getY(i);
    const around = blur(heights, 6);
    const cell = worldSize / (side - 1);
    for (let i = 0; i < heights.length; i++) {
        const k = i * 4;
        const row = Math.floor(i / side);
        const column = i % side;
        const away = inland(i);
        const x = positions.getX(i);
        const z = positions.getZ(i);
        const height = heights[i];
        const slope = 1 - normals.getY(i);
        const coast = 1 - smoothstep(away, 2.5, 4);
        map[k] *= coast * (1 - smoothstep(height, 0.06, 0.2));
        map[k + 3] *= coast;
        if (away <= 0 || row < 8 || column < 8 ||
            row >= side - 8 || column >= side - 8) continue;

        // Look uphill: a wall above means stones below
        let wall = 0;
        let drop = 0;
        for (let turn = 0; turn < 8; turn++) {
            const angle = turn * Math.PI / 4;
            for (const far of [3, 6]) {
                const j = i +
                    Math.round(Math.sin(angle) * far) * side +
                    Math.round(Math.cos(angle) * far);
                const steep = (heights[j] - height) / (far * cell);
                wall = Math.max(wall, steep);
                drop = Math.max(drop, -steep);
            }
        }
        const patch =
            noise.noise(x * 1.3, z * 1.3, 160) +
            noise.noise(x * 5, z * 5, 161) * 0.5;
        map[k + 1] = smoothstep(
            wall + patch * 0.35 + (amount.scree - 0.5) * 0.6, 0.85, 1.25
        ) * (1 - smoothstep(slope, 0.3, 0.5)) *
            (1 - smoothstep(drop, 0.75, 1.2)) * smoothstep(height, 0.05, 0.2);

        const ridge = (height - around[i]) / (cell * 6);
        map[k + 2] = smoothstep(
            ridge * 2.6 + patch * 0.55 + amount.red - 0.5, 0.22, 0.5
        ) * smoothstep(height, 0.12, 0.3)
            * (1 - smoothstep(height, 1.5, 2.2))
            * (1 - smoothstep(slope, 0.2, 0.42)) * (1 - map[k + 1]);
    }
    return map;
}

const found = { lava: 0, scree: 0, red: 0, coral: 0 };

export function geologyAt(x, z) {
    const u = clamp((x / worldSize + 0.5) * (side - 1), 0, side - 1.01);
    const v = clamp((z / worldSize + 0.5) * (side - 1), 0, side - 1.01);
    const column = Math.floor(u);
    const row = Math.floor(v);
    const s = u - column;
    const t = v - row;
    const a = (row * side + column) * 4;
    const b = a + side * 4;
    for (let i = 0; i < 4; i++) {
        found[kinds[i]] =
            (map[a + i] * (1 - s) + map[a + 4 + i] * s) * (1 - t) +
            (map[b + i] * (1 - s) + map[b + 4 + i] * s) * t;
    }
    return found;
}