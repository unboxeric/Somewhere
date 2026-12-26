import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { distance as far } from './distance.js';
import { geologyAt } from './geology.js';
import { metresPerUnit, toWorld, worldSize } from './scale.js';

const settings = {
    amount: 0.5,
    fewest: 4,
    most: 13,
    bigRock: [1.1, 3.2],
    smallRock: [0.2, 0.9],
    spread: 6,
    buried: 0.34
};

const shapes = ['RockDark', 'RockLight'];

const fields = {
    lava: {
        chance: 0.7, big: [0.9, 3.2], small: [0.3, 1.2], count: [9, 24],
        spread: 15, color: 0x3a342e, moss: 0.1, shapes: ['block', 'slab']
    },
    scree: {
        chance: 0.75, big: [1.8, 8], small: [0.4, 2.4], count: [9, 22],
        spread: 15, color: 0x8b7a63, moss: 0.35, shapes: ['block', 'round']
    },
    red: {
        chance: 0.1, big: [0.7, 2.4], small: [0.2, 0.8], count: [2, 6],
        spread: 7, color: 0x7d5a43, moss: 0, shapes: ['round', 'block']
    },
    coral: {
        chance: 0.75, big: [0.9, 2.8], small: [0.3, 1.3], count: [8, 18],
        spread: 14, color: 0xb5a88f, moss: 0, shapes: ['coral', 'slab']
    },
    jungle: {
        chance: 0.022, big: [1.6, 5.5], small: [0.4, 1.6], count: [2, 6],
        spread: 7, color: 0x6d6456, moss: 1, shapes: ['round', 'block']
    }
};

const limit = Math.ceil(220 * far.rocks);
const viewDistance = 75 * far.rocks;

async function loadTexture(name, color) {
    const loader = new THREE.ImageBitmapLoader();
    loader.setOptions({
        resizeWidth: 1024,
        resizeHeight: 1024,
        resizeQuality: 'high'
    });
    const image = await loader.loadAsync(`/textures/rock/${name}.jpg`);
    const texture = new THREE.Texture(image);
    texture.flipY = false;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function prepare(geometry, color) {
    geometry.center();
    const size = geometry.boundingBox.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z);
    geometry.scale(1 / longest, 1 / longest, 1 / longest);
    return { geometry, color, height: size.y / longest };
}

async function loadShapes() {
    const gltf = await new GLTFLoader().loadAsync('/models/rocks.glb');
    gltf.scene.updateMatrixWorld(true);
    return shapes.map((name) => {
        const rock = gltf.scene.getObjectByName(name);
        if (!rock?.isMesh) {
            throw new Error(`rocks.glb has no rock called ${name}`);
        }
        const geometry = rock.geometry.clone();
        geometry.applyMatrix4(rock.matrixWorld);
        return prepare(geometry, rock.material.color.clone());
    });
}

function createShape(kind, seed) {
    const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const noise = new ImprovedNoise();
    const cuts = Array.from({ length: kind === 'round' ? 22 : 13 }, () => ({
        side: new THREE.Vector3(
            random() - 0.5, random() - 0.5, random() - 0.5
        ).normalize(),
        away: kind === 'round' ? 0.8 + random() * 0.18 : 0.52 + random() * 0.4
    }));
    const stretch = {
        slab: [1.25, 0.42, 0.95], block: [1.1, 0.85, 0.9],
        round: [1.1, 0.8, 0.95], coral: [1.2, 0.6, 1]
    }[kind];
    const geometry = new THREE.IcosahedronGeometry(1, 9);
    geometry.deleteAttribute('uv');
    geometry.deleteAttribute('normal');
    const merged = mergeVertices(geometry, 1e-4);
    const points = merged.attributes.position;
    const p = new THREE.Vector3();
    for (let i = 0; i < points.count; i++) {
        p.fromBufferAttribute(points, i).normalize();
        let radius = 1.2;
        for (const { side, away } of cuts) {
            const toward = p.dot(side);
            if (toward > 0.05) radius = Math.min(radius, away / toward);
        }
        const rough = (scale) => noise.noise(
            p.x * scale + seed % 97, p.y * scale, p.z * scale
        );
        if (kind === 'coral') {
            radius = 0.85 + rough(2.2) * 0.4 -
                Math.abs(rough(5)) * 0.42 + Math.abs(rough(9)) * 0.22;
        } else {
            radius += rough(3) * 0.09 - Math.max(rough(6.5), 0) * 0.09;
        }
        p.multiplyScalar(radius).multiply({
            x: stretch[0], y: stretch[1], z: stretch[2]
        });
        points.setXYZ(i, p.x, p.y, p.z);
    }
    merged.computeVertexNormals();
    return prepare(merged, new THREE.Color(1, 1, 1));
}

function createMaterial(map, normals) {
    const material = new THREE.MeshStandardMaterial({
        roughness: 0.9,
        metalness: 0
    });
    material.onBeforeCompile = (shader) => {
        shader.uniforms.rockMap = { value: map };
        shader.uniforms.rockNormals = { value: normals };
        shader.uniforms.metresPerUnit = { value: metresPerUnit };
        const shared = `
            varying vec3 rockPosition;
            varying vec3 rockNormal;
            varying float rockHeight;
            varying float seaHeight;
            varying vec2 rockLook;
        `;
        shader.vertexShader = `
            uniform float metresPerUnit;
            attribute vec2 look;
            ${shared}
        ` + shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            rockLook = look;
            mat3 turn = mat3(instanceMatrix);
            vec3 offset = turn * position;
            vec3 centre = instanceMatrix[3].xyz;

            // Each rock shows a different part of the texture
            rockPosition =
                offset * metresPerUnit +
                mod(centre * metresPerUnit, 50.0);
            rockNormal = normalize(turn * normal);

            // Height on this rock, from about -0.5 to 0.5
            rockHeight = offset.y / length(turn[0]);
            seaHeight = (centre.y + offset.y) * metresPerUnit;
            `
        );
        shader.fragmentShader = `
            uniform sampler2D rockMap;
            uniform sampler2D rockNormals;
            ${shared}
            float rockWet;
        ` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>

            // Wrap the texture around the rock from three sides
            vec3 rockUV = rockPosition / 2.6;
            vec3 side = pow(abs(normalize(rockNormal)), vec3(4.0));
            side /= side.x + side.y + side.z;
            vec3 stone =
                texture2D(rockMap, rockUV.zy).rgb * side.x +
                texture2D(rockMap, rockUV.xz).rgb * side.y +
                texture2D(rockMap, rockUV.xy).rgb * side.z;

            // Keep the pattern, but use the colour made in Blender
            const vec3 brightness = vec3(0.2126, 0.7152, 0.0722);
            float average = dot(
                textureLod(rockMap, vec2(0.5), 10.0).rgb,
                brightness
            );
            diffuseColor.rgb *= clamp(
                dot(stone, brightness) / average,
                0.25,
                2.2
            );

            // Dry sand collects near the bottom
            float dust = 1.0 - smoothstep(-0.16, 0.02, rockHeight);
            diffuseColor.rgb = mix(
                diffuseColor.rgb,
                vec3(0.42, 0.35, 0.26),
                dust * 0.45 * rockLook.y
            );

            // Moss grows on top, where rain stays
            float moss = smoothstep(
                0.35, 0.8,
                rockNormal.y + (dot(stone, brightness) / average - 1.0) * 0.5
            ) * rockLook.x;
            diffuseColor.rgb = mix(
                diffuseColor.rgb,
                mix(vec3(0.05, 0.07, 0.018), vec3(0.11, 0.135, 0.035), stone.g),
                moss * 0.85
            );

            // Waves keep the lowest rocks dark and shiny
            rockWet = 1.0 - smoothstep(0.25, 0.9, seaHeight);
            diffuseColor.rgb *= mix(1.0, 0.5, rockWet);
            `
        ).replace(
            '#include <roughnessmap_fragment>',
            `
            #include <roughnessmap_fragment>
            roughnessFactor = mix(roughnessFactor, 0.32, rockWet);
            `
        ).replace(
            '#include <normal_fragment_maps>',
            `
            #include <normal_fragment_maps>
            vec2 bumpX = texture2D(rockNormals, rockUV.zy).xy * 2.0 - 1.0;
            vec2 bumpY = texture2D(rockNormals, rockUV.xz).xy * 2.0 - 1.0;
            vec2 bumpZ = texture2D(rockNormals, rockUV.xy).xy * 2.0 - 1.0;
            vec3 bump =
                vec3(0.0, bumpX.y, bumpX.x) * side.x +
                vec3(bumpY.x, 0.0, bumpY.y) * side.y +
                vec3(bumpZ.x, bumpZ.y, 0.0) * side.z;
            normal = normalize(normal + mat3(viewMatrix) * bump * 0.9);
            `
        );
    };
    material.customProgramCacheKey = () => 'beach-rocks-v2';
    return material;
}

function placeRocks(ground, models) {
    const rocks = [];
    const noise = new ImprovedNoise();
    let seed = 612;

    function random(low = 0, high = 1) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return low + seed / 4294967296 * (high - low);
    }

    function add(x, z, metres, field) {
        const place = ground.sample(x, z);

        const height = place
            ? place.height
            : field === fields.lava ? ground.heightAt(x, z) : -1;
        if (height < -toWorld(1.6) || place?.open) return;


        const coastal = field === fields.lava || field === fields.coral;
        if (coastal && height > toWorld(random(1.2, 2.6))) return;
        let type = random() < 0.6 ? 0 : 1;
        if (field) {
            const name = field.shapes[random() < 0.65 ? 0 : 1];
            const same = models.filter((model) => model.kind === name);
            type = models.indexOf(same[Math.floor(random(0, same.length))]);
        }
        const size = toWorld(metres);
        const lift = models[type].height * (0.5 - settings.buried);
        rocks.push({
            type,
            field,
            moss: field ? field.moss * random(0.6, 1.2) : 0,
            x,
            y: height + size * lift,
            z,
            size,
            turn: random(0, Math.PI * 2),
            tiltX: random(-0.3, 0.3),
            tiltZ: random(-0.3, 0.3),
            shade: random(0.75, 1.3)
        });
    }

    function addGroup(x, z, big, small, count, spread, field) {
        add(x, z, THREE.MathUtils.lerp(...big, random() ** 1.6), field);
        for (let i = 1; i < count; i++) {
            const angle = random(0, Math.PI * 2);
            const away = toWorld(random(0.8, spread));

            add(
                x + Math.cos(angle) * away,
                z + Math.sin(angle) * away,
                THREE.MathUtils.lerp(...small, random() ** 2),
                field
            );
        }
    }
    for (let row = 0; row < ground.cells; row++) {
        for (let column = 0; column < ground.cells; column++) {
            const x = ((column + random()) / ground.cells - 0.5) * worldSize;
            const z = ((row + random()) / ground.cells - 0.5) * worldSize;
            const place = ground.sample(x, z);
            if (!place || place.open) continue;
            const land = geologyAt(x, z);
            const { height, sand, rock, forest, up } = place;
            const wild = land.lava + land.scree + land.red + land.coral;
            for (const [name, field] of Object.entries(fields)) {
                const here = name === 'jungle'
                    ? forest * (up < 0.93 ? 1.6 : 0.7) * (1 - wild)
                    : THREE.MathUtils.smoothstep(land[name], 0.3, 0.75);
                if (random() > here * field.chance) continue;
                addGroup(
                    x, z, field.big, field.small,
                    random(...field.count), field.spread, field
                );
            }

            if (height > 0.03 || sand + rock < 0.4 || wild > 0.3) continue;
            const patch = noise.noise(x * 0.8, z * 0.8, 90);
            const chance = settings.amount * (
                0.08 +
                THREE.MathUtils.smoothstep(patch, -0.05, 0.35) +
                rock * 0.5
            );
            if (random() > chance) continue;
            addGroup(
                x, z, settings.bigRock, settings.smallRock,
                random(settings.fewest, settings.most), settings.spread
            );
        }
    }
    console.log('Rocks:', rocks.length);
    return rocks;
}

export async function createRocks(ground) {
    const [loaded, map, normals] = await Promise.all([
        loadShapes(),
        loadTexture('diffuse', true),
        loadTexture('normal', false)
    ]);
    const models = [
        ...loaded.map((model, i) => ({ ...model, name: shapes[i] })),
        ...['block', 'block', 'slab', 'round', 'round', 'coral'].map(
            (kind, i) => ({
                ...createShape(kind, 40 + i * 13), kind, name: `${kind} ${i}`
            })
        )
    ];
    const rocks = placeRocks(ground, models);
    const material = createMaterial(map, normals);
    const group = new THREE.Group();
    group.name = 'Beach rocks';
    const meshes = models.map((model) => {
        const mesh = new THREE.InstancedMesh(
            model.geometry,
            material,
            limit
        );
        mesh.name = model.name;
        mesh.count = 0;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.setColorAt(0, model.color);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

        mesh.geometry.setAttribute('look', new THREE.InstancedBufferAttribute(
            new Float32Array(limit * 2), 2
        ).setUsage(THREE.DynamicDrawUsage));
        group.add(mesh);
        return mesh;
    });
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const layers = [0.7, 1.8, 4, 20].map((largest) => ({
        largest: toWorld(largest),
        square: toWorld(largest) * viewDistance,
        squares: new Map()
    }));
    const keyOf = (column, row) => column * 65536 + row;
    for (const rock of rocks) {
        const layer = layers.find(({ largest }) => rock.size <= largest);
        const key = keyOf(
            Math.floor(rock.x / layer.square) + 32768,
            Math.floor(rock.z / layer.square) + 32768
        );
        if (!layer.squares.has(key)) layer.squares.set(key, []);
        layer.squares.get(key).push(rock);
    }

    function visit(x, z, reach, action) {
        for (const { largest, square, squares } of layers) {
            const far = reach ?? largest * viewDistance;
            for (let c = Math.floor((x - far) / square);
                c <= Math.floor((x + far) / square); c++) {
                for (let r = Math.floor((z - far) / square);
                    r <= Math.floor((z + far) / square); r++) {
                    squares.get(keyOf(c + 32768, r + 32768))?.forEach(action);
                }
            }
        }
    }

    function blocked(x, z, feet) {
        let hit = false;
        visit(x, z, toWorld(8), (rock) => {
            const top = rock.y + rock.size * models[rock.type].height * 0.42;
            hit ||= top > feet + toWorld(0.5) &&
                Math.hypot(rock.x - x, rock.z - z) < rock.size * 0.38;
        });
        return hit;
    }
    const previous = new THREE.Vector3(Infinity, 0, 0);

    function update(camera) {
        if (camera.position.distanceTo(previous) < toWorld(0.4)) return;
        previous.copy(camera.position);
        const { x, y, z } = camera.position;
        const nearby = [];
        visit(x, z, null, (rock) => {
            const distance = Math.hypot(
                x - rock.x, y - rock.y, z - rock.z
            );
            const reach = rock.size * viewDistance;
            if (distance < reach) nearby.push({ rock, distance, reach });
        });
        nearby.sort((a, b) => a.distance - b.distance);
        const counts = meshes.map(() => 0);
        for (const { rock, distance, reach } of nearby) {
            const mesh = meshes[rock.type];
            const index = counts[rock.type];
            if (index >= limit) continue;


            const fade = 1 - THREE.MathUtils.smoothstep(
                distance,
                reach * 0.8,
                reach
            );
            dummy.position.set(rock.x, rock.y, rock.z);
            dummy.rotation.set(rock.tiltX, rock.turn, rock.tiltZ);
            dummy.scale.setScalar(rock.size * Math.max(fade, 0.01));
            dummy.updateMatrix();
            if (rock.field) color.set(rock.field.color);
            else color.copy(models[rock.type].color);
            color.multiplyScalar(rock.shade);
            mesh.geometry.attributes.look.setXY(
                index, rock.moss, rock.field ? 0 : 1
            );
            mesh.setMatrixAt(index, dummy.matrix);
            mesh.setColorAt(index, color);
            counts[rock.type]++;
        }
        meshes.forEach((mesh, i) => {
            mesh.count = counts[i];
            mesh.visible = counts[i] > 0;
            mesh.instanceMatrix.needsUpdate = true;
            mesh.instanceColor.needsUpdate = true;
            mesh.geometry.attributes.look.needsUpdate = true;
        });
    }
    return { group, update, blocked };
}