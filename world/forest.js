import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toWorld } from './scale.js';

const loader = new GLTFLoader();

const species = [
    'island_tree_01',
    'island_tree_02',
    'island_tree_03'
];

const levels = [
    {
        name: 'high',
        distance: toWorld(35),
        limit: 5
    },
    {
        name: 'medium',
        distance: toWorld(100),
        limit: 16
    },
    {
        name: 'low',
        distance: toWorld(250),
        limit: 45
    }
];

async function loadModel(name, quality) {
    const path =
        `/models/vegetation/${name}/optimized/${quality}.glb`;

    const gltf = await loader.loadAsync(path);

    const model = gltf.scene;

    model.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(model);

    const size = bounds.getSize(new THREE.Vector3());
    const centre = bounds.getCenter(new THREE.Vector3());

    const scale = 1 / Math.max(size.y, 0.0001);

    const normalize = new THREE.Matrix4()
        .makeScale(scale, scale, scale)
        .multiply(
            new THREE.Matrix4().makeTranslation(
                -centre.x,
                -bounds.min.y,
                -centre.z
            )
        );

    const parts = [];

    model.traverse((child) => {
        if (!child.isMesh) return;

        const material = child.material.clone();

        if (
            material.transparent ||
            material.alphaMap ||
            material.alphaTest > 0
        ) {
            material.transparent = false;
            material.alphaTest = 0.45;
            material.depthWrite = true;
            material.side = THREE.DoubleSide;
        }

        const transform = new THREE.Matrix4()
            .multiplyMatrices(
                normalize,
                child.matrixWorld
            );

        parts.push({
            geometry: child.geometry,
            material,
            transform
        });
    });

    return parts;
}

function createInstances(parts, limit, group) {
    return parts.map((part) => {
        const mesh = new THREE.InstancedMesh(
            part.geometry,
            part.material,
            limit
        );

        mesh.count = 0;

        mesh.castShadow = false;
        mesh.receiveShadow = true;

        mesh.instanceMatrix.setUsage(
            THREE.DynamicDrawUsage
        );

        mesh.frustumCulled = false;

        group.add(mesh);

        return {
            mesh,
            transform: part.transform
        };
    });
}

export async function createForest(
    geometry,
    treePositions
) {
    const forest = new THREE.Group();

    const positions = geometry.attributes.position;
    const normals = geometry.attributes.normal;
    const blend = geometry.attributes.terrainBlend;

    const trees = [];
    const models = [];

    const dummy = new THREE.Object3D();
    const matrix = new THREE.Matrix4();

    let seed = 173;

    function random() {
        seed = (
            Math.imul(seed, 1664525) + 1013904223
        ) >>> 0;

        return seed / 4294967296;
    }

    for (const index of treePositions) {
        const x = positions.getX(index);
        const y = positions.getY(index);
        const z = positions.getZ(index);

        if (y < 0.025) continue;
        if (normals.getY(index) < 0.68) continue;
        if (blend.getY(index) > 0.3) continue;
        if (blend.getZ(index) > 0.15) continue;

        trees.push({
            x,
            y,
            z,
            species: Math.floor(random() * species.length),
            height: toWorld(12 + random() * 16),
            rotation: random() * Math.PI * 2,
            fern: random() < 0.65
        });
    }

    console.log('Loading detailed vegetation...');

    for (const name of species) {
        const variants = [];

        for (const level of levels) {
            const parts = await loadModel(
                name,
                level.name
            );

            variants.push(
                createInstances(
                    parts,
                    level.limit,
                    forest
                )
            );
        }

        models.push(variants);
    }

    const fernModel = await loadModel(
        'fern_02',
        'medium'
    );

    const ferns = createInstances(
        fernModel,
        80,
        forest
    );

    const previousPosition = new THREE.Vector3(
        Infinity,
        Infinity,
        Infinity
    );

    function place(instances, index, tree, height) {
        dummy.position.set(
            tree.x,
            tree.y - height * 0.025,
            tree.z
        );

        dummy.rotation.set(
            0,
            tree.rotation,
            0
        );

        dummy.scale.setScalar(height);

        dummy.updateMatrix();

        for (const part of instances) {
            matrix.multiplyMatrices(
                dummy.matrix,
                part.transform
            );

            part.mesh.setMatrixAt(index, matrix);
        }
    }

    function finish(instances, count) {
        for (const part of instances) {
            part.mesh.count = count;
            part.mesh.visible = count > 0;

            if (count > 0) {
                part.mesh.instanceMatrix.needsUpdate = true;
            }
        }
    }

    function update(camera) {
        if (
            camera.position.distanceToSquared(
                previousPosition
            ) < 0.0004
        ) {
            return;
        }

        previousPosition.copy(camera.position);

        const nearby = [];

        const maximum = levels[2].distance;
        const maximumSquared = maximum * maximum;

        for (const tree of trees) {
            const dx = camera.position.x - tree.x;
            const dy = camera.position.y - tree.y;
            const dz = camera.position.z - tree.z;

            const distanceSquared =
                dx * dx + dy * dy + dz * dz;

            if (distanceSquared > maximumSquared) {
                continue;
            }

            nearby.push({
                tree,
                distance: Math.sqrt(distanceSquared)
            });
        }

        nearby.sort(
            (a, b) => a.distance - b.distance
        );

        const counts = species.map(
            () => [0, 0, 0]
        );

        let fernCount = 0;

        for (const entry of nearby) {
            const tree = entry.tree;
            const distance = entry.distance;

            let level = 2;

            if (distance < levels[0].distance) {
                level = 0;
            } else if (distance < levels[1].distance) {
                level = 1;
            }

            const type = tree.species;

            while (
                level < levels.length &&
                counts[type][level] >= levels[level].limit
            ) {
                level++;
            }

            if (level >= levels.length) continue;

            const index = counts[type][level];

            place(
                models[type][level],
                index,
                tree,
                tree.height
            );

            counts[type][level]++;

            if (
                tree.fern &&
                distance < toWorld(65) &&
                fernCount < 80
            ) {
                place(
                    ferns,
                    fernCount,
                    tree,
                    toWorld(1.4)
                );

                fernCount++;
            }
        }

        for (let i = 0; i < species.length; i++) {
            for (let j = 0; j < levels.length; j++) {
                finish(
                    models[i][j],
                    counts[i][j]
                );
            }
        }

        finish(ferns, fernCount);
    }

    console.log('Detailed vegetation loaded');
    console.log('Available tree locations:', trees.length);

    return {
        forest,
        update
    };
}