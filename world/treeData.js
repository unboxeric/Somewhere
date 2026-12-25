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

const columns = 3;
const rows = 3;


export function createTreeData(ground) {
    const trees = [];
    const noise = new ImprovedNoise();

    let seed = 173;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

        return seed / 4294967296;
    }

    const steps = ground.cells * columns;
    const lines = ground.cells * rows;

    for (let row = 0; row < lines; row++) {
        for (let column = 0; column < steps; column++) {

            const x =
                ((column + random()) / steps - 0.5) * worldSize;

            const z =
                ((row + random()) / lines - 0.5) * worldSize;

            const chance = random();
            const kind = random();

            const place = ground.sample(x, z);

            if (!place) continue;

            const { height: y, up, grass, rock, sand, forest } = place;

            if (y < 0.0185 || up < 0.62 || rock > 0.62) continue;

            const patch =
                noise.noise(x * 0.9, z * 0.9, 40) +
                noise.noise(x * 3.1, z * 3.1, 52) * 0.55;

            const low = 1 - THREE.MathUtils.smoothstep(y, 0.03, 0.12);

            let density = forest * 1.25 + grass * 0.85;

            density *= 0.74 + patch * 0.9;
            density += low * sand * 0.16;
            density *= 1 - THREE.MathUtils.smoothstep(rock, 0.25, 0.62);

            if (chance > THREE.MathUtils.clamp(density, 0, 0.95)) {
                continue;
            }

            const beach = sand > 0.22;

            const palmChance = beach ? 1 : 0.025 + low * 0.38;

            let type;

            if (kind < palmChance) {
                type = palm;
            } else {
                const mix = random();

                type = mix < 0.4 ? 0 : mix < 0.64 ? 1 : 2;
            }

            const kindOfTree = species[type];

            const age = Math.pow(random(), 1.35);

            const metres = THREE.MathUtils.lerp(
                kindOfTree.low,
                kindOfTree.high,
                age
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

                fern: type !== palm && random() < 0.6
            });
        }
    }

    console.log('Generated trees:', trees.length);

    return trees;
}