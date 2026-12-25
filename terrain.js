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

    // Read elevation data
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

        heights[i] = r * 256 + g + b / 256 - 32768;
    }

    // Correct isolated elevation errors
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

    // Smooth the terrain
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

    // Calculate shoreline distance
    const shoreDistance = new Float32Array(positions.count);

    for (let i = 0; i < heights.length; i++) {
        shoreDistance[i] = heights[i] <= 0 ? 0 : 100;
    }

    const diagonal = Math.SQRT2;

    for (let z = 1; z < width - 1; z++) {
        for (let x = 1; x < width - 1; x++) {
            const i = z * width + x;

            shoreDistance[i] = Math.min(
                shoreDistance[i],
                shoreDistance[i - 1] + 1,
                shoreDistance[i - width] + 1,
                shoreDistance[i - width - 1] + diagonal,
                shoreDistance[i - width + 1] + diagonal
            );
        }
    }

    for (let z = width - 2; z > 0; z--) {
        for (let x = width - 2; x > 0; x--) {
            const i = z * width + x;

            shoreDistance[i] = Math.min(
                shoreDistance[i],
                shoreDistance[i + 1] + 1,
                shoreDistance[i + width] + 1,
                shoreDistance[i + width + 1] + diagonal,
                shoreDistance[i + width - 1] + diagonal
            );
        }
    }

    // Terrain colours
    const normals = geometry.attributes.normal;
    const colors = new Float32Array(positions.count * 3);

    const sand = new THREE.Color(0xe8d5a5);
    const grass = new THREE.Color(0x829e55);
    const forest = new THREE.Color(0x426f40);
    const jungle = new THREE.Color(0x28543a);
    const rock = new THREE.Color(0x77736a);

    const color = new THREE.Color();
    const smoothstep = THREE.MathUtils.smoothstep;

    for (let i = 0; i < positions.count; i++) {
        const elevation = heights[i];
        const slope = 1 - normals.getY(i);

        const x = positions.getX(i);
        const z = positions.getZ(i);

        const variation =
            Math.sin(x * 0.9 + Math.sin(z * 0.7)) * 0.35 +
            Math.cos(z * 1.3 + x * 0.5) * 0.25 +
            Math.sin(x * 3.7 + z * 2.1) * 0.15 +
            Math.cos(z * 5.3 - x * 2.7) * 0.1;

        color.copy(grass);

        const forestAmount = smoothstep(
            elevation + variation * 45,
            10,
            150
        );

        color.lerp(forest, forestAmount);

        const jungleAmount = smoothstep(
            elevation + variation * 35,
            130,
            400
        );

        color.lerp(jungle, jungleAmount);

        const rockAmount = smoothstep(
            slope + variation * 0.05,
            0.12,
            0.46
        );

        color.lerp(rock, rockAmount);

        const beachAmount =
            (1 - smoothstep(shoreDistance[i], 1, 4)) *
            (1 - smoothstep(elevation, 3, 15)) *
            (1 - smoothstep(slope, 0.08, 0.25));

        color.lerp(sand, beachAmount);

        const brightness = 1 + variation * 0.16;

        color.multiplyScalar(brightness);

        color.toArray(colors, i * 3);
    }

    geometry.setAttribute(
        'color',
        new THREE.BufferAttribute(colors, 3)
    );

    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: false,
        roughness: 1,
        metalness: 0
    });

    const terrain = new THREE.Mesh(geometry, material);

    terrain.castShadow = true;
    terrain.receiveShadow = true;

    return terrain;
}