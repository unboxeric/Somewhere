import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const noise = new ImprovedNoise();


export function createVegetation(geometry, treePositions) {
    const positions = geometry.attributes.position;

    const random = THREE.MathUtils.seededRandom;
    random(88);

    const detailed = new THREE.IcosahedronGeometry(1, 0);
    const distant = new THREE.OctahedronGeometry(1);

    const material = new THREE.MeshLambertMaterial();

    const trees = new THREE.InstancedMesh(
        detailed,
        material,
        treePositions.length
    );

    const tree = new THREE.Object3D();
    const color = new THREE.Color();

    let count = 0;


    for (const index of treePositions) {
        const x = positions.getX(index);
        const y = positions.getY(index);
        const z = positions.getZ(index);

        // Leave some natural clearings
        const density = noise.noise(x * 0.45, z * 0.45, 12);

        if (density < -0.35) continue;
        if (random() < 0.24) continue;

        const radius = 0.032 + random() * 0.053;
        const height = radius * (1 + random() * 0.7);

        tree.position.set(
            x + (random() - 0.5) * 0.048,
            y + radius * 0.46,
            z + (random() - 0.5) * 0.048
        );

        tree.scale.set(radius, height, radius);
        tree.rotation.y = random() * Math.PI * 2;

        tree.updateMatrix();

        trees.setMatrixAt(count, tree.matrix);


        // Slight colour differences between trees
        const hue = 0.23 + random() * 0.11;
        const saturation = 0.36 + random() * 0.27;
        const lightness = 0.105 + random() * 0.135;

        color.setHSL(hue, saturation, lightness);

        trees.setColorAt(count, color);

        count++;
    }

    trees.count = count;

    trees.instanceMatrix.needsUpdate = true;

    if (trees.instanceColor) {
        trees.instanceColor.needsUpdate = true;
    }

    trees.castShadow = false;
    trees.receiveShadow = true;

    trees.computeBoundingSphere();


    // Use simpler trees when zoomed out
    function update(distance) {
        if (distance > 39) {
            trees.geometry = distant;
        } else if (distance < 33) {
            trees.geometry = detailed;
        }
    }

    return { trees, update };
}