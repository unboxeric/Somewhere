import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { worldSize } from './scale.js';
import { applyErosion } from './erosion.js';
import { addCliffDetail } from './cliffs.js';
import { sculptMountain } from './mountain.js';
import { createCoast, createGeology } from './geology.js';

export const size = worldSize;

const segments = 768;
const width = segments + 1;
const count = width * width;
const heightScale = 0.007;

const noise = new ImprovedNoise();
const { lerp, smoothstep } = THREE.MathUtils;

// Read elevation and coastline images
async function loadImage(path) {
    const image = new Image();
    image.src = path;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return {
        width: image.width,
        height: image.height,
        pixels: ctx.getImageData(0, 0, image.width, image.height).data
    };
}

// Find the distance to the nearest land or water
function getDistances(land, target) {
    const distances = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        distances[i] = land[i] === target ? 0 : Infinity;
    }
    for (const dir of [1, -1]) {
        const row = width * dir;
        for (let k = 0; k < count; k++) {
            const i = dir === 1 ? k : count - 1 - k;
            if (distances[i] === 0) continue;
            const left = k % width > 0;
            const right = k % width < segments;
            let distance = distances[i];
            if (left) {
                distance = Math.min(
                    distance,
                    distances[i - dir] + 1
                );
            }
            if (k >= width) {
                distance = Math.min(
                    distance,
                    distances[i - row] + 1
                );
                if (left) {
                    distance = Math.min(
                        distance,
                        distances[i - row - dir] + Math.SQRT2
                    );
                }
                if (right) {
                    distance = Math.min(
                        distance,
                        distances[i - row + dir] + Math.SQRT2
                    );
                }
            }
            distances[i] = distance;
        }
    }
    return distances;
}

function getShoreline(land) {
    const toWater = getDistances(land, 0);
    const toLand = getDistances(land, 1);
    let shoreline = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        const distance = land[i]
            ? 0.5 - toWater[i]
            : toLand[i] - 0.5;
        shoreline[i] = Math.max(-12, Math.min(130, distance));
    }

    for (let pass = 0; pass < 3; pass++) {
        const smooth = shoreline.slice();
        for (let row = 1; row < segments; row++) {
            for (let col = 1; col < segments; col++) {
                const i = row * width + col;
                if (Math.abs(shoreline[i]) > 10) continue;
                const sides =
                    shoreline[i - 1] +
                    shoreline[i + 1] +
                    shoreline[i - width] +
                    shoreline[i + width];
                const corners =
                    shoreline[i - width - 1] +
                    shoreline[i - width + 1] +
                    shoreline[i + width - 1] +
                    shoreline[i + width + 1];
                smooth[i] =
                    shoreline[i] * 0.25 +
                    sides * 0.125 +
                    corners * 0.0625;
            }
        }
        shoreline = smooth;
    }

    for (let i = 0; i < count; i++) {
        if (Math.abs(shoreline[i]) > 10) continue;
        const x = ((i % width) / segments - 0.5) * size;
        const z = (Math.floor(i / width) / segments - 0.5) * size;
        shoreline[i] +=
            noise.noise(x * 2.3, z * 2.3, 61) * 0.55 +
            noise.noise(x * 0.8, z * 0.8, 67) * 0.5 -
            0.2;
    }
    return shoreline;
}

function smoothHeight(i, heights, land) {
    const neighbours = [];
    const x = i % width;
    const y = Math.floor(i / width);
    for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
            const col = x + dx;
            const row = y + dz;
            if (col < 0 || col >= width) continue;
            if (row < 0 || row >= width) continue;
            const index = row * width + col;
            if (land[index]) {
                neighbours.push(heights[index]);
            }
        }
    }
    neighbours.sort((a, b) => a - b);
    const median = neighbours[Math.floor(neighbours.length / 2)];
    if (heights[i] <= 2) return median;
    return lerp(heights[i], median, 0.28);
}

export async function createTerrain() {
    const [heightmap, mask] = await Promise.all([
        loadImage('/terrain/heightmap.png'),
        loadImage('/terrain/landmask.png')
    ]);
    if (
        heightmap.width !== mask.width ||
        heightmap.height !== mask.height
    ) {
        throw new Error('Terrain image sizes do not match');
    }
    const land = new Uint8Array(count);
    const heights = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        const col = i % width;
        const row = Math.floor(i / width);
        const x = Math.round(
            col / segments * (heightmap.width - 1)
        );
        const y = Math.round(
            row / segments * (heightmap.height - 1)
        );
        const index = (y * heightmap.width + x) * 4;
        const white = mask.pixels[index];
        const alpha = mask.pixels[index + 3];
        if (white < 128 || alpha < 128) continue;
        land[i] = 1;
        const r = heightmap.pixels[index];
        const g = heightmap.pixels[index + 1];
        const b = heightmap.pixels[index + 2];
        const elevation = r * 256 + g + b / 256 - 32768;
        heights[i] = Math.max(elevation, 2);
    }
    if (!land.includes(1) || !land.includes(0)) {
        throw new Error('Check the landmask image');
    }
    const shoreline = getShoreline(land);
    const shore = new Uint16Array(count);
    createCoast(land, heights, width);
    const geometry = new THREE.PlaneGeometry(
        size,
        size,
        segments,
        segments
    );
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    const indices = [];

    for (let i = 0; i < count; i++) {
        const x = positions.getX(i);
        const z = positions.getZ(i);
        shore[i] = THREE.DataUtils.toHalfFloat(
            Math.min(1, shoreline[i] * 2 / 255)
        );

        const inland = -shoreline[i];

        let height = inland < 0
            ? Math.max(-0.034, inland * 0.0085)
            : Math.min(0.015, inland * 0.0085);
        if (land[i] && inland > 0) {
            const elevation = smoothHeight(i, heights, land);
            const ridge =
                noise.noise(x * 1.8, z * 1.8, 7) +
                noise.noise(x * 4, z * 4, 8) * 0.4;
            const detail =
                ridge * 0.115 * smoothstep(elevation, 12, 155);
            const peak = Math.max(
                0.032,
                elevation * heightScale + detail
            );
            const coast = smoothstep(inland, 1.2, 4.5);
            height = lerp(height, peak, coast);
        }
        positions.setY(i, height);
        if (i % width === segments || i >= count - width) {
            continue;
        }

        const a = i;
        const b = i + width;
        const c = b + 1;
        const d = i + 1;
        const nearest = Math.min(
            shoreline[a],
            shoreline[b],
            shoreline[c],
            shoreline[d]
        );
        if (nearest < 7) {
            indices.push(a, b, d, b, c, d);
        }
    }
    geometry.setIndex(indices);
    applyErosion(geometry);
    sculptMountain(geometry);

    const normals = geometry.attributes.normal;
    const blend = new Float32Array(count * 4);
    const geology = createGeology(positions, normals, (i) => -shoreline[i]);
    const treePositions = [];
    for (let i = 0; i < count; i++) {
        const index = i * 4;
        const inland = -shoreline[i];
        if (!land[i] || inland <= 0) {
            blend[index + 2] = 1;
            continue;
        }
        const x = positions.getX(i);
        const z = positions.getZ(i);
        const height = positions.getY(i);
        const slope = 1 - normals.getY(i);
        const variation =
            noise.noise(x * 0.75, z * 0.75, 21) +
            noise.noise(x * 3, z * 3, 31) * 0.5;
        const density = noise.noise(
            x * 0.45,
            z * 0.45,
            12
        );

        const nearSea =
            1 - smoothstep(inland + variation, 1.2, 3.6);
        const beach =
            nearSea *
            (1 - smoothstep(height, 0.04, 0.18)) *
            (1 - smoothstep(slope, 0.12, 0.35));

        const cliff = smoothstep(
            slope + variation * 0.06,
            0.42,
            0.6
        );
        const summit = smoothstep(height, 2.4, 4.2);

        const rocky = Math.min(1,
            geology[index + 1] * 0.8 + geology[index + 2] * 0.6
        );
        const sand = beach * (1 - rocky);
        const rock = Math.max(
            Math.max(cliff, summit * 0.2) * (1 - sand),
            rocky
        );

        const forestDensity = smoothstep(
            density + variation * 0.25,
            -0.35,
            0.35
        );
        const available = Math.max(0, 1 - sand - rock);
        const forest = available * forestDensity;
        const grass = available - forest;
        blend[index] = grass;
        blend[index + 1] = rock;
        blend[index + 2] = sand;
        blend[index + 3] = forest;

        if (
            inland > 2 &&
            rock < 0.45 &&
            sand < 0.25 &&
            variation > -0.35 &&
            density > -0.35
        ) {
            treePositions.push(i);
        }
    }
    geometry.setAttribute(
        'terrainBlend',
        new THREE.BufferAttribute(blend, 4)
    );
    geometry.setAttribute(
        'terrainKind',
        new THREE.BufferAttribute(geology, 4)
    );
    addCliffDetail(geometry);

    // Pass shoreline distances to the ocean
    const waterDistance = new THREE.DataTexture(
        shore,
        width,
        width,
        THREE.RedFormat,
        THREE.HalfFloatType
    );
    waterDistance.minFilter = THREE.LinearFilter;
    waterDistance.magFilter = THREE.LinearFilter;
    waterDistance.needsUpdate = true;
    return {
        geometry,
        waterDistance,
        treePositions
    };
}