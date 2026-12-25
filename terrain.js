import * as THREE from 'three';

export async function createTerrain() {
    const image = new Image();
    image.src = '/terrain/heightmap.png';

    await image.decode();

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = image.width;
    canvas.height = image.height;

    context.drawImage(image, 0, 0);

    const pixels = context.getImageData(
        0, 0,
        canvas.width,
        canvas.height
    ).data;

    const size = 80;
    const segments = 512;
    const heightScale = 0.0070;
    const width = segments + 1;

    const geometry = new THREE.PlaneGeometry(
        size, size, segments, segments
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;
    const heights = new Float32Array(positions.count);

    for (let i = 0; i < positions.count; i++) {
        const col = i % width;
        const row = Math.floor(i / width);

        const x = Math.round(
            col / segments * (image.width - 1)
        );

        const y = Math.round(
            row / segments * (image.height - 1)
        );

        const index = (y * image.width + x) * 4;

        const r = pixels[index];
        const g = pixels[index + 1];
        const b = pixels[index + 2];

        const elevation = r * 256 + g + b / 256 - 32768;

        heights[i] = elevation;
    }

    // Remove isolated elevation errors

const rawHeights = heights.slice();
let correctedPoints = 0;

for (let z = 2; z < segments - 1; z++) {
    for (let x = 2; x < segments - 1; x++) {
        const i = z * width + x;

        if (rawHeights[i] >= -100) continue;

        const neighbours = [];

        for (let dz = -2; dz <= 2; dz++) {
            for (let dx = -2; dx <= 2; dx++) {
                if (dx === 0 && dz === 0) continue;

                const index = (z + dz) * width + (x + dx);

                neighbours.push(rawHeights[index]);
            }
        }

        neighbours.sort((a, b) => a - b);

        const median = (neighbours[11] + neighbours[12]) / 2;

        if (median > 0 && rawHeights[i] < median - 100) {
            heights[i] = median;
            correctedPoints++;
        }
    }
}

console.log('Corrected terrain points:', correctedPoints);
    let lowest = Infinity;
    let highest = -Infinity;
    let deepPoints = 0;

    for (const height of heights) {
        lowest = Math.min(lowest, height);
        highest = Math.max(highest, height);

        if (height < -3000) {
            deepPoints++;
        }
    }

    console.log('Lowest elevation:', lowest);
    console.log('Highest elevation:', highest);
    console.log('Points below -3000m:', deepPoints);

    for (let pass = 0; pass < 2; pass++) {
        const original = heights.slice();

        for (let z = 1; z < segments; z++) {
            for (let x = 1; x < segments; x++) {
                const i = z * width + x;

                const center = original[i] * 4;

                const sides =
                    original[i - 1] +
                    original[i + 1] +
                    original[i - width] +
                    original[i + width];

                const corners =
                    original[i - width - 1] +
                    original[i - width + 1] +
                    original[i + width - 1] +
                    original[i + width + 1];

                heights[i] = (
                    center + sides * 2 + corners
                ) / 16;
            }
        }
    }

    for (let i = 0; i < positions.count; i++) {
        positions.setY(i, heights[i] * heightScale);
    }

    geometry.computeVertexNormals();

    const normals = geometry.attributes.normal;
    const colors = [];

    const sand = new THREE.Color(0xead6a5);
    const grass = new THREE.Color(0x91b96a);
    const forest = new THREE.Color(0x477d49);
    const mountain = new THREE.Color(0x365f3c);
    const rock = new THREE.Color(0x89847b);

    for (let i = 0; i < positions.count; i++) {
        const elevation = heights[i];
        const slope = 1 - normals.getY(i);

        const color = new THREE.Color();

        if (elevation < 10) {
            color.copy(sand);
        } else if (elevation < 120) {
            color.copy(grass);
        } else if (elevation < 350) {
            color.copy(forest);
        } else {
            color.copy(mountain);
        }

        const rockAmount = THREE.MathUtils.smoothstep(
            slope, 0.15, 0.55
        );

        color.lerp(rock, rockAmount);

        colors.push(color.r, color.g, color.b);
    }

    geometry.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(colors, 3)
    );

    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: false,
        roughness: 1
    });

    const terrain = new THREE.Mesh(geometry, material);

    terrain.castShadow = true;
    terrain.receiveShadow = true;

    return terrain;
}