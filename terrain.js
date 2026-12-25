import * as THREE from 'three';

async function loadImage(path) {
    const image = new Image();
    image.src = path;

    await image.decode();

    const canvas = document.createElement('canvas');

    canvas.width = image.width;
    canvas.height = image.height;

    const context = canvas.getContext('2d');

    context.drawImage(image, 0, 0);

    return {
        width: image.width,
        height: image.height,
        pixels: context.getImageData(
            0, 0,
            image.width,
            image.height
        ).data
    };
}

export async function createTerrain() {
    const [heightmap, landmask] = await Promise.all([
        loadImage('/terrain/heightmap.png'),
        loadImage('/terrain/landmask.png')
    ]);

    if (
        heightmap.width !== landmask.width ||
        heightmap.height !== landmask.height
    ) {
        throw new Error('Heightmap and land mask dimensions differ');
    }

    const size = 80;
    const segments = 512;
    const heightScale = 0.007;
    const width = segments + 1;

    const geometry = new THREE.PlaneGeometry(
        size, size, segments, segments
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;

    const heights = new Float32Array(positions.count);
    const land = new Uint8Array(positions.count);

    // Read geographical data
    for (let i = 0; i < positions.count; i++) {
        const col = i % width;
        const row = Math.floor(i / width);

        const x = Math.round(
            col / segments * (heightmap.width - 1)
        );

        const y = Math.round(
            row / segments * (heightmap.height - 1)
        );

        const index = (y * heightmap.width + x) * 4;

        const r = heightmap.pixels[index];
        const g = heightmap.pixels[index + 1];
        const b = heightmap.pixels[index + 2];

        const elevation = r * 256 + g + b / 256 - 32768;

        const maskValue = landmask.pixels[index];
        const alpha = landmask.pixels[index + 3];

        const isLand = maskValue > 127 && alpha > 127;

        land[i] = isLand ? 1 : 0;

        if (isLand) {
            heights[i] = Math.max(elevation, 2);
        } else {
            heights[i] = Math.min(elevation, -3);
        }
    }

    // Repair isolated elevation errors on land
    const originalHeights = heights.slice();

    for (let z = 2; z < segments - 1; z++) {
        for (let x = 2; x < segments - 1; x++) {
            const i = z * width + x;

            if (!land[i]) continue;
            if (originalHeights[i] > 2) continue;

            const neighbours = [];

            for (let dz = -2; dz <= 2; dz++) {
                for (let dx = -2; dx <= 2; dx++) {
                    if (dx === 0 && dz === 0) continue;

                    const index = (z + dz) * width + x + dx;

                    if (land[index]) {
                        neighbours.push(originalHeights[index]);
                    }
                }
            }

            if (neighbours.length >= 12) {
                neighbours.sort((a, b) => a - b);

                const median = neighbours[
                    Math.floor(neighbours.length / 2)
                ];

                if (median > 30) {
                    heights[i] = median;
                }
            }
        }
    }

    // Smooth land without mixing it with the ocean
    for (let pass = 0; pass < 2; pass++) {
        const original = heights.slice();

        for (let z = 1; z < segments; z++) {
            for (let x = 1; x < segments; x++) {
                const i = z * width + x;

                if (!land[i]) continue;

                let total = 0;
                let weightSum = 0;

                for (let dz = -1; dz <= 1; dz++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        const index = (z + dz) * width + x + dx;

                        if (!land[index]) continue;

                        const weight =
                            (dx === 0 ? 2 : 1) *
                            (dz === 0 ? 2 : 1);

                        total += original[index] * weight;
                        weightSum += weight;
                    }
                }

                heights[i] = total / weightSum;
            }
        }
    }

    // Calculate distance from the coast
    function calculateDistance(target) {
        const distance = new Float32Array(positions.count);

        for (let i = 0; i < distance.length; i++) {
            distance[i] = land[i] === target ? 0 : 1000;
        }

        const diagonal = Math.SQRT2;

        for (let z = 1; z < width - 1; z++) {
            for (let x = 1; x < width - 1; x++) {
                const i = z * width + x;

                distance[i] = Math.min(
                    distance[i],
                    distance[i - 1] + 1,
                    distance[i - width] + 1,
                    distance[i - width - 1] + diagonal,
                    distance[i - width + 1] + diagonal
                );
            }
        }

        for (let z = width - 2; z > 0; z--) {
            for (let x = width - 2; x > 0; x--) {
                const i = z * width + x;

                distance[i] = Math.min(
                    distance[i],
                    distance[i + 1] + 1,
                    distance[i + width] + 1,
                    distance[i + width - 1] + diagonal,
                    distance[i + width + 1] + diagonal
                );
            }
        }

        return distance;
    }

    const distanceToWater = calculateDistance(0);
    const distanceToLand = calculateDistance(1);

    const smoothstep = THREE.MathUtils.smoothstep;

    // Shape beaches and underwater terrain
    for (let i = 0; i < positions.count; i++) {
        if (land[i]) {
            const distance = distanceToWater[i];

            const coastalBlend = smoothstep(
                distance, 0.5, 6
            );

            heights[i] = THREE.MathUtils.lerp(
                1.5,
                heights[i],
                coastalBlend
            );
        } else {
            const distance = distanceToLand[i];

            const depth = smoothstep(
                distance, 0, 30
            );

            heights[i] = THREE.MathUtils.lerp(
                -2,
                -65,
                depth
            );
        }

        positions.setY(i, heights[i] * heightScale);
    }

    geometry.computeVertexNormals();

    const normals = geometry.attributes.normal;

    const colors = new Float32Array(
        positions.count * 3
    );

    const sand = new THREE.Color(0xeddbaf);
    const grass = new THREE.Color(0x829e55);
    const forest = new THREE.Color(0x426f40);
    const jungle = new THREE.Color(0x28543a);
    const rock = new THREE.Color(0x77736a);
    const seabed = new THREE.Color(0xc8bd91);

    const color = new THREE.Color();

    // Surface colours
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

        if (!land[i]) {
            color.copy(seabed);
        } else {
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
                (1 - smoothstep(distanceToWater[i], 1, 4)) *
                (1 - smoothstep(elevation, 3, 18)) *
                (1 - smoothstep(slope, 0.08, 0.25));

            color.lerp(sand, beachAmount);

            color.multiplyScalar(1 + variation * 0.16);
        }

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

    console.log('Geographical terrain loaded');
    console.log('Heightmap resolution:', heightmap.width);
    console.log('Land mask resolution:', landmask.width);

    return terrain;
}