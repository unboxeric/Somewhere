import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { toWorld, worldSize } from './scale.js';

export const species = [
    { name: 'tree_1', model: 4.94, low: 9, high: 17, spread: 1.0 },
    { name: 'tree_2', model: 3.32, low: 7, high: 12.5, spread: 1.3 },
    { name: 'tree_3', model: 2.54, low: 1.6, high: 7.5, spread: 1.35 },
    { name: 'palm', model: 15.58, low: 10, high: 19, spread: 0.6 }
];

const palm = 3;

const tries = 4;

const forest = {
    jungle: 0.8,

    openLand: 0.028,

    clumps: 0.75,

    valleys: 0.35
};
const { clamp, lerp, smoothstep } = THREE.MathUtils;

function createValleyMap(ground) {
    const size = 200;
    const heights = new Float32Array(size * size);
    const at = (i) => ((i + 0.5) / size - 0.5) * worldSize;
    for (let j = 0; j < size; j++) {
        for (let i = 0; i < size; i++) {
            heights[j * size + i] = Math.max(ground.heightAt(at(i), at(j)), 0);
        }
    }
    const depth = new Float32Array(size * size);
    for (let j = 3; j < size - 3; j++) {
        for (let i = 3; i < size - 3; i++) {
            let around = 0;
            for (let k = 0; k < 8; k++) {
                const angle = k * Math.PI / 4;
                const row = j + Math.round(Math.sin(angle) * 3);
                const column = i + Math.round(Math.cos(angle) * 3);
                around += heights[row * size + column];
            }
            depth[j * size + i] = around / 8 - heights[j * size + i];
        }
    }
    return (x, z) => {
        const u = clamp((x / worldSize + 0.5) * size - 0.5, 0, size - 1.01);
        const v = clamp((z / worldSize + 0.5) * size - 0.5, 0, size - 1.01);
        const i = Math.floor(u);
        const j = Math.floor(v);
        const a = j * size + i;
        return lerp(
            lerp(depth[a], depth[a + 1], u - i),
            lerp(depth[a + size], depth[a + size + 1], u - i),
            v - j
        );
    };
}

export function createTreeData(ground) {
    const trees = [];
    const noise = new ImprovedNoise();
    const valleyAt = createValleyMap(ground);
    let seed = 173;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    function jungleAt(x, z, height) {
        const bendX = noise.noise(x * 0.8, z * 0.8, 3) * 0.9;
        const bendZ = noise.noise(x * 0.8, z * 0.8, 9) * 0.9;
        const wide = noise.noise((x + bendX) * 0.42, (z + bendZ) * 0.42, 40);
        const middle = noise.noise(x * 1.5 + bendZ, z * 1.5 - bendX, 52);
        const small = noise.noise(x * 4.6, z * 4.6, 64);
        const valley = clamp(valleyAt(x, z) * 5, -0.5, 0.5);
        const value = forest.jungle - 0.5
            + wide * 0.75 + middle * 0.42 + small * 0.16
            + valley * forest.valleys
            - smoothstep(height, 1.2, 2.6) * 0.15;
        return smoothstep(value, -0.05, 0.19);
    }
    const steps = ground.cells * tries;
    for (let row = 0; row < steps; row++) {
        for (let column = 0; column < steps; column++) {

            const x = ((column + random()) / steps - 0.5) * worldSize;
            const z = ((row + random()) / steps - 0.5) * worldSize;
            const chance = random();
            const kind = random();
            const place = ground.sample(x, z);
            if (!place || place.open) continue;
            const { height: y, up, grass, rock, sand } = place;

            if (y < 0.0062 || up < 0.62 || rock > 0.62) continue;
            const low = 1 - smoothstep(y, 0.03, 0.12);
            const beach = sand > 0.22;
            const jungle = jungleAt(x, z, y);

            const clump = smoothstep(
                noise.noise(x * 9.5, z * 9.5, 77)
                + noise.noise(x * 21, z * 21, 83) * 0.5, -0.22, 0.3
            );
            const soil = place.forest * 1.1 + grass;
            let density = soil * lerp(
                forest.openLand * (0.3 + clump * 1.7),
                0.62 * lerp(1, 0.25 + clump * 1.15, forest.clumps),
                jungle
            );

            const group = smoothstep(
                noise.noise(x * 1.7, z * 1.7, 21), -0.08, 0.3
            );
            density += low * sand
                * (0.018 + group * (0.06 + clump * 0.26));

            const wild = smoothstep(noise.noise(x * 0.9, z * 0.9, 33), -0.15, 0.2);
            density += low * sand * wild * clump * 0.4;
            density *= 1 - smoothstep(rock, 0.25, 0.62);
            if (chance > clamp(density, 0, 0.8)) continue;

            const palmChance = beach
                ? 1 - wild * 0.55
                : 0.02 + low * (0.16 + group * 0.5);
            let type;
            if (kind < palmChance) {
                type = palm;
            } else {
                const grove = noise.noise(x * 2.3, z * 2.3, 91) * 0.7;
                const mix = random() + grove;
                type = mix < 0.4 ? 0 : mix < 0.66 ? 1 : 2;

                if (jungle < 0.55 && random() < 0.5) type = 2;
            }
            const kindOfTree = species[type];
            const age = Math.pow(random(), 1.35);
            const full = type === palm ? 1 : lerp(0.62, 1.08, jungle);
            const metres = Math.min(
                lerp(kindOfTree.low, kindOfTree.high, age) * full, 19
            );
            const height = toWorld(metres);
            trees.push({
                id: trees.length,
                x,
                y,
                z,
                species: type,
                name: kindOfTree.name,
                height,
                width: height * kindOfTree.spread,
                scale: height / kindOfTree.model,
                rotation: random() * Math.PI * 2,
                brightness: 0.74 + random() * 0.42,
                warmth: random(),

                order: random() * 0.75 + (1 - metres / 19) * 0.25,
                fern: type !== palm && random() < 0.3 + jungle * 0.4
            });
        }
    }
    console.log('Generated trees:', trees.length);
    return trees;
}