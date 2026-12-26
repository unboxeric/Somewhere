import { MathUtils } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const { lerp, smoothstep } = MathUtils;
const noise = new ImprovedNoise();

const towers = [
    { x: 3.75, z: -4.27, top: 5.4, long: 1.05, short: 0.62, turn: 0.35, tilt: 0.75 },
    { x: 2.95, z: -4.4, top: 4.35, long: 1.0, short: 0.6, turn: 0.15, tilt: 0.25 },
    { x: 4.6, z: -4.05, top: 3.75, long: 0.95, short: 0.6, turn: 0.4, tilt: -0.35 },

    { x: 1.15, z: -4.62, top: 4.75, long: 0.7, short: 0.5, turn: 0.9, tilt: 0.4 },
    { x: 1.75, z: -4.38, top: 4.4, long: 0.5, short: 0.42, turn: 0.3, tilt: 0.2 },
    { x: 0.5, z: -4.95, top: 3.9, long: 0.65, short: 0.42, turn: -0.5, tilt: 0.3 },

    { x: 5.72, z: -3.88, top: 3.7, long: 0.42, short: 0.32, turn: 0.8, tilt: 0.2 }
];

export function sculptMountain(geometry) {
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
        let height = positions.getY(i);
        if (height < 0.6) continue;
        const x = positions.getX(i);
        const z = positions.getZ(i);
        const wide = noise.noise(x * 1.1, z * 1.1, 200);
        const small = noise.noise(x * 4.5, z * 4.5, 210);
        const tiny = noise.noise(x * 11, z * 11, 215);


        const step = 0.62;
        const level = (height + wide * 0.45 + small * 0.08) / step;
        const part = level - Math.floor(level);
        const wall = smoothstep(part, 0.52, 0.86);
        const stepped = height + (wall - part) * step;
        const strength = smoothstep(height, 1.0, 1.9) *
            smoothstep(noise.noise(x * 0.9, z * 0.9, 220), -0.25, 0.15) * 0.85;
        height = lerp(height, stepped, strength);
        const ground = height;
        for (const tower of towers) {
            const dx = x - tower.x;
            const dz = z - tower.z;
            const c = Math.cos(tower.turn);
            const s = Math.sin(tower.turn);
            const along = (dx * c + dz * s) / tower.long;
            const across = (dz * c - dx * s) / tower.short;
            const away = Math.hypot(along, across)
                + small * 0.26 + tiny * 0.1 + wide * 0.12;
            if (away > 1.6) continue;

            const roof = tower.top - along * tower.tilt * 0.55
                - away * away * 0.38 + small * 0.2 + tiny * 0.1;
            const rise = (1 - smoothstep(away, 0.56, 1.04)) * 0.8
                + (1 - smoothstep(away, 0.5, 1.6)) * 0.2;
            height = Math.max(height, lerp(ground, Math.max(roof, ground), rise));
        }
        positions.setY(i, height);
    }
    geometry.computeVertexNormals();
}