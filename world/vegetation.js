import * as THREE from 'three';
import { createPalms } from './palms.js';

function createTreeTexture(seed) {
    const canvas = document.createElement('canvas');

    canvas.width = 512;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    function branch(x1, y1, x2, y2, width) {
        ctx.strokeStyle = '#514431';
        ctx.lineWidth = width;
        ctx.lineCap = 'round';

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    }

    branch(256, 512, 252, 220, 15);

    const clusters = [];

    for (let i = 0; i < 38; i++) {
        const angle = random() * Math.PI * 2;
        const distance = Math.sqrt(random());

        const x = 256 + Math.cos(angle) * distance * 157;
        const y = 222 + Math.sin(angle) * distance * 137;

        const radius = 38 + random() * 38;

        branch(252, 350, x, y, 3 + random() * 5);

        clusters.push({ x, y, radius });
    }

    clusters.sort((a, b) => b.y - a.y);

    for (const cluster of clusters) {
        const { x, y, radius } = cluster;

        const hue = 91 + random() * 28;
        const light = 19 + random() * 10;

        const gradient = ctx.createRadialGradient(
            x - radius * 0.3,
            y - radius * 0.4,
            1,
            x,
            y,
            radius
        );

        gradient.addColorStop(
            0,
            `hsl(${hue}, 39%, ${light + 14}%)`
        );

        gradient.addColorStop(
            0.7,
            `hsl(${hue}, 43%, ${light}%)`
        );

        gradient.addColorStop(
            1,
            `hsl(${hue}, 46%, ${light - 7}%)`
        );

        ctx.fillStyle = gradient;

        ctx.beginPath();
        ctx.arc(x, y, radius * 0.83, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 320; i++) {
            const angle = random() * Math.PI * 2;
            const distance = Math.sqrt(random()) * radius;

            const dx = Math.cos(angle) * distance;
            const dy = Math.sin(angle) * distance;

            const brightness =
                light +
                random() * 13 -
                (dy / radius) * 9 -
                (dx / radius) * 4;

            ctx.fillStyle = `hsl(
                ${hue + random() * 12},
                ${32 + random() * 23}%,
                ${brightness}%
            )`;

            ctx.beginPath();

            ctx.ellipse(
                x + dx,
                y + dy,
                2 + random() * 5,
                1 + random() * 3,
                random() * Math.PI,
                0,
                Math.PI * 2
            );

            ctx.fill();
        }
    }

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;

    return texture;
}

function createTreeGeometry() {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    function addPlane(angle, tilt) {
        const start = positions.length / 3;

        const corners = [
            [-0.5, 0],
            [0.5, 0],
            [0.5, 1],
            [-0.5, 1]
        ];

        for (const [x, y] of corners) {
            const offset = (y - 0.5) * Math.sin(tilt);

            positions.push(
                x * Math.cos(angle) - offset * Math.sin(angle),
                0.5 + (y - 0.5) * Math.cos(tilt),
                x * Math.sin(angle) + offset * Math.cos(angle)
            );

            normals.push(0, 1, 0);
            uvs.push(x + 0.5, y);
        }

        indices.push(
            start,
            start + 1,
            start + 2,
            start,
            start + 2,
            start + 3
        );
    }

    addPlane(0, 0);
    addPlane(Math.PI / 2, 0);
    addPlane(Math.PI / 4, Math.PI / 2);

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3)
    );

    geometry.setAttribute(
        'normal',
        new THREE.Float32BufferAttribute(normals, 3)
    );

    geometry.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(uvs, 2)
    );

    geometry.setIndex(indices);

    return geometry;
}

export function createVegetation(geometry, treePositions) {
    const trees = new THREE.Group();

    const positions = geometry.attributes.position;
    const normals = geometry.attributes.normal;
    const blend = geometry.attributes.terrainBlend;

    const treeGeometry = createTreeGeometry();

    const dummy = new THREE.Object3D();
    const colour = new THREE.Color();

    const varieties = 6;

    let seed = 88;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

        return seed / 4294967296;
    }

    function forestDensity(x, z) {
        const large = Math.sin(x * 0.8 + z * 0.4);
        const medium = Math.cos(z * 1.7 - x * 0.9);
        const small = Math.sin(x * 4.3 + z * 3.1);

        return THREE.MathUtils.clamp(
            0.68 + large * 0.2 + medium * 0.16 + small * 0.1,
            0.12,
            1
        );
    }

    const canopy = Array.from(
        { length: varieties },
        () => []
    );

    const understory = Array.from(
        { length: varieties },
        () => []
    );

    const width = geometry.parameters.widthSegments + 1;

    function sampleGround(index, u, v) {
        const a = index;
        const b = index + width;
        const c = index + width + 1;
        const d = index + 1;

        let y;

        if (u + v <= 1) {
            y =
                positions.getY(a) * (1 - u - v) +
                positions.getY(d) * u +
                positions.getY(b) * v;
        } else {
            y =
                positions.getY(c) * (u + v - 1) +
                positions.getY(b) * (1 - u) +
                positions.getY(d) * (1 - v);
        }

        return {
            x: THREE.MathUtils.lerp(
                positions.getX(a),
                positions.getX(d),
                u
            ),

            y,

            z: THREE.MathUtils.lerp(
                positions.getZ(a),
                positions.getZ(b),
                v
            )
        };
    }

    for (const index of treePositions) {
        if (index + width + 1 >= positions.count) continue;
        if (index % width === width - 1) continue;

        const x = positions.getX(index);
        const z = positions.getZ(index);

        const slope = normals.getY(index);

        if (slope < 0.58) continue;

        const rock = blend ? blend.getY(index) : 0;
        const sand = blend ? blend.getZ(index) : 0;

        if (rock > 0.35 || sand > 0.2) continue;

        const density = forestDensity(x, z);

        if (random() > density) continue;

        const amount = density > 0.75 ? 2 : 1;

        for (let i = 0; i < amount; i++) {
            const point = sampleGround(
                index,
                random(),
                random()
            );

            if (point.y < 0.008) continue;

            const variety = Math.floor(random() * varieties);

            const height = 0.075 + random() * 0.075;
            const treeWidth = height * (0.75 + random() * 0.5);

            canopy[variety].push({
                ...point,
                height,
                width: treeWidth,
                rotation: random() * Math.PI * 2,
                brightness: 0.7 + random() * 0.3
            });
        }

        if (random() < density * 0.7) {
            const point = sampleGround(
                index,
                random(),
                random()
            );

            if (point.y < 0.008) continue;

            const variety = Math.floor(random() * varieties);

            understory[variety].push({
                ...point,
                height: 0.025 + random() * 0.045,
                width: 0.035 + random() * 0.045,
                rotation: random() * Math.PI * 2,
                brightness: 0.55 + random() * 0.25
            });
        }
    }

    function createForestMesh(locations, material) {
        const mesh = new THREE.InstancedMesh(
            treeGeometry,
            material,
            locations.length
        );

        for (let i = 0; i < locations.length; i++) {
            const tree = locations[i];

            dummy.position.set(
                tree.x,
                tree.y - tree.height * 0.05,
                tree.z
            );

            dummy.rotation.set(0, tree.rotation, 0);

            dummy.scale.set(
                tree.width,
                tree.height,
                tree.width
            );

            dummy.updateMatrix();

            mesh.setMatrixAt(i, dummy.matrix);

            colour.setRGB(
                tree.brightness * (0.85 + random() * 0.15),
                tree.brightness,
                tree.brightness * (0.78 + random() * 0.2)
            );

            mesh.setColorAt(i, colour);
        }

        mesh.instanceMatrix.needsUpdate = true;

        if (mesh.instanceColor) {
            mesh.instanceColor.needsUpdate = true;
        }

        mesh.receiveShadow = true;
        mesh.castShadow = false;

        mesh.computeBoundingSphere();

        mesh.userData.total = locations.length;

        return mesh;
    }

    const smallTrees = [];

    let total = 0;

    for (let i = 0; i < varieties; i++) {
        const texture = createTreeTexture(100 + i * 73);

        const material = new THREE.MeshLambertMaterial({
            map: texture,
            alphaTest: 0.4,
            side: THREE.DoubleSide,
            transparent: false,
            depthWrite: true,
            fog: true
        });

        material.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <normal_fragment_begin>',
                `
                #include <normal_fragment_begin>

                #ifdef DOUBLE_SIDED
                    normal *= faceDirection;
                #endif
                `
            );
        };

        if (canopy[i].length) {
            const forest = createForestMesh(
                canopy[i],
                material
            );

            trees.add(forest);

            total += canopy[i].length;
        }

        if (understory[i].length) {
            const locations = understory[i];

            for (let j = locations.length - 1; j > 0; j--) {
                const k = Math.floor(random() * (j + 1));

                [locations[j], locations[k]] =
                    [locations[k], locations[j]];
            }

            const forest = createForestMesh(
                locations,
                material
            );

            trees.add(forest);
            smallTrees.push(forest);

            total += locations.length;
        }
    }

    const palms = createPalms(geometry);

    trees.add(palms);

    trees.count = total + palms.count;

    function update(distance) {
        const density = 1 - THREE.MathUtils.smoothstep(
            distance,
            8,
            35
        );

        for (const mesh of smallTrees) {
            mesh.count = Math.floor(
                mesh.userData.total * density
            );

            mesh.visible = mesh.count > 0;
        }
    }

    console.log('Forest trees:', total);
    console.log('Total vegetation:', trees.count);

    return { trees, update };
}