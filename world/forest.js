import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { distance as far } from './distance.js';
import { toWorld } from './scale.js';
import { createFoliageMaterial, foliage, tintTree } from './foliage.js';
import { species } from './treeData.js';

const models = new GLTFLoader();
const textures = new THREE.TextureLoader();


function more(count) {
    return Math.ceil(count * far.trees ** 1.5);
}

const levels = [
    { name: 'near', distance: toWorld(26), limit: 7 },
    { name: 'middle', distance: toWorld(88 * far.trees), limit: more(70) }
];

const fernDistance = toWorld(55 * far.trees);
const fernLimit = more(260);

async function loadTexture(name, color) {
    const texture = await textures.loadAsync(`/models/trees/${name}.webp`);
    texture.flipY = false;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

async function createMaterials() {
    const names = [
        'leaves', 'leaves_normal',
        'branches', 'branches_normal',
        'trunk_1', 'trunk_1_normal',
        'trunk_2', 'trunk_2_normal',
        'trunk_3', 'trunk_3_normal'
    ];
    const loaded = await Promise.all(
        names.map((name) => loadTexture(name, !name.endsWith('normal')))
    );
    const maps = Object.fromEntries(
        names.map((name, i) => [name, loaded[i]])
    );
    const wood = (name, sway = 1) => createFoliageMaterial({
        map: maps[name],
        normalMap: maps[`${name}_normal`],
        side: THREE.DoubleSide,
        sway
    });
    const branches = wood('branches');
    const leaves = createFoliageMaterial({
        map: maps.leaves,
        alphaTest: 0.38,
        alphaToCoverage: true,
        leaves: true
    });

    const trees = [1, 2, 3].map((number) => ({
        trunk: wood(`trunk_${number}`),
        branches,
        leaves
    }));
    const palm = {
        trunk: wood('branches', 0.35),
        leaves: createFoliageMaterial({ leaves: true, sway: 0.35 })
    };
    const fern = {
        leaves: createFoliageMaterial({ leaves: true, sway: 2 })
    };
    return { kinds: [...trees, palm], fern };
}

async function createInstances(file, materials, limit, group) {
    const gltf = await models.loadAsync(`/models/trees/${file}.glb`);
    const parts = [];
    gltf.scene.traverse((child) => {
        if (child.isMesh) parts.push(child);
    });
    return parts.map((part) => {
        const mesh = new THREE.InstancedMesh(
            part.geometry,
            materials[part.name],
            limit
        );
        mesh.name = `${file} ${part.name}`;
        mesh.count = 0;
        mesh.visible = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

        mesh.setColorAt(0, new THREE.Color(1, 1, 1));
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

        mesh.userData.all = 0;
        mesh.userData.inView = 0;
        mesh.onBeforeShadow = () => { mesh.count = mesh.userData.all; };
        mesh.onAfterShadow = () => { mesh.count = mesh.userData.inView; };

        if (mesh.material.alphaTest > 0) {
            mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
                map: mesh.material.map,
                alphaTest: 0.38,
                side: THREE.DoubleSide
            });
        }
        group.add(mesh);
        return mesh;
    });
}

export async function createForest(treeData, impostors) {
    const forest = new THREE.Group();
    forest.name = 'Detailed trees';
    const { kinds, fern } = await createMaterials();
    const trees = await Promise.all(
        species.map((kind, i) => Promise.all(
            levels.map((level) => createInstances(
                `${kind.name}_${level.name}`,
                kinds[i],
                level.limit,
                forest
            ))
        ))
    );
    const ferns = await createInstances(
        'fern', fern, fernLimit, forest
    );
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const previous = new THREE.Vector3(Infinity, Infinity, Infinity);
    let drawn = new Set();
    let version = 0;

    const planted = new Map();
    for (const meshes of [...trees.flat(), ferns]) planted.set(meshes, []);

    function place(meshes, x, y, z, turn, scale, height) {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, turn, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        planted.get(meshes).push({
            matrix: dummy.matrix.clone(),
            color: color.clone(),
            sphere: new THREE.Sphere(
                new THREE.Vector3(x, y + height * 0.5, z),
                height * 0.85
            )
        });
    }
    const view = new THREE.PerspectiveCamera();
    const frustum = new THREE.Frustum();
    const lastTurn = new THREE.Quaternion(0, 0, 0, 0);

    function sortByView(camera) {
        lastTurn.copy(camera.quaternion);
        view.copy(camera, false);

        view.fov = Math.min(camera.fov + 14, 120);
        view.aspect = camera.aspect * 1.1;
        view.updateProjectionMatrix();
        view.updateMatrixWorld();
        frustum.setFromProjectionMatrix(dummy.matrix.multiplyMatrices(
            view.projectionMatrix, view.matrixWorldInverse
        ));
        for (const [meshes, plants] of planted) {
            const seen = [];
            const hidden = [];
            for (const plant of plants) {
                const visible = frustum.intersectsSphere(plant.sphere);
                (visible ? seen : hidden).push(plant);
            }
            const all = seen.concat(hidden);
            for (const mesh of meshes) {
                all.forEach((plant, i) => {
                    mesh.setMatrixAt(i, plant.matrix);
                    mesh.setColorAt(i, plant.color);
                });
                mesh.userData.all = all.length;
                mesh.userData.inView = seen.length;
                mesh.count = seen.length;
                mesh.visible = all.length > 0;
                if (!all.length) continue;
                mesh.instanceMatrix.needsUpdate = true;
                mesh.instanceColor.needsUpdate = true;
            }
        }
    }

    function findNearby(camera) {
        const { x, y, z } = camera.position;
        const reach = levels.at(-1).distance;
        const nearby = [];
        for (const mesh of impostors.meshes) {
            const away = mesh.geometry.boundingBox
                .distanceToPoint(camera.position);
            if (away > reach) continue;
            for (const tree of mesh.userData.trees) {
                const distance = Math.hypot(
                    x - tree.x, y - tree.y, z - tree.z
                );
                if (distance < reach) nearby.push({ tree, distance });
            }
        }
        return nearby.sort((a, b) => a.distance - b.distance);
    }

    function update(camera) {
        if (camera.position.distanceTo(previous) < toWorld(1)) {
            const turned = 1 - Math.abs(lastTurn.dot(camera.quaternion));
            if (turned > 0.0002) sortByView(camera);
            return;
        }
        previous.copy(camera.position);
        for (const plants of planted.values()) plants.length = 0;
        const counts = species.map(() => levels.map(() => 0));
        const next = new Set();
        let fernCount = 0;
        for (const { tree, distance } of findNearby(camera)) {
            let level = levels.findIndex(
                (option) => distance < option.distance
            );
            const count = counts[tree.species];

            while (
                level < levels.length &&
                count[level] >= levels[level].limit
            ) {
                level++;
            }
            if (level < levels.length) {
                tintTree(tree, color);
                place(
                    trees[tree.species][level],
                    tree.x,
                    tree.y - tree.height * 0.012,
                    tree.z,
                    tree.rotation,
                    tree.scale,
                    tree.height
                );
                count[level]++;
                next.add(tree.id);
            }
            if (!tree.fern || distance > fernDistance) continue;

            for (let i = 0; i < 3 && fernCount < fernLimit; i++) {
                color.setScalar(tree.brightness);
                const angle = tree.rotation * 3 + i * 2.2;
                const reach = toWorld(1 + (tree.warmth * 5 + i * 1.7) % 3);
                fernCount++;
                place(
                    ferns,
                    tree.x + Math.cos(angle) * reach,
                    tree.y - toWorld(0.12),
                    tree.z + Math.sin(angle) * reach,
                    angle,
                    toWorld(0.7 + (tree.warmth * 7 + i * 0.6) % 1),
                    toWorld(2)
                );
            }
        }
        sortByView(camera);

        for (const id of drawn) {
            if (!next.has(id)) impostors.setClose(id, false);
        }
        for (const id of next) {
            if (!drawn.has(id)) impostors.setClose(id, true);
        }
        drawn = next;
        version++;
    }

    function setVisible(visible) {
        forest.visible = visible;
        for (const id of drawn) impostors.setClose(id, visible);
    }

    function setTime(seconds) {
        foliage.time.value = seconds;
    }
    return {
        forest,
        update,
        setVisible,
        setTime,
        get drawn() { return drawn.size; },
        get version() { return version; }
    };
}