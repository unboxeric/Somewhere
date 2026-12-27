import * as THREE from 'three';

const noiseSize = 64;
const mapSize = 256;

function createPoints(cells, layers) {
    const points = new Float32Array(cells * cells * layers * 3);
    for (let i = 0; i < points.length; i++) {
        const wave = Math.sin(i * 127.1 + cells * 311.7) * 43758.5453;
        points[i] = wave - Math.floor(wave);
    }
    return points;
}

function puff(points, cells, x, y, z, layers = cells) {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const cz = Math.floor(z);
    let nearest = 1;
    for (let k = -1; k < 2; k++) {
        const pz = (cz + k + layers) % layers;
        for (let j = -1; j < 2; j++) {
            const py = (cy + j + cells) % cells;
            for (let i = -1; i < 2; i++) {
                const px = (cx + i + cells) % cells;
                const n = ((pz * cells + py) * cells + px) * 3;
                const dx = cx + i + points[n] - x;
                const dy = cy + j + points[n + 1] - y;
                const dz = layers > 1 ? cz + k + points[n + 2] - z : 0;
                const away = dx * dx + dy * dy + dz * dz;
                if (away < nearest) nearest = away;
            }
        }
    }
    return 1 - nearest;
}

export function createPuffs() {
    const data = new Uint8Array(noiseSize ** 3);
    const layers = [[4, 0.55], [8, 0.3], [16, 0.15]].map(
        ([cells, strength]) => ({
            cells, strength, points: createPoints(cells, cells)
        })
    );
    let i = 0;
    for (let z = 0; z < noiseSize; z++) {
        for (let y = 0; y < noiseSize; y++) {
            for (let x = 0; x < noiseSize; x++) {
                let value = 0;
                for (const { cells, strength, points } of layers) {
                    const scale = cells / noiseSize;
                    value += strength *
                        puff(points, cells, x * scale, y * scale, z * scale);
                }
                data[i++] = value * 255;
            }
        }
    }
    const texture = new THREE.Data3DTexture(
        data, noiseSize, noiseSize, noiseSize
    );
    texture.format = THREE.RedFormat;
    texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    return texture;
}

export function createWeather() {
    const count = mapSize * mapSize;
    const values = new Float32Array(count);
    const layers = [[3, 0.2], [8, 0.5], [19, 0.3]].map(
        ([cells, strength]) => ({
            cells, strength, points: createPoints(cells, 1)
        })
    );
    for (let i = 0; i < count; i++) {
        const x = (i % mapSize) / mapSize;
        const y = Math.floor(i / mapSize) / mapSize;
        const bendX = Math.sin(y * 50.27) * 0.008;
        const bendY = Math.sin(x * 43.98) * 0.008;
        for (const { cells, strength, points } of layers) {
            values[i] += strength * puff(
                points, cells, (x + bendX) * cells, (y + bendY) * cells, 0, 1
            );
        }
    }

    const order = Array.from(values.keys()).sort((a, b) => values[a] - values[b]);
    const data = new Uint16Array(count);
    order.forEach((place, rank) => {
        data[place] = THREE.DataUtils.toHalfFloat(rank / count);
    });
    const texture = new THREE.DataTexture(
        data, mapSize, mapSize, THREE.RedFormat, THREE.HalfFloatType
    );
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
}