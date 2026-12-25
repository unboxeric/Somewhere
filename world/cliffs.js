import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

export function addCliffDetail(geometry) {
    const positions = geometry.attributes.position;
    const blend = geometry.attributes.terrainBlend;
    const original = geometry.index.array;

    const vertices = Array.from(positions.array);
    const materials = Array.from(blend.array);

    const edges = new Map();
    const detailed = [];

    const noise = new ImprovedNoise();

    function midpoint(a, b) {
        const rock = Math.min(
            blend.getY(a),
            blend.getY(b)
        );

        const height = Math.min(
            positions.getY(a),
            positions.getY(b)
        );

        if (rock < 0.5 || height < 0.2) {
            return -1;
        }

        const key =
            Math.min(a, b) * positions.count +
            Math.max(a, b);

        if (edges.has(key)) {
            return edges.get(key);
        }

        const x = (
            positions.getX(a) +
            positions.getX(b)
        ) / 2;

        const y = (
            positions.getY(a) +
            positions.getY(b)
        ) / 2;

        const z = (
            positions.getZ(a) +
            positions.getZ(b)
        ) / 2;

        const ridge = noise.noise(
            x * 6,
            z * 6,
            y * 0.8 + 13
        );

        const offset =
            (0.22 - Math.abs(ridge)) *
            0.042 *
            rock;

        const index = vertices.length / 3;

        vertices.push(
            x,
            y + offset,
            z
        );

        for (let i = 0; i < 4; i++) {
            const value = (
                blend.array[a * 4 + i] +
                blend.array[b * 4 + i]
            ) / 2;

            materials.push(value);
        }

        edges.set(key, index);

        return index;
    }

    function split(a, b, c, ab, bc, ca) {
        if (ab < 0 && bc < 0 && ca < 0) {
            detailed.push(a, b, c);
            return;
        }

        if (ab < 0) {
            split(b, c, a, bc, ca, ab);
            return;
        }

        if (bc < 0 && ca < 0) {
            detailed.push(
                a, ab, c,
                ab, b, c
            );

            return;
        }

        if (ca >= 0 && bc < 0) {
            split(c, a, b, ca, ab, bc);
            return;
        }

        if (ca < 0) {
            detailed.push(
                a, ab, c,
                ab, bc, c,
                ab, b, bc
            );

            return;
        }

        detailed.push(
            a, ab, ca,
            ab, b, bc,
            ca, bc, c,
            ab, bc, ca
        );
    }

    for (let i = 0; i < original.length; i += 3) {
        const a = original[i];
        const b = original[i + 1];
        const c = original[i + 2];

        const ab = midpoint(a, b);
        const bc = midpoint(b, c);
        const ca = midpoint(c, a);

        split(a, b, c, ab, bc, ca);
    }

    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(vertices, 3)
    );

    geometry.setAttribute(
        'terrainBlend',
        new THREE.Float32BufferAttribute(materials, 4)
    );

    geometry.deleteAttribute('normal');

    // Our terrain shader uses position-based mapping.
    geometry.deleteAttribute('uv');

    geometry.setIndex(detailed);

    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    const indices = new Uint32Array(
        detailed.length + original.length
    );

    indices.set(detailed);
    indices.set(original, detailed.length);

    geometry.setIndex(
        new THREE.BufferAttribute(indices, 1)
    );

    let close = true;

    geometry.setDrawRange(0, detailed.length);

    geometry.userData.updateDetail = (distance) => {
        if (close && distance > 32) {
            close = false;

            geometry.setDrawRange(
                detailed.length,
                original.length
            );
        }

        if (!close && distance < 26) {
            close = true;

            geometry.setDrawRange(
                0,
                detailed.length
            );
        }
    };

    console.log(
        'Original terrain triangles:',
        original.length / 3
    );

    console.log(
        'Detailed terrain triangles:',
        detailed.length / 3
    );

    console.log(
        'Additional cliff vertices:',
        edges.size
    );
}