import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { MathUtils } from 'three';

const noise = new ImprovedNoise();

function sample(x, z, frequency, seed) {
    return noise.noise(
        x * frequency,
        z * frequency,
        seed
    );
}

function ridgedNoise(x, z, frequency, octaves) {
    let value = 0;
    let amplitude = 1;
    let total = 0;

    for (let i = 0; i < octaves; i++) {
        const n = sample(x, z, frequency, 12.7 + i * 17);

        const ridge = 1 - Math.abs(n);

        value += ridge * ridge * amplitude;
        total += amplitude;

        frequency *= 2.05;
        amplitude *= 0.48;
    }

    return value / total;
}

function rockNoise(x, z) {
    let value = 0;

    value += sample(x, z, 0.7, 21.4) * 0.55;
    value += sample(x, z, 1.5, 42.8) * 0.3;
    value += sample(x, z, 3.2, 63.2) * 0.15;

    return value;
}

export function applyErosion(geometry) {
    const positions = geometry.attributes.position;

    geometry.computeVertexNormals();

    const normals = geometry.attributes.normal;

    const heights = new Float32Array(positions.count);

    for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i);
        const y = positions.getY(i);
        const z = positions.getZ(i);

        heights[i] = y;

        if (y < 0.12) continue;

        const elevation = MathUtils.smoothstep(
            y,
            0.12,
            1.8
        );

        const steepness = 1 - normals.getY(i);

        const cliff = MathUtils.smoothstep(
            steepness,
            0.08,
            0.55
        );

        const warpX = sample(x, z, 0.45, 18.2) * 0.35;
        const warpZ = sample(x, z, 0.45, 32.6) * 0.35;

        const warpedX = x + warpX;
        const warpedZ = z + warpZ;

        const ridges = ridgedNoise(
            warpedX,
            warpedZ,
            0.65,
            3
        );

        const rock = rockNoise(warpedX, warpedZ);

        const channels = Math.abs(
            sample(warpedX, warpedZ, 1.25, 85.3)
        );

        const erosion = 1 - MathUtils.smoothstep(
            channels,
            0,
            0.22
        );

        const ridgeDetail = (ridges - 0.65) * 0.22;

        const rockDetail = rock * 0.13;

        const channelDetail = erosion * 0.065;

        const strength = elevation * (
            0.25 + cliff * 0.75
        );

        const displacement = (
            ridgeDetail +
            rockDetail -
            channelDetail
        ) * strength;

        heights[i] = y + displacement;
    }

    for (let i = 0; i < positions.count; i++) {
        positions.setY(i, heights[i]);
    }

    positions.needsUpdate = true;

    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    console.log('Mountain detail generated');
}