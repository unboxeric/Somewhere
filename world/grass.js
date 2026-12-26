import * as THREE from 'three';
import { distance as far } from './distance.js';
import { toWorld } from './scale.js';
import { foliage, leafLight, windShader } from './foliage.js';

const { smoothstep } = THREE.MathUtils;

const wide = (tiles) => Math.round((tiles * far.grass - 1) / 2) * 2 + 1;
const settings = {
    grass: { spacing: 0.32, perTile: 22, tiles: wide(9), simple: 13 },
    taro: { spacing: 1.15, perTile: 13, tiles: wide(7), simple: 24 },
    strap: { spacing: 1.6, perTile: 9, tiles: wide(7), simple: 24 }
};
const tallest = 45;

function createRandom(seed) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}

function hash(x, z, salt) {
    let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ salt;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function createShape(leaves, keep, addLeaf) {
    const position = [];
    const normal = [];
    const paint = [];
    const index = [];
    let simpleCount = 0;
    for (let i = 0; i < leaves; i++) {
        addLeaf(i, {
            point(p, n, light, edge = [0, 0]) {
                position.push(...p);
                normal.push(...n);
                paint.push(light, i < keep ? 0 : 1, ...edge);
                return position.length / 3 - 1;
            },
            triangle: (a, b, c) => index.push(a, b, c)
        });
        if (i === keep - 1) simpleCount = index.length;
    }
    return {
        index: new THREE.BufferAttribute(new Uint16Array(index), 1),
        position: new THREE.Float32BufferAttribute(position, 3),
        normal: new THREE.Float32BufferAttribute(normal, 3),
        paint: new THREE.Float32BufferAttribute(paint, 4),
        simpleCount
    };
}

function createTuft() {
    const random = createRandom(61);
    return createShape(13, 6, (i, leaf) => {
        const angle = i * 2.4 + random();
        const out = Math.sqrt(random()) * 0.3;
        const x = Math.cos(i * 4.1 + random()) * out;
        const z = Math.sin(i * 4.1 + random()) * out;
        const dx = Math.cos(angle);
        const dz = Math.sin(angle);
        const height = 0.45 + random() * 0.55;
        const lean = 0.2 + random() * 0.6;
        const width = 0.0065 + random() * 0.0065;
        const points = [];

        for (const [t, w] of [[0, 1], [0.5, 0.8], [1, 0]]) {
            const bend = lean * t * t * height;
            const y = height * t * (1 - lean * t * 0.35);
            for (const s of w ? [-1, 1] : [0]) {
                points.push(leaf.point([
                    x + dx * bend - dz * width * w * s,
                    y,
                    z + dz * bend + dx * width * w * s
                ], [dx * 0.35, 1, dz * 0.35], y, [-dz * w * s, dx * w * s]));
            }
        }
        const [a, b, c, d, tip] = points;
        leaf.triangle(a, b, d);
        leaf.triangle(a, d, c);
        leaf.triangle(c, d, tip);
    });
}

function createPlant({ leaves, keep, stalk, outline, wide, droop, fold }) {
    const random = createRandom(leaves * 97);
    return createShape(leaves, keep, (i, leaf) => {
        const angle = i * 2.4 + random() * 0.5;
        const dx = Math.cos(angle);
        const dz = Math.sin(angle);
        const up = 1.15 - i / leaves * 0.75 + random() * 0.15;
        const long = 0.75 + random() * 0.4;
        const light = 0.75 + random() * 0.4;
        const steps = outline.length - 1;

        let away = 0.02;
        let height = 0;
        let previous = null;
        const walk = (length, pitch) => {
            away += Math.cos(pitch) * length;
            height += Math.sin(pitch) * length;
        };
        if (stalk) {
            const bottom = [
                leaf.point([-dz * 0.008, 0, dx * 0.008], [0, 1, 0], 0.35),
                leaf.point([dz * 0.008, 0, -dx * 0.008], [0, 1, 0], 0.35)
            ];
            walk(stalk * long, up);
            const top = leaf.point(
                [dx * away, height, dz * away], [0, 1, 0], 0.5
            );
            leaf.triangle(bottom[0], bottom[1], top);
        }
        const blade = (stalk ? 0.42 : 0.95) * long;
        for (let step = 0; step <= steps; step++) {
            const t = step / steps;
            const pitch = up * (stalk ? 0.25 : 1) - droop * t;
            if (step) walk(blade / steps, pitch);
            const w = outline[step] * wide * long;
            const n = [-Math.sin(pitch) * dx, Math.cos(pitch), -Math.sin(pitch) * dz];
            const row = [-1, 0, 1].map((s) => leaf.point([
                dx * away - dz * w * s,
                height + Math.abs(s) * w * fold,
                dz * away + dx * w * s
            ], [
                n[0] + dz * s * fold * 0.9,
                n[1],
                n[2] - dx * s * fold * 0.9
            ], light * (s ? 0.86 : 1.25) * (0.75 + t * 0.35)));
            if (previous) {
                for (const k of [0, 1]) {
                    leaf.triangle(previous[k], previous[k + 1], row[k + 1]);
                    leaf.triangle(previous[k], row[k + 1], row[k]);
                }
            }
            previous = row;
        }
    });
}

function createMaterial(kind, reach, simple) {
    const isGrass = kind === 'grass';
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
        shader.uniforms.foliageTime = foliage.time;
        shader.vertexShader = `
            attribute vec4 tuft;
            attribute vec3 look;
            attribute vec4 paint;
            varying vec3 vGrass;
            ${windShader}
        ` + shader.vertexShader
            .replace('#include <beginnormal_vertex>', `
                float turn = tuft.w * 6.2832;
                float c = cos(turn);
                float s = sin(turn);
                vec3 objectNormal = vec3(
                    c * normal.x + s * normal.z,
                    normal.y,
                    c * normal.z - s * normal.x
                );
            `)
            .replace('#include <begin_vertex>', `
                // Plants get smaller before they end, so no edge is visible
                float away = distance(cameraPosition.xz, tuft.xz);
                float far = 1.0 - smoothstep(
                    ${(reach * 0.55).toFixed(6)},
                    ${(reach * 0.98).toFixed(6)},
                    away
                );
                float few = smoothstep(
                    ${(simple * 0.55).toFixed(6)},
                    ${simple.toFixed(6)},
                    away
                );
                float size = look.x * far * (1.0 - few * paint.y);

                // Blades must shrink in every direction, or flat pieces
                // poke out of the sand as black specks
                float wide = ${isGrass
                    ? `smoothstep(0.0, ${toWorld(0.12).toFixed(7)}, size)
                        * ${toWorld(1).toFixed(7)} * (1.0 + few * 0.7)`
                    : 'size'};
                vec3 blade = vec3(
                    (c * position.x + s * position.z) * wide,
                    position.y * size,
                    (c * position.z - s * position.x) * wide
                );

                // Blades thinner than a pixel would break into dots
                blade.xz += vec2(
                    c * paint.z + s * paint.w,
                    c * paint.w - s * paint.z
                ) * away * 0.0005 * step(0.0000001, size);
                float tip = position.y * position.y;
                float gust = sin(
                    foliageTime * 2.6 + tuft.x * 260.0 + tuft.z * 190.0
                );
                blade.xz += (
                    windAt(tuft.xyz) * 0.55 + vec2(gust, gust * 0.6) * 0.09
                ) * tip * size * ${isGrass ? '1.0' : '0.45'};
                vec3 transformed = tuft.xyz + blade;
                ${isGrass ? `
                // Dark at the roots, dry and bright at the tips
                vGrass = mix(
                    vec3(0.045, 0.062, 0.018),
                    mix(
                        vec3(0.13, 0.2, 0.042),
                        vec3(0.3, 0.27, 0.1),
                        look.y
                    ),
                    smoothstep(0.0, 0.9, position.y)
                ) * look.z;` : `
                vGrass = mix(
                    vec3(0.05, 0.115, 0.024),
                    vec3(0.13, 0.185, 0.035),
                    look.y
                ) * paint.x * look.z
                    * mix(0.45, 1.0, smoothstep(0.05, 0.6, position.y));`}
            `);
        shader.fragmentShader = `
            varying vec3 vGrass;
            const float leafiness = 1.0;
        ` + shader.fragmentShader
            .replace('#include <map_fragment>', 'diffuseColor.rgb = vGrass;')
            .replace('#include <normal_fragment_begin>', `
                vec3 normal = normalize(vNormal);
                vec3 nonPerturbedNormal = normal;
            `)
            .replace('#include <lights_fragment_end>', leafLight);
    };
    material.customProgramCacheKey = () => `ground-${kind}`;
    return material;
}

function createField(kind, shape, choose) {
    const { perTile, tiles, spacing, simple } = settings[kind];
    const step = toWorld(spacing);
    const width = perTile * step;
    const half = (tiles - 1) / 2;
    const reach = half * width;
    const near = toWorld(simple);
    const material = createMaterial(kind, reach, near);
    const group = new THREE.Group();
    const wrap = (value) => ((value % tiles) + tiles) % tiles;
    const slots = Array.from({ length: tiles * tiles }, () => {
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setIndex(shape.index);
        for (const name of ['position', 'normal', 'paint']) {
            geometry.setAttribute(name, shape[name]);
        }
        for (const [name, size] of [['tuft', 4], ['look', 3]]) {
            geometry.setAttribute(name, new THREE.InstancedBufferAttribute(
                new Float32Array(perTile * perTile * size), size
            ).setUsage(THREE.DynamicDrawUsage));
        }
        geometry.boundingSphere = new THREE.Sphere();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.receiveShadow = true;
        mesh.visible = false;
        group.add(mesh);
        return { mesh, column: null, row: null, count: 0 };
    });

    function fill(slot, column, row) {
        const { tuft, look } = slot.mesh.geometry.attributes;
        let count = 0;
        let low = Infinity;
        let high = -Infinity;
        for (let i = 0; i < perTile * perTile; i++) {
            const c = column * perTile + i % perTile;
            const r = row * perTile + Math.floor(i / perTile);
            const x = (c + hash(c, r, 1)) * step;
            const z = (r + hash(c, r, 2)) * step;
            const plant = choose(x, z, (salt) => hash(c, r, salt));
            if (!plant) continue;
            tuft.setXYZW(count, x, plant.y, z, hash(c, r, 5));
            look.setXYZ(
                count,
                plant.size,
                Math.pow(hash(c, r, 6), 2.2),
                0.75 + hash(c, r, 7) * 0.5
            );
            low = Math.min(low, plant.y);
            high = Math.max(high, plant.y);
            count++;
        }
        Object.assign(slot, { column, row, count });
        tuft.needsUpdate = true;
        look.needsUpdate = true;
        const { geometry } = slot.mesh;
        geometry.instanceCount = count;
        if (!count) return;
        const { center } = geometry.boundingSphere;
        center.set((column + 0.5) * width, (low + high) / 2, (row + 0.5) * width);
        geometry.boundingSphere.radius =
            Math.hypot(width * 0.71, (high - low) / 2) + toWorld(1.5);
    }

    function update({ x, z }) {
        const column = Math.floor(x / width);
        const row = Math.floor(z / width);
        const missing = [];
        for (let r = row - half; r <= row + half; r++) {
            for (let c = column - half; c <= column + half; c++) {
                const slot = slots[wrap(r) * tiles + wrap(c)];
                const away = Math.hypot(
                    Math.max(c * width - x, 0, x - (c + 1) * width),
                    Math.max(r * width - z, 0, z - (r + 1) * width)
                );
                const ready = slot.column === c && slot.row === r;
                if (!ready) missing.push({ slot, c, r, away });
                slot.mesh.visible = ready && slot.count > 0 && away < reach;
                slot.mesh.geometry.setDrawRange(
                    0, away > near ? shape.simpleCount : Infinity
                );
            }
        }

        missing.sort((a, b) => a.away - b.away);
        const some = missing.length > tiles * 2 ? missing.length : 2;
        for (const { slot, c, r } of missing.slice(0, some)) fill(slot, c, r);
    }
    return { group, update };
}

export function createGrass(ground) {
    const group = new THREE.Group();
    group.name = 'Grass';
    group.visible = false;

    const patchAt = (x, z) =>
        Math.sin(x * 57 + Math.sin(z * 41) * 1.7) *
        Math.sin(z * 63 + Math.sin(x * 37) * 1.9);

    function grassAt(x, z, random) {
        const place = ground.sample(x, z);
        if (!place || place.up < 0.6 || place.height < 0.0132) return null;
        if (place.open > 1) return null;
        const green =
            place.grass + place.forest * 0.75 -
            place.sand * 0.7 - place.rock * 0.8;
        const patch = patchAt(x, z);

        const beach = place.sand > 0.5
            ? smoothstep(patchAt(x * 0.3, z * 0.3), 0.15, 0.6)
                * smoothstep(place.height, 0.0132, 0.0165) * 1.1
            : 0;
        if (random(3) > green * 1.3 + patch * 0.35 + beach) return null;
        return {
            y: place.height - toWorld(0.03),
            size: toWorld(
                (0.2 + random(4) * 0.42) *
                (1 + patch * 0.4) *
                (place.forest > place.grass ? 0.8 : 1)
            )
        };
    }

    const plantAt = (salt, amount, small, big) => (x, z, random) => {
        const place = ground.sample(x, z);
        if (!place || place.up < 0.58 || place.height < 0.0145) return null;
        if (place.open) return null;
        const patch = patchAt(x * 0.37 + salt, z * 0.37 - salt);
        const shade =
            place.forest + place.grass * 0.45 -
            place.sand * 1.4 - place.rock * 0.7;
        const beach = place.sand > 0.5 ? smoothstep(patch, 0.3, 0.7) * 0.5 : 0;
        const chance = Math.max(
            shade * amount * smoothstep(patch, -0.55, 0.5),
            beach
        );
        if (random(3) > chance) return null;
        return {
            y: place.height - toWorld(0.04),
            size: toWorld(small + random(4) ** 1.6 * (big - small))
        };
    };
    const fields = [
        createField('grass', createTuft(), grassAt),
        createField('taro', createPlant({
            leaves: 8, keep: 4, stalk: 0.55, wide: 0.17, droop: 1.5, fold: 0.22,
            outline: [0.35, 0.95, 1, 0.72, 0.36, 0]
        }), plantAt(3, 0.95, 0.5, 1.35)),
        createField('strap', createPlant({
            leaves: 14, keep: 7, stalk: 0, wide: 0.055, droop: 2.0, fold: 0.35,
            outline: [0.45, 0.8, 1, 0.95, 0.65, 0]
        }), plantAt(11, 0.75, 0.6, 1.5))
    ];
    for (const field of fields) group.add(field.group);

    function update(camera) {
        const place = ground.sample(camera.position.x, camera.position.z);
        const high = camera.position.y - (place ? place.height : 0);
        group.visible = high < toWorld(tallest);
        if (!group.visible) return;
        for (const field of fields) field.update(camera.position);
    }
    return { mesh: group, update };
}