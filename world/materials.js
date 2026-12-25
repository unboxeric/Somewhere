import * as THREE from 'three';

const resolution = 512;
const { lerp, clamp } = THREE.MathUtils;


// Generate a texture that repeats without visible seams
export function createDetailTexture() {
    const pixels = new Uint8Array(resolution * resolution * 4);
    const values = new Float32Array(resolution * resolution);

    const random = THREE.MathUtils.seededRandom;

    random(42);

    // Combine large patches with smaller surface details
    for (let size = 8; size <= resolution; size *= 2) {
        const samples = new Float32Array(size * size);

        for (let i = 0; i < samples.length; i++) {
            samples[i] = random() - 0.5;
        }

        function sample(x, y) {
            return samples[(y % size) * size + (x % size)];
        }

        const strength = Math.pow(8 / size, 0.33);

        for (let i = 0; i < values.length; i++) {
            const u = (i % resolution) * size / resolution;
            const v = Math.floor(i / resolution) * size / resolution;

            const x = Math.floor(u);
            const y = Math.floor(v);

            const top = lerp(
                sample(x, y),
                sample(x + 1, y),
                u - x
            );

            const bottom = lerp(
                sample(x, y + 1),
                sample(x + 1, y + 1),
                u - x
            );

            values[i] += lerp(top, bottom, v - y) * strength;
        }
    }

    for (let i = 0; i < values.length; i++) {
        const shade = clamp(200 + values[i] * 81, 60, 255);
        const index = i * 4;

        pixels[index] = shade;
        pixels[index + 1] = shade;
        pixels[index + 2] = shade;
        pixels[index + 3] = 255;
    }

    const texture = new THREE.DataTexture(
        pixels,
        resolution,
        resolution,
        THREE.RGBAFormat
    );

    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    texture.repeat.set(19, 19);

    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;

    texture.anisotropy = 4;
    texture.needsUpdate = true;

    return texture;
}


// Apply the surface detail to the island
export function createTerrainMaterial(texture) {
    return new THREE.MeshStandardMaterial({
        vertexColors: true,

        map: texture,
        bumpMap: texture,
        bumpScale: 0.025,

        roughness: 0.96,
        metalness: 0
    });
}