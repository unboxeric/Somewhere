import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toWorld } from './scale.js';

function createPalmGeometry() {
    const parts = [];

    const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.03, 0.3, 0),
        new THREE.Vector3(0.12, 0.65, 0.03),
        new THREE.Vector3(0.16, 1, 0.04)
    ]);

    const trunk = new THREE.TubeGeometry(
        curve,
        8,
        0.014,
        6,
        false
    );

    const trunkColours = [];

    for (let i = 0; i < trunk.attributes.position.count; i++) {
        const y = trunk.attributes.position.getY(i);

        const colour = new THREE.Color('#796047');

        colour.multiplyScalar(
            0.8 + Math.sin(y * 85) * 0.12
        );

        trunkColours.push(colour.r, colour.g, colour.b);
    }

    trunk.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(trunkColours, 3)
    );

    parts.push(trunk);

    const leafCount = 13;

    for (let i = 0; i < leafCount; i++) {
        const angle = i * 2.39996;

        const length = 0.32 + Math.sin(i * 17) * 0.07;
        const lift = 0.12 + (i % 4) * 0.045;
        const drop = 0.28 + (i % 3) * 0.055;

        const vertices = [];
        const colours = [];
        const uvs = [];
        const indices = [];

        const segments = 9;

        for (let j = 0; j <= segments; j++) {
            const t = j / segments;

            const distance = t * length;

            const width =
                Math.sin(t * Math.PI) * 0.055 + 0.001;

            const x = 0.16 + Math.cos(angle) * distance;
            const z = 0.04 + Math.sin(angle) * distance;

            const y = 1 + lift * t - drop * t * t;

            const sideX = -Math.sin(angle) * width;
            const sideZ = Math.cos(angle) * width;

            vertices.push(
                x - sideX, y - width * 0.4, z - sideZ,
                x, y, z,
                x + sideX, y - width * 0.4, z + sideZ
            );

            const colour = new THREE.Color(
                i % 3 === 0 ? '#517c31' : '#386329'
            );

            colour.multiplyScalar(0.75 + t * 0.45);

            for (let k = 0; k < 3; k++) {
                colours.push(colour.r, colour.g, colour.b);
                uvs.push(k / 2, t);
            }

            if (j < segments) {
                const a = j * 3;

                indices.push(
                    a, a + 3, a + 1,
                    a + 1, a + 3, a + 4,
                    a + 1, a + 4, a + 2,
                    a + 2, a + 4, a + 5
                );
            }
        }

        const leaf = new THREE.BufferGeometry();

        leaf.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(vertices, 3)
        );

        leaf.setAttribute(
            'color',
            new THREE.Float32BufferAttribute(colours, 3)
        );

        leaf.setAttribute(
            'uv',
            new THREE.Float32BufferAttribute(uvs, 2)
        );

        leaf.setIndex(indices);
        leaf.computeVertexNormals();

        parts.push(leaf);
    }

    const geometry = mergeGeometries(parts);

    for (const part of parts) {
        part.dispose();
    }

    return geometry;
}

export function createPalms(geometry) {
    const positions = geometry.attributes.position;
    const blend = geometry.attributes.terrainBlend;

    const locations = [];

    let seed = 945;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    for (let i = 0; i < positions.count; i++) {
        const height = positions.getY(i);

        if (height < 0.005 || height > 0.12) continue;

        if (blend) {
            const rock = blend.getY(i);
            const sand = blend.getZ(i);

            if (rock > 0.2) continue;
            if (sand < 0.15) continue;
        }

        if (random() > 0.18) continue;

        locations.push({
            x: positions.getX(i),
            y: height,
            z: positions.getZ(i)
        });
    }

    const palmGeometry = createPalmGeometry();

    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0,
        side: THREE.DoubleSide
    });

    const palms = new THREE.InstancedMesh(
        palmGeometry,
        material,
        locations.length
    );

    const dummy = new THREE.Object3D();
    const colour = new THREE.Color();

    for (let i = 0; i < locations.length; i++) {
        const location = locations[i];

        const height = toWorld(10 + random() * 14);

        dummy.position.set(
            location.x,
            location.y - 0.002,
            location.z
        );

        dummy.rotation.set(
            (random() - 0.5) * 0.16,
            random() * Math.PI * 2,
            (random() - 0.5) * 0.16
        );

        dummy.scale.setScalar(height);

        dummy.updateMatrix();

        palms.setMatrixAt(i, dummy.matrix);

        colour.setRGB(
            0.75 + random() * 0.25,
            0.8 + random() * 0.2,
            0.7 + random() * 0.25
        );

        palms.setColorAt(i, colour);
    }

    palms.instanceMatrix.needsUpdate = true;

    if (palms.instanceColor) {
        palms.instanceColor.needsUpdate = true;
    }

    palms.castShadow = false;
    palms.receiveShadow = true;

    console.log('Palm trees:', locations.length);

    return palms;
}