import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

export const size = 80;

const segments = 768;
const width = segments + 1;
const count = width * width;
const heightScale = 0.007;

const noise = new ImprovedNoise();
const { lerp, smoothstep } = THREE.MathUtils;


// Read the pixels from a terrain image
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


// Find how far each point is from land or water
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
                distance = Math.min(distance, distances[i - dir] + 1);
            }

            if (k >= width) {
                distance = Math.min(distance, distances[i - row] + 1);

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


// Smooth out bad elevation readings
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

    if (heightmap.width !== mask.width ||
        heightmap.height !== mask.height) {
        throw new Error('Terrain image sizes do not match');
    }

    const land = new Uint8Array(count);
    const heights = new Float32Array(count);


    // Get the real elevation of each point
    for (let i = 0; i < count; i++) {
        const col = i % width;
        const row = Math.floor(i / width);

        const x = Math.round(col / segments * (heightmap.width - 1));
        const y = Math.round(row / segments * (heightmap.height - 1));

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

    if (!land.includes(1)) {
        throw new Error('No land found in landmask.png');
    }

    const toWater = getDistances(land, 0);
    const toLand = getDistances(land, 1);

    const shore = new Uint8Array(count);

    const geometry = new THREE.PlaneGeometry(
        size, size, segments, segments
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;
    const indices = [];


    // Shape the mountains and beaches
    for (let i = 0; i < count; i++) {
        const x = positions.getX(i);
        const z = positions.getZ(i);

        shore[i] = Math.min(255, Math.round(toLand[i] * 2));

        let height = -0.018;

        if (land[i]) {
            const elevation = smoothHeight(i, heights, land);

            const ridge =
                noise.noise(x * 1.8, z * 1.8, 7) +
                noise.noise(x * 4, z * 4, 8) * 0.4;

            const detail = ridge * 0.115 * smoothstep(elevation, 12, 155);

            const peak = Math.max(0.032, elevation * heightScale + detail);
            const coast = smoothstep(toWater[i], 0.6, 3.5);

            height = lerp(0.017, peak, coast);
        }

        positions.setY(i, height);

        if (i % width === segments || i >= count - width) continue;

        // Skip triangles hidden under the ocean
        const a = i;
        const b = i + width;
        const c = b + 1;
        const d = i + 1;

        if (land[a] || land[b] || land[c] || land[d]) {
            indices.push(a, b, d, b, c, d);
        }
    }

    geometry.setIndex(indices);
    geometry.computeVertexNormals();


    // Terrain colours
    const sand = new THREE.Color(0xf3dfb4);
    const grass = new THREE.Color(0x77934a);
    const forest = new THREE.Color(0x215335);
    const rock = new THREE.Color(0x746858);

    const color = new THREE.Color();
    const colors = new Float32Array(count * 3);

    const normals = geometry.attributes.normal;
    const treePositions = [];

    for (let i = 0; i < count; i++) {
        const x = positions.getX(i);
        const z = positions.getZ(i);
        const height = positions.getY(i);

        const slope = 1 - normals.getY(i);

        const variation =
            noise.noise(x * 0.75, z * 0.75, 21) +
            noise.noise(x * 3, z * 3, 31) * 0.5;

        const cliff = smoothstep(slope + variation * 0.12, 0.17, 0.48);
        const woods = smoothstep(height + variation * 0.35, -0.15, 0.58);
        const beach = 1 - smoothstep(toWater[i] + variation, 0.95, 2.6);

        color.copy(grass);
        color.lerp(forest, woods);
        color.lerp(rock, cliff);
        color.lerp(sand, beach);

        color.multiplyScalar(1 + variation * 0.32);
        color.toArray(colors, i * 3);

        // Keep trees away from beaches and steep cliffs
        if (land[i] && toWater[i] > 2 && cliff < 0.45 && variation > -0.35) {
            treePositions.push(i);
        }
    }

    geometry.setAttribute(
        'color',
        new THREE.BufferAttribute(colors, 3)
    );


    // The ocean uses this to find shallow water
    const waterDistance = new THREE.DataTexture(
        shore, width, width, THREE.RedFormat
    );

    waterDistance.minFilter = THREE.LinearFilter;
    waterDistance.magFilter = THREE.LinearFilter;
    waterDistance.needsUpdate = true;

    return { geometry, waterDistance, treePositions };
}