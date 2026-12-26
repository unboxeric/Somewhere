import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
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

const limit = 90;

const viewDistance = 75;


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
        geometry.center();

        const size = geometry.boundingBox.getSize(new THREE.Vector3());
        const longest = Math.max(size.x, size.y, size.z);

        geometry.scale(1 / longest, 1 / longest, 1 / longest);

        return {
            geometry,
            color: rock.material.color.clone(),
            height: size.y / longest
        };
    });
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
        `;

        shader.vertexShader = `
            uniform float metresPerUnit;
            ${shared}
        ` + shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>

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
                dust * 0.45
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

    material.customProgramCacheKey = () => 'beach-rocks-v1';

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

    function add(x, z, metres) {
        const place = ground.sample(x, z);

        if (!place) return;

        const type = random() < 0.6 ? 0 : 1;
        const size = toWorld(metres);

        const lift = models[type].height * (0.5 - settings.buried);

        rocks.push({
            type,
            x,
            y: place.height + size * lift,
            z,
            size,

            turn: random(0, Math.PI * 2),
            tiltX: random(-0.3, 0.3),
            tiltZ: random(-0.3, 0.3),
            shade: random(0.75, 1.3)
        });
    }

    for (let row = 0; row < ground.cells; row++) {
        for (let column = 0; column < ground.cells; column++) {
            const x = ((column + random()) / ground.cells - 0.5) * worldSize;
            const z = ((row + random()) / ground.cells - 0.5) * worldSize;

            const place = ground.sample(x, z);

            if (!place || place.height > 0.03) continue;
            if (place.sand + place.rock < 0.4) continue;

        
            const patch = noise.noise(x * 0.8, z * 0.8, 90);

            const chance = settings.amount * (
                0.08 +
                THREE.MathUtils.smoothstep(patch, -0.05, 0.35) +
                place.rock * 0.5
            );

            if (random() > chance) continue;

            add(x, z, random(...settings.bigRock));

            const count = random(settings.fewest, settings.most);

            for (let i = 1; i < count; i++) {
                const angle = random(0, Math.PI * 2);
                const away = toWorld(random(0.8, settings.spread));

                // Squaring makes most of them small
                const metres = THREE.MathUtils.lerp(
                    ...settings.smallRock,
                    random() ** 2
                );

                add(
                    x + Math.cos(angle) * away,
                    z + Math.sin(angle) * away,
                    metres
                );
            }
        }
    }

    console.log('Beach rocks:', rocks.length);

    return rocks;
}


export async function createRocks(ground) {
    const [models, map, normals] = await Promise.all([
        loadShapes(),
        loadTexture('diffuse', true),
        loadTexture('normal', false)
    ]);

    const rocks = placeRocks(ground, models);
    const material = createMaterial(map, normals);

    const group = new THREE.Group();

    group.name = 'Beach rocks';

    const meshes = models.map((model, i) => {
        const mesh = new THREE.InstancedMesh(
            model.geometry,
            material,
            limit
        );

        mesh.name = shapes[i];
        mesh.count = 0;

        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

        mesh.setColorAt(0, model.color);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

        group.add(mesh);

        return mesh;
    });

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    function update(camera) {
        const { x, y, z } = camera.position;
        const nearby = [];

        for (const rock of rocks) {
            const distance = Math.hypot(
                x - rock.x, y - rock.y, z - rock.z
            );

        
            const reach = rock.size * viewDistance;

            if (distance < reach) nearby.push({ rock, distance, reach });
        }

        nearby.sort((a, b) => a.distance - b.distance);

        const counts = meshes.map(() => 0);

        for (const { rock, distance, reach } of nearby) {
            const mesh = meshes[rock.type];
            const index = counts[rock.type];

            if (index >= limit) continue;

            // Shrink at the edge, so rocks don't pop into view
            const fade = 1 - THREE.MathUtils.smoothstep(
                distance,
                reach * 0.8,
                reach
            );

            dummy.position.set(rock.x, rock.y, rock.z);
            dummy.rotation.set(rock.tiltX, rock.turn, rock.tiltZ);
            dummy.scale.setScalar(rock.size * Math.max(fade, 0.01));
            dummy.updateMatrix();

            color.copy(models[rock.type].color).multiplyScalar(rock.shade);

            mesh.setMatrixAt(index, dummy.matrix);
            mesh.setColorAt(index, color);

            counts[rock.type]++;
        }

        meshes.forEach((mesh, i) => {
            mesh.count = counts[i];
            mesh.visible = counts[i] > 0;

            mesh.instanceMatrix.needsUpdate = true;
            mesh.instanceColor.needsUpdate = true;
        });
    }

    return { group, update };
}