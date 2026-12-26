import * as THREE from 'three';
import { distance as far } from './distance.js';
import { worldSize } from './scale.js';
import {
    fadeShader, foliage, leafLight, tintTree, windShader
} from './foliage.js';


const chunks = 20;
const chunkSize = worldSize / chunks;

const thinning = 9 * far.farTrees;
const thinnest = Math.min(0.34 * far.farTrees, 1);

const loader = new THREE.TextureLoader();

async function loadSheet(name, color) {
    const texture = await loader.loadAsync(`/models/trees/${name}.webp`);
    texture.flipY = false;
    texture.anisotropy = 4;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function createMaterial(colorSheet, normalSheet, shapes) {
    const material = new THREE.MeshLambertMaterial({
        side: THREE.DoubleSide
    });
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, {
            colorSheet: { value: colorSheet },
            normalSheet: { value: normalSheet },
            shapes: { value: shapes },
            foliageTime: foliage.time,
            fadeStart: foliage.fadeStart,
            fadeEnd: foliage.fadeEnd
        });
        shader.vertexShader = `
            // Position and size
            attribute vec4 tree;

            // Turn, species, order and colour
            attribute vec3 kind;
            attribute vec3 tint;

            // One when the detailed model is also on screen
            attribute float close;
            uniform vec4 shapes[4];
            uniform float fadeStart;
            uniform float fadeEnd;
            varying vec2 vCard;
            varying vec3 vTint;
            varying float vHide;
            flat varying vec4 vFrames;
            flat varying vec2 vLast;
            flat varying vec3 vWeights;
            flat varying vec2 vTurn;
            flat varying vec2 vSheet;
            ${windShader}
        ` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader
            .replace('#include <beginnormal_vertex>', `
                vec3 objectNormal = vec3(0.0, 1.0, 0.0);
            `)
            .replace('#include <begin_vertex>', `
                int species = int(kind.y + 0.5);
                vec4 shape = shapes[species];
                float c = cos(kind.x);
                float s = sin(kind.x);
                float distanceToTree = distance(cameraPosition, tree.xyz);

                // Keep fewer trees as they get smaller on screen
                float keep = clamp(
                    ${thinning.toFixed(1)} / distanceToTree,
                    ${thinnest.toFixed(2)},
                    1.0
                );
                float size = tree.w * inversesqrt(keep);
                if (kind.z > keep) size = 0.0;
                vec3 centre = tree.xyz + size * vec3(
                    c * shape.x + s * shape.z,
                    shape.y,
                    c * shape.z - s * shape.x
                );
                vec3 toCamera = normalize(cameraPosition - centre);
                vec3 side = normalize(
                    cross(vec3(0.0, 1.0, 0.0), toCamera) +
                    vec3(0.00001, 0.0, 0.0)
                );
                vec3 above = cross(toCamera, side);
                float radius = shape.w * size;
                vec3 transformed = centre + radius * (
                    side * position.x + above * position.y
                );
                transformed.xz += windAt(tree.xyz) * radius *
                    0.03 * (position.y + 1.0);

                // Find the photographs closest to this direction
                vec3 look = vec3(
                    c * toCamera.x - s * toCamera.z,
                    max(toCamera.y, 0.0),
                    s * toCamera.x + c * toCamera.z
                );
                look /= abs(look.x) + look.y + abs(look.z);
                vec2 place = clamp(
                    vec2(look.x + look.z, look.x - look.z) * 0.5 + 0.5,
                    0.0, 1.0
                ) * 7.0;
                vec2 cell = min(floor(place), 6.0);
                vec2 part = place - cell;
                vec2 middle = part.x > part.y
                    ? vec2(1.0, 0.0)
                    : vec2(0.0, 1.0);
                vec3 weights = vec3(
                    1.0 - max(part.x, part.y),
                    abs(part.x - part.y),
                    min(part.x, part.y)
                );

                // Lean towards the best match to avoid double images
                weights = pow(weights, vec3(4.0));
                vWeights = weights / (weights.x + weights.y + weights.z);
                vFrames = vec4(cell, cell + middle);
                vLast = cell + 1.0;
                vSheet = vec2(species % 2, species / 2);
                vTurn = vec2(c, s);
                vTint = tint;
                vCard = vec2(position.x, -position.y) * 0.5 + 0.5;
                vHide = close * (1.0 - smoothstep(
                    fadeStart, fadeEnd, distanceToTree
                ));
            `);
        shader.fragmentShader = `
            uniform sampler2D colorSheet;
            uniform sampler2D normalSheet;
            varying vec2 vCard;
            varying vec3 vTint;
            varying float vHide;
            flat varying vec4 vFrames;
            flat varying vec2 vLast;
            flat varying vec3 vWeights;
            flat varying vec2 vTurn;
            flat varying vec2 vSheet;
            ${fadeShader}
            vec2 sheetPlace(vec2 frame) {
                return ((frame + vCard) / 8.0 + vSheet) / 2.0;
            }
        ` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <map_fragment>', `
                if (fadePattern() < vHide) discard;
                vec4 first = texture2D(colorSheet, sheetPlace(vFrames.xy));
                vec4 second = texture2D(colorSheet, sheetPlace(vFrames.zw));
                vec4 third = texture2D(colorSheet, sheetPlace(vLast));
                vec3 share = vWeights * vec3(first.a, second.a, third.a);
                float solid = share.x + share.y + share.z;

                // Small pictures lose their leaves without this
                vec2 texels = vCard * 256.0;
                float shrink = max(0.0, 0.5 * log2(max(
                    dot(dFdx(texels), dFdx(texels)),
                    dot(dFdy(texels), dFdy(texels))
                )));
                if (solid * (1.0 + shrink * 0.3) < 0.36) discard;
                diffuseColor.rgb = vTint * (
                    first.rgb * share.x +
                    second.rgb * share.y +
                    third.rgb * share.z
                ) / solid;

                // Trunks stand in the shade of their own leaves
                float leafiness = smoothstep(
                    0.022, 0.05, diffuseColor.g - diffuseColor.b
                );
                diffuseColor.rgb *= mix(
                    vec3(0.62, 0.45, 0.32), vec3(1.0), leafiness
                );
            `)
            .replace('#include <normal_fragment_begin>', `
                vec2 best = vWeights.x > max(vWeights.y, vWeights.z)
                    ? vFrames.xy
                    : vWeights.y > vWeights.z ? vFrames.zw : vLast;
                vec3 baked =
                    texture2D(normalSheet, sheetPlace(best)).xyz * 2.0 - 1.0;
                vec3 normal = normalize(mat3(viewMatrix) * vec3(
                    vTurn.x * baked.x + vTurn.y * baked.z,
                    baked.y,
                    vTurn.x * baked.z - vTurn.y * baked.x
                ));
                vec3 nonPerturbedNormal = normal;
            `)
            .replace('#include <lights_fragment_end>', `
                ${leafLight}
                reflectedLight.indirectDiffuse *= 0.55 + leafiness * 0.45;
                reflectedLight.indirectSpecular *= leafiness;
                reflectedLight.directSpecular *= leafiness;
            `);
    };
    material.customProgramCacheKey = () => 'tree-impostors';
    return material;
}

export async function createImpostors(treeData) {
    const [colorSheet, normalSheet, info] = await Promise.all([
        loadSheet('impostors', true),
        loadSheet('impostors_normal', false),
        fetch('/models/trees/impostors.json').then((r) => r.json())
    ]);
    const material = createMaterial(
        colorSheet,
        normalSheet,
        info.map(({ centre, radius }) =>
            new THREE.Vector4(...centre, radius)
        )
    );
    const group = new THREE.Group();
    group.name = 'Distant trees';

    const buckets = new Map();
    for (const tree of treeData) {
        const column = Math.floor((tree.x / worldSize + 0.5) * chunks);
        const row = Math.floor((tree.z / worldSize + 0.5) * chunks);
        const key = row * chunks + column;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(tree);
    }
    const card = new THREE.PlaneGeometry(2, 2);
    const color = new THREE.Color();
    const slots = new Array(treeData.length);
    const meshes = [];
    for (const trees of buckets.values()) {
        trees.sort((a, b) => a.order - b.order);
        const count = trees.length;
        const place = new Float32Array(count * 4);
        const kind = new Float32Array(count * 3);
        const tint = new Float32Array(count * 3);
        const bounds = new THREE.Box3();
        const point = new THREE.Vector3();
        const mesh = new THREE.Mesh(
            new THREE.InstancedBufferGeometry(),
            material
        );
        trees.forEach((tree, i) => {
            place.set(
                [tree.x, tree.y - tree.height * 0.012, tree.z, tree.scale],
                i * 4
            );
            kind.set([tree.rotation, tree.species, tree.order], i * 3);
            tintTree(tree, color).toArray(tint, i * 3);
            slots[tree.id] = { mesh, index: i };
            bounds.expandByPoint(point.set(tree.x, tree.y, tree.z));
        });
        const geometry = mesh.geometry;
        geometry.index = card.index;
        geometry.attributes.position = card.attributes.position;
        geometry.setAttribute(
            'tree', new THREE.InstancedBufferAttribute(place, 4)
        );
        geometry.setAttribute(
            'kind', new THREE.InstancedBufferAttribute(kind, 3)
        );
        geometry.setAttribute(
            'tint', new THREE.InstancedBufferAttribute(tint, 3)
        );
        geometry.setAttribute(
            'close',
            new THREE.InstancedBufferAttribute(new Uint8Array(count), 1)
                .setUsage(THREE.DynamicDrawUsage)
        );
        geometry.instanceCount = count;
        bounds.expandByScalar(0.12);
        geometry.boundingBox = bounds;
        geometry.boundingSphere =
            bounds.getBoundingSphere(new THREE.Sphere());
        mesh.receiveShadow = true;
        mesh.userData.trees = trees;
        group.add(mesh);
        meshes.push(mesh);
    }

    function update(camera) {
        for (const mesh of meshes) {
            const trees = mesh.userData.trees;
            const distance = mesh.geometry.boundingBox
                .distanceToPoint(camera.position);
            const keep = THREE.MathUtils.clamp(
                thinning / Math.max(distance, 0.001), thinnest, 1
            );

            let low = 0;
            let high = trees.length;
            while (low < high) {
                const middle = (low + high) >> 1;
                if (trees[middle].order <= keep) low = middle + 1;
                else high = middle;
            }
            mesh.geometry.instanceCount = low;
            mesh.visible = low > 0;
        }
    }

    function setClose(id, value) {
        const { mesh, index } = slots[id];
        const attribute = mesh.geometry.attributes.close;
        attribute.array[index] = value ? 1 : 0;
        attribute.needsUpdate = true;
    }

    function dispose() {
        for (const mesh of meshes) mesh.geometry.dispose();
        card.dispose();
        material.dispose();
        colorSheet.dispose();
        normalSheet.dispose();
    }
    console.log(
        `Distant trees: ${treeData.length} in ${meshes.length} groups`
    );
    return { group, meshes, chunkSize, update, setClose, dispose };
}