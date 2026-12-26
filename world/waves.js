import * as THREE from 'three';

const random = THREE.MathUtils.seededRandom;


function finish(texture) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;

    texture.anisotropy = 8;
    texture.needsUpdate = true;

    return texture;
}
export function createWaveTexture() {
    const width = 256;
    const count = width * width;

    const slopeX = new Float32Array(count);
    const slopeZ = new Float32Array(count);

    random(7);

    for (let wave = 0; wave < 90; wave++) {
        const frequency = 2 + Math.pow(random(), 1.7) * 26;
        const angle = (random() + random() + random() - 1.5) * 1.5;

        const kx = Math.round(Math.cos(angle) * frequency);
        const kz = Math.round(Math.sin(angle) * frequency);

        const k = Math.hypot(kx, kz);

        if (k === 0) continue;

        const phase = random() * Math.PI * 2;
        const strength = Math.pow(k, -0.45);

        for (let i = 0; i < count; i++) {
            const x = i % width;
            const z = Math.floor(i / width);

            const slope = strength * Math.cos(
                (x * kx + z * kz) / width * Math.PI * 2 + phase
            );

            slopeX[i] += slope * kx / k;
            slopeZ[i] += slope * kz / k;
        }
    }

    let total = 0;

    for (let i = 0; i < count; i++) {
        total += slopeX[i] ** 2 + slopeZ[i] ** 2;
    }

    // Make the average steepness exactly 1
    const scale = 1 / Math.sqrt(total / count);

    const pixels = new Uint16Array(count * 4);
    const half = THREE.DataUtils.toHalfFloat;

    for (let i = 0; i < count; i++) {
        const x = slopeX[i] * scale;
        const z = slopeZ[i] * scale;

        pixels[i * 4] = half(x);
        pixels[i * 4 + 1] = half(z);
        pixels[i * 4 + 2] = half(0);
        pixels[i * 4 + 3] = half(x * x + z * z);
    }

    return finish(new THREE.DataTexture(
        pixels,
        width,
        width,
        THREE.RGBAFormat,
        THREE.HalfFloatType
    ));
}


function createCells(cells) {
    const points = [];

    for (let i = 0; i < cells * cells; i++) {
        points.push([random(), random()]);
    }

    return (u, v) => {
        const x = u * cells;
        const y = v * cells;

        const column = Math.floor(x);
        const row = Math.floor(y);

        let first = 9;
        let second = 9;

        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const cx = (column + dx + cells) % cells;
                const cy = (row + dy + cells) % cells;

                const point = points[cy * cells + cx];

                const distance = Math.hypot(
                    column + dx + point[0] - x,
                    row + dy + point[1] - y
                );

                if (distance < first) {
                    second = first;
                    first = distance;
                } else if (distance < second) {
                    second = distance;
                }
            }
        }

        return second - first;
    };
}


export function createFoamTexture() {
    const width = 256;
    const pixels = new Uint8Array(width * width * 4);

    random(19);

    const big = createCells(7);
    const medium = createCells(15);
    const small = createCells(34);
    const light = createCells(8);

    const turn = Math.PI * 2;

    for (let i = 0; i < width * width; i++) {
        const x = (i % width) / width;
        const y = Math.floor(i / width) / width;

        const u = x + Math.sin(y * turn * 3) * 0.016
            + Math.sin(y * turn * 7 + 2) * 0.006;

        const v = y + Math.sin(x * turn * 4) * 0.014
            + Math.sin(x * turn * 9 + 1) * 0.005;

        const a = (u + 1) % 1;
        const b = (v + 1) % 1;

        const foam =
            Math.exp(-big(a, b) * 5) * 0.5 +
            Math.exp(-medium(a, b) * 4) * 0.4 +
            Math.exp(-small(a, b) * 3) * 0.3;

        pixels[i * 4] = Math.min(255, foam * 215);
        pixels[i * 4 + 1] = 255 * Math.exp(-light(a, b) * 6);
        pixels[i * 4 + 3] = 255;
    }

    return finish(new THREE.DataTexture(pixels, width, width));
}