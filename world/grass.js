import * as THREE from 'three';
import { toWorld } from './scale.js';
import { foliage, leafLight, windShader } from './foliage.js';

const cells = 180;
const spacing = toWorld(0.32);
const reach = cells * spacing / 2;

const blades = 13;


function createTuft() {
    const position = [];
    const normal = [];
    const index = [];

    let seed = 61;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    for (let i = 0; i < blades; i++) {
        const angle = i * 2.4 + random();
        const out = Math.sqrt(random()) * 0.3;

        const x = Math.cos(i * 4.1 + random()) * out;
        const z = Math.sin(i * 4.1 + random()) * out;

        const dx = Math.cos(angle);
        const dz = Math.sin(angle);

        const height = 0.45 + random() * 0.55;
        const lean = 0.2 + random() * 0.6;
        const width = 0.0065 + random() * 0.0065;

        const first = position.length / 3;

        for (const [t, w] of [[0, 1], [0.5, 0.8], [1, 0]]) {
            const bend = lean * t * t * height;

            for (const s of w ? [-1, 1] : [0]) {
                position.push(
                    x + dx * bend - dz * width * w * s,
                    height * t * (1 - lean * t * 0.35),
                    z + dz * bend + dx * width * w * s
                );

                normal.push(dx * 0.35, 1, dz * 0.35);
            }
        }

        index.push(
            first, first + 1, first + 3,
            first, first + 3, first + 2,
            first + 2, first + 3, first + 4
        );
    }

    const geometry = new THREE.InstancedBufferGeometry();

    geometry.setAttribute(
        'position', new THREE.Float32BufferAttribute(position, 3)
    );

    geometry.setAttribute(
        'normal', new THREE.Float32BufferAttribute(normal, 3)
    );

    geometry.setIndex(index);

    return geometry;
}


function createMaterial() {
    const material = new THREE.MeshLambertMaterial({
        side: THREE.DoubleSide
    });

    material.onBeforeCompile = (shader) => {
        shader.uniforms.foliageTime = foliage.time;

        shader.vertexShader = `
            attribute vec4 tuft;
            attribute vec3 look;

            varying vec3 vGrass;

            ${windShader}
        ` + shader.vertexShader;

        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            float turn = tuft.w * 6.2832;
            float c = cos(turn);
            float s = sin(turn);

            // Grass gets shorter before it ends, so no edge is visible
            float far = 1.0 - smoothstep(
                ${(reach * 0.55).toFixed(6)},
                ${(reach * 0.98).toFixed(6)},
                distance(cameraPosition.xz, tuft.xz)
            );

            float size = look.x * far;

            // Empty spots must shrink in every direction, or their flat
            // blades poke out of the sand as black specks
            float wide = smoothstep(0.0, ${toWorld(0.12).toFixed(7)}, size)
                * ${toWorld(1).toFixed(7)};

            vec3 blade = vec3(
                (c * position.x + s * position.z) * wide,
                position.y * size,
                (c * position.z - s * position.x) * wide
            );

            float tip = position.y * position.y;

            float gust = sin(
                foliageTime * 2.6 + tuft.x * 260.0 + tuft.z * 190.0
            );

            blade.xz += (
                windAt(tuft.xyz) * 0.55 + vec2(gust, gust * 0.6) * 0.09
            ) * tip * size;

            vec3 transformed = tuft.xyz + blade;

            // Dark at the roots, dry and bright at the tips
            vGrass = mix(
                vec3(0.045, 0.062, 0.018),
                mix(
                    vec3(0.13, 0.2, 0.042),
                    vec3(0.3, 0.27, 0.1),
                    look.y
                ),
                smoothstep(0.0, 0.9, position.y)
            ) * look.z;
            `
        );

        shader.fragmentShader = `
            varying vec3 vGrass;
            const float leafiness = 1.0;
        ` + shader.fragmentShader;

        shader.fragmentShader = shader.fragmentShader
            .replace('#include <map_fragment>', 'diffuseColor.rgb = vGrass;')
            .replace('#include <normal_fragment_begin>', `
                vec3 normal = normalize(vNormal);
                vec3 nonPerturbedNormal = normal;
            `)
            .replace('#include <lights_fragment_end>', leafLight);
    };

    material.customProgramCacheKey = () => 'grass';

    return material;
}


export function createGrass(ground) {
    const count = cells * cells;

    const tuft = new THREE.InstancedBufferAttribute(
        new Float32Array(count * 4), 4
    ).setUsage(THREE.DynamicDrawUsage);

    const look = new THREE.InstancedBufferAttribute(
        new Float32Array(count * 3), 3
    ).setUsage(THREE.DynamicDrawUsage);

    const geometry = createTuft();

    geometry.setAttribute('tuft', tuft);
    geometry.setAttribute('look', look);
    geometry.instanceCount = count;

    const mesh = new THREE.Mesh(geometry, createMaterial());

    mesh.name = 'Grass';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;

    let lastColumn = null;
    let lastRow = null;

    // The same place always gets the same random numbers
    function hash(x, z, salt) {
        let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ salt;

        h = Math.imul(h ^ (h >>> 13), 1274126177);

        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    const wrap = (value) => ((value % cells) + cells) % cells;

    function fill(column, row) {
        const slot = wrap(row) * cells + wrap(column);

        const x = (column + hash(column, row, 1)) * spacing;
        const z = (row + hash(column, row, 2)) * spacing;

        const place = ground.sample(x, z);

        let size = 0;

        if (place && place.up > 0.6 && place.height > 0.018) {
            const green =
                place.grass + place.forest * 0.75 -
                place.sand * 0.7 - place.rock * 0.8;

            // Thick grass in some places, open soil in others
            const patch =
                Math.sin(x * 57 + Math.sin(z * 41) * 1.7) *
                Math.sin(z * 63 + Math.sin(x * 37) * 1.9);

            const cover = green * 1.3 + patch * 0.35;

            if (hash(column, row, 3) < cover) {
                size = toWorld(
                    (0.2 + hash(column, row, 4) * 0.42) *
                    (1 + patch * 0.4) *
                    (place.forest > place.grass ? 0.8 : 1)
                );
            }
        }

        tuft.setXYZW(
            slot,
            x,
            place ? place.height - toWorld(0.03) : -1,
            z,
            hash(column, row, 5)
        );

        look.setXYZ(
            slot,
            size,
            Math.pow(hash(column, row, 6), 2.2),
            0.75 + hash(column, row, 7) * 0.5
        );
    }

    function update(camera) {
        const { x, y, z } = camera.position;
        const place = ground.sample(x, z);

        const high = y - (place ? place.height : 0);

        mesh.visible = high < toWorld(45);

        if (!mesh.visible) return;

        const column = Math.floor(x / spacing) - cells / 2;
        const row = Math.floor(z / spacing) - cells / 2;

        if (column === lastColumn && row === lastRow) return;

        for (let r = row; r < row + cells; r++) {
            for (let c = column; c < column + cells; c++) {
                const known =
                    lastColumn !== null &&
                    c >= lastColumn && c < lastColumn + cells &&
                    r >= lastRow && r < lastRow + cells;

                if (!known) fill(c, r);
            }
        }

        lastColumn = column;
        lastRow = row;

        tuft.needsUpdate = true;
        look.needsUpdate = true;
    }

    return { mesh, update };
}