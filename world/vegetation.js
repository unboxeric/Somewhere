import * as THREE from 'three';


function createTreeTexture(seed) {
    const canvas = document.createElement('canvas');

    canvas.width = 256;
    canvas.height = 256;

    const ctx = canvas.getContext('2d');

    function random() {
        seed = (
            Math.imul(seed, 1664525) + 1013904223
        ) >>> 0;

        return seed / 4294967296;
    }

    ctx.clearRect(0, 0, 256, 256);


    // Tree trunk
    ctx.fillStyle = '#654b35';

    ctx.beginPath();
    ctx.moveTo(121, 256);
    ctx.lineTo(125, 105);
    ctx.lineTo(132, 105);
    ctx.lineTo(136, 256);
    ctx.closePath();

    ctx.fill();


    // Main canopy
    const clusters = [];

    for (let i = 0; i < 32; i++) {
        const angle = random() * Math.PI * 2;
        const distance = Math.sqrt(random());

        const x = 128 + Math.cos(angle) * distance * 78;
        const y = 108 + Math.sin(angle) * distance * 72;

        clusters.push({
            x,
            y,
            radius: 18 + random() * 24
        });
    }


    // Dark foliage underneath
    for (const cluster of clusters) {
        ctx.fillStyle = '#203b20';

        ctx.beginPath();

        ctx.arc(
            cluster.x,
            cluster.y + 6,
            cluster.radius,
            0,
            Math.PI * 2
        );

        ctx.fill();
    }


    // Individual leaf clusters
    for (const cluster of clusters) {
        for (let i = 0; i < 65; i++) {
            const angle = random() * Math.PI * 2;

            const distance =
                Math.sqrt(random()) * cluster.radius;

            const x =
                cluster.x + Math.cos(angle) * distance;

            const y =
                cluster.y + Math.sin(angle) * distance;

            const light = THREE.MathUtils.clamp(
                23 + random() * 15 + (125 - y) * 0.09,
                16,
                48
            );

            const hue = 88 + random() * 24;

            ctx.fillStyle =
                `hsl(${hue}, 38%, ${light}%)`;

            ctx.beginPath();

            ctx.ellipse(
                x,
                y,
                2 + random() * 5,
                2 + random() * 4,
                random() * Math.PI,
                0,
                Math.PI * 2
            );

            ctx.fill();
        }
    }


    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;

    texture.generateMipmaps = true;

    texture.minFilter =
        THREE.LinearMipmapLinearFilter;

    texture.magFilter = THREE.LinearFilter;

    texture.anisotropy = 4;

    texture.needsUpdate = true;

    return texture;
}


function createTreeGeometry() {
    const geometry = new THREE.BufferGeometry();

    const vertices = [];
    const uvs = [];
    const indices = [];

    // Two intersecting foliage cards per tree
    for (let i = 0; i < 2; i++) {
        const angle = i * Math.PI / 2;

        const x = Math.cos(angle) * 0.5;
        const z = Math.sin(angle) * 0.5;

        const offset = vertices.length / 3;

        vertices.push(
            -x, 0, -z,
             x, 0,  z,
             x, 1,  z,
            -x, 1, -z
        );

        uvs.push(
            0, 0,
            1, 0,
            1, 1,
            0, 1
        );

        indices.push(
            offset,
            offset + 1,
            offset + 2,

            offset,
            offset + 2,
            offset + 3
        );
    }

    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(vertices, 3)
    );

    geometry.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(uvs, 2)
    );

    geometry.setIndex(indices);

    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    return geometry;
}


export function createVegetation(geometry, treeData) {
    if (!Array.isArray(treeData)) {
        throw new Error(
            'createVegetation requires shared tree data'
        );
    }

    const trees = new THREE.Group();

    trees.name = 'Vegetation';

    const canopy = [
        [],
        [],
        []
    ];

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const treeGeometry = createTreeGeometry();

    const textures = [];
    const materials = [];
    const meshes = [];

    let invalidTrees = 0;
    let totalTrees = 0;


    // Sort the shared tree records by species
    for (const tree of treeData) {
        if (
            !tree ||
            !Number.isFinite(tree.x) ||
            !Number.isFinite(tree.y) ||
            !Number.isFinite(tree.z) ||
            !Number.isFinite(tree.width) ||
            !Number.isFinite(tree.height) ||
            tree.width <= 0 ||
            tree.height <= 0
        ) {
            invalidTrees++;
            continue;
        }

        if (
            !Number.isInteger(tree.species) ||
            tree.species < 0 ||
            tree.species >= canopy.length
        ) {
            invalidTrees++;
            continue;
        }

        canopy[tree.species].push(tree);
    }


    // One instanced mesh per species
    for (let species = 0; species < canopy.length; species++) {
        const records = canopy[species];

        if (records.length === 0) continue;

        const texture = createTreeTexture(
            173 + species * 127
        );

        textures.push(texture);

        const material = new THREE.MeshLambertMaterial({
            map: texture,
            side: THREE.DoubleSide,
            alphaTest: 0.45,
            transparent: false,
            depthWrite: true,
            depthTest: true,
            fog: true
        });

        materials.push(material);

        const mesh = new THREE.InstancedMesh(
            treeGeometry,
            material,
            records.length
        );

        mesh.name = `Tree species ${species + 1}`;

        mesh.castShadow = false;
        mesh.receiveShadow = true;

        mesh.frustumCulled = true;

        mesh.userData.total = records.length;
        mesh.userData.species = species;
        mesh.userData.treeIds = [];


        for (let i = 0; i < records.length; i++) {
            const tree = records[i];

            const rotation =
                Number.isFinite(tree.rotation)
                    ? tree.rotation
                    : 0;

            const brightness =
                Number.isFinite(tree.brightness)
                    ? THREE.MathUtils.clamp(
                        tree.brightness,
                        0.55,
                        1.3
                    )
                    : 1;

            dummy.position.set(
                tree.x,
                tree.y,
                tree.z
            );

            dummy.rotation.set(
                0,
                rotation,
                0
            );

            dummy.scale.set(
                tree.width,
                tree.height,
                tree.width
            );

            dummy.updateMatrix();

            mesh.setMatrixAt(
                i,
                dummy.matrix
            );

            color.setRGB(
                brightness,
                brightness,
                brightness
            );

            mesh.setColorAt(i, color);

            mesh.userData.treeIds.push(tree.id);
        }

        mesh.instanceMatrix.needsUpdate = true;

        if (mesh.instanceColor) {
            mesh.instanceColor.needsUpdate = true;
        }

        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();

        meshes.push(mesh);

        trees.add(mesh);

        totalTrees += records.length;
    }


    function update(cameraDistance) {
        if (!Number.isFinite(cameraDistance)) return;

        for (const mesh of meshes) {
            mesh.visible = true;
        }
    }


    function dispose() {
        for (const mesh of meshes) {
            trees.remove(mesh);
            mesh.dispose();
        }

        for (const material of materials) {
            material.dispose();
        }

        for (const texture of textures) {
            texture.dispose();
        }

        treeGeometry.dispose();
    }


    console.log(`Vegetation loaded: ${totalTrees} trees`);

    if (invalidTrees > 0) {
        console.warn(
            `Skipped ${invalidTrees} invalid tree records`
        );
    }

    return {
        trees,
        meshes,
        update,
        dispose
    };
}