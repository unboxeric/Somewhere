import * as THREE from 'three';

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

    const treeGeometry = createTreeGeometry();

    const dummy = new THREE.Object3D();
    const colour = new THREE.Color();

    let seed = 88;

    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    const varieties = 6;

    const groups = Array.from(
        { length: varieties },
        () => []
    );

    for (const index of treePositions) {
        if (random() < 0.12) continue;

        const x = positions.getX(index);
        const y = positions.getY(index);
        const z = positions.getZ(index);

        const variety = Math.floor(random() * varieties);

        const height = 0.065 + random() * 0.095;
        const width = height * (0.7 + random() * 0.55);

        groups[variety].push({
            x,
            y,
            z,
            height,
            width,
            rotation: random() * Math.PI * 2,
            brightness: 0.7 + random() * 0.45
        });
    }

    let total = 0;

    for (let i = 0; i < varieties; i++) {
        const group = groups[i];

        if (group.length === 0) continue;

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

        const mesh = new THREE.InstancedMesh(
            treeGeometry,
            material,
            group.length
        );

        for (let j = 0; j < group.length; j++) {
            const tree = group[j];

            dummy.position.set(
                tree.x,
                tree.y - tree.height * 0.06,
                tree.z
            );

            dummy.rotation.set(0, tree.rotation, 0);

            dummy.scale.set(
                tree.width,
                tree.height,
                tree.width
            );

            dummy.updateMatrix();

            mesh.setMatrixAt(j, dummy.matrix);

            colour.setRGB(
                tree.brightness * (0.91 + random() * 0.09),
                tree.brightness,
                tree.brightness * (0.85 + random() * 0.12)
            );

            mesh.setColorAt(j, colour);
        }

        mesh.instanceMatrix.needsUpdate = true;

        if (mesh.instanceColor) {
            mesh.instanceColor.needsUpdate = true;
        }

        mesh.castShadow = false;
        mesh.receiveShadow = true;

        mesh.computeBoundingSphere();

        trees.add(mesh);

        total += group.length;
    }

    trees.count = total;

    function update() {
        // The trees stay in place.
    }

    return { trees, update };
}