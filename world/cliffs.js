import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { distance as far } from './distance.js';
import { toWorld } from './scale.js';

export function addCliffDetail(geometry) {
    const positions = geometry.attributes.position;
    const original = geometry.index.array;
    const vertices = Array.from(positions.array);
    const normals = Array.from(geometry.attributes.normal.array);
    const materials = Array.from(geometry.attributes.terrainBlend.array);
    const kinds = Array.from(geometry.attributes.terrainKind.array);
    const noise = new ImprovedNoise();

    const longest = toWorld(13);
    const limit = 2 ** 24;
    let edges = new Map();
    let detailed = [];

    function midpoint(a, b) {
        const height = Math.min(vertices[a * 3 + 1], vertices[b * 3 + 1]);
        const rock = Math.min(materials[a * 4 + 1], materials[b * 4 + 1]);
        const length = Math.hypot(
            vertices[a * 3] - vertices[b * 3],
            vertices[a * 3 + 1] - vertices[b * 3 + 1],
            vertices[a * 3 + 2] - vertices[b * 3 + 2]
        );
        if (height < 0.2 || length < longest || rock < 0.35) return -1;
        const key = Math.min(a, b) * limit + Math.max(a, b);
        if (edges.has(key)) return edges.get(key);
        const index = vertices.length / 3;
        const middle = [0, 1, 2].map(
            (i) => (vertices[a * 3 + i] + vertices[b * 3 + i]) / 2
        );
        const side = [0, 1, 2].map(
            (i) => (normals[a * 3 + i] + normals[b * 3 + i]) / 2
        );
        const [x, y, z] = middle;

        // Big buttresses, then smaller edges and holes
        const scale = 0.5 / length;
        const ridge = 0.24 - Math.abs(noise.noise(x * 5, y * 1.6, z * 5 + 40));
        const rough = noise.noise(x * scale, y * scale, z * scale + 13);
        const out = (ridge * 0.3 + rough * 0.16) * Math.min(length, 0.2) * rock;
        for (let i = 0; i < 3; i++) {
            vertices.push(middle[i] + side[i] * out);
            normals.push(side[i]);
        }
        for (let i = 0; i < 4; i++) {
            materials.push((materials[a * 4 + i] + materials[b * 4 + i]) / 2);
            kinds.push((kinds[a * 4 + i] + kinds[b * 4 + i]) / 2);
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
    let triangles = original;
    for (let pass = 0; pass < 5; pass++) {
        edges = new Map();
        detailed = [];
        for (let i = 0; i < triangles.length; i += 3) {
            const a = triangles[i];
            const b = triangles[i + 1];
            const c = triangles[i + 2];
            split(a, b, c, midpoint(a, b), midpoint(b, c), midpoint(c, a));
        }
        triangles = detailed;
        if (edges.size === 0) break;
    }
    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(vertices, 3)
    );
    geometry.setAttribute(
        'terrainBlend',
        new THREE.Float32BufferAttribute(materials, 4)
    );
    geometry.setAttribute(
        'terrainKind',
        new THREE.Float32BufferAttribute(kinds, 4)
    );
    geometry.deleteAttribute('normal');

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
        if (close && distance > 32 * far.mountain) {
            close = false;
            geometry.setDrawRange(
                detailed.length,
                original.length
            );
        }
        if (!close && distance < 26 * far.mountain) {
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
        vertices.length / 3 - positions.count
    );
}