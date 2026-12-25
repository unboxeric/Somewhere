import * as THREE from 'three';
import { toWorld } from './scale.js';

const species = [
    'island_tree_01',
    'island_tree_02',
    'island_tree_03'
];

export function createTreeData(geometry, treePositions) {
    const trees = [];

    const positions = geometry.attributes.position;
    const normals = geometry.attributes.normal;
    const blend = geometry.attributes.terrainBlend;

    let seed = 173;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

        return seed / 4294967296;
    }

    for (const index of treePositions) {
        const x = positions.getX(index);
        const y = positions.getY(index);
        const z = positions.getZ(index);

        const slope = normals.getY(index);

        const grass = blend.getX(index);
        const rock = blend.getY(index);
        const sand = blend.getZ(index);
        const forest = blend.getW(index);

        // Skip unsuitable terrain
        if (y < 0.025) continue;
        if (slope < 0.65) continue;
        if (sand > 0.3) continue;
        if (rock > 0.5) continue;

        const density = THREE.MathUtils.clamp(
            forest * 0.95 + grass * 0.55,
            0.15,
            1
        );

        if (random() > density) continue;

        const type = Math.floor(random() * species.length);

        const height = toWorld(12 + random() * 16);
        const width = height * (0.65 + random() * 0.4);

        trees.push({
            id: index,
            x,
            y,
            z,
            species: type,
            name: species[type],
            height,
            width,
            rotation: random() * Math.PI * 2,
            brightness: 0.75 + random() * 0.3,
            windPhase: random() * Math.PI * 2,
            fern: random() < 0.65
        });
    }

    console.log('Generated trees:', trees.length);

    return trees;
}