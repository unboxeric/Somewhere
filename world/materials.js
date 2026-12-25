import * as THREE from 'three';

const resolution = 512;
const { lerp, clamp } = THREE.MathUtils;

const loader = new THREE.TextureLoader();


// Generate seamless surface detail for the ocean
export function createDetailTexture() {
    const pixels = new Uint8Array(resolution * resolution * 4);
    const values = new Float32Array(resolution * resolution);

    const random = THREE.MathUtils.seededRandom;
    random(42);

    for (let size = 8; size <= resolution; size *= 2) {
        const samples = new Float32Array(size * size);

        for (let i = 0; i < samples.length; i++) {
            samples[i] = random() - 0.5;
        }

        function sample(x, y) {
            return samples[(y % size) * size + (x % size)];
        }

        const strength = Math.pow(8 / size, 0.33);

        for (let i = 0; i < values.length; i++) {
            const u = (i % resolution) * size / resolution;
            const v = Math.floor(i / resolution) * size / resolution;

            const x = Math.floor(u);
            const y = Math.floor(v);

            const top = lerp(
                sample(x, y),
                sample(x + 1, y),
                u - x
            );

            const bottom = lerp(
                sample(x, y + 1),
                sample(x + 1, y + 1),
                u - x
            );

            values[i] += lerp(top, bottom, v - y) * strength;
        }
    }

    for (let i = 0; i < values.length; i++) {
        const shade = clamp(200 + values[i] * 81, 60, 255);
        const index = i * 4;

        pixels[index] = shade;
        pixels[index + 1] = shade;
        pixels[index + 2] = shade;
        pixels[index + 3] = 255;
    }

    const texture = new THREE.DataTexture(
        pixels,
        resolution,
        resolution,
        THREE.RGBAFormat
    );

    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    texture.repeat.set(19, 19);

    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;

    texture.anisotropy = 4;
    texture.needsUpdate = true;

    return texture;
}


// Load the three maps for each terrain material
async function loadMaterial(name) {
    const folder = `/textures/${name}`;

    const [diffuse, normal, arm] = await Promise.all([
        loader.loadAsync(`${folder}/diffuse.jpg`),
        loader.loadAsync(`${folder}/normal.jpg`),
        loader.loadAsync(`${folder}/arm.jpg`)
    ]);

    diffuse.colorSpace = THREE.SRGBColorSpace;

    for (const texture of [diffuse, normal, arm]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;

        texture.anisotropy = 4;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
    }

    return { diffuse, normal, arm };
}


export async function createTerrainMaterial() {
    const [grass, rock, sand, forest] = await Promise.all([
        loadMaterial('grass'),
        loadMaterial('rock'),
        loadMaterial('sand'),
        loadMaterial('forest')
    ]);

    const material = new THREE.MeshStandardMaterial({
        roughness: 1,
        metalness: 0
    });

    material.onBeforeCompile = (shader) => {
        const surfaces = { grass, rock, sand, forest };

        for (const [name, maps] of Object.entries(surfaces)) {
            shader.uniforms[name + 'Map'] = {
                value: maps.diffuse
            };

            shader.uniforms[name + 'Normal'] = {
                value: maps.normal
            };

            shader.uniforms[name + 'ARM'] = {
                value: maps.arm
            };
        }


        // Pass terrain information to the shader
        shader.vertexShader = `
            attribute vec4 terrainBlend;

            varying vec3 terrainPosition;
            varying vec3 terrainNormal;
            varying vec4 blend;

        ` + shader.vertexShader;

        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>

            terrainPosition = position;
            terrainNormal = normal;
            blend = terrainBlend;
            `
        );


        shader.fragmentShader = `
            uniform sampler2D grassMap;
            uniform sampler2D rockMap;
            uniform sampler2D sandMap;
            uniform sampler2D forestMap;

            uniform sampler2D grassNormal;
            uniform sampler2D rockNormal;
            uniform sampler2D sandNormal;
            uniform sampler2D forestNormal;

            uniform sampler2D grassARM;
            uniform sampler2D rockARM;
            uniform sampler2D sandARM;
            uniform sampler2D forestARM;

            varying vec3 terrainPosition;
            varying vec3 terrainNormal;
            varying vec4 blend;


            // Prevent stretched textures on steep cliffs
            vec3 triplanar(sampler2D tex, vec3 p, vec3 weights) {
                vec3 x = texture2D(tex, p.zy).rgb;
                vec3 y = texture2D(tex, p.xz).rgb;
                vec3 z = texture2D(tex, p.xy).rgb;

                return x * weights.x
                     + y * weights.y
                     + z * weights.z;
            }

        ` + shader.fragmentShader;


        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
            vec3 p = terrainPosition;
            vec3 surface = normalize(terrainNormal);

            vec3 weights = pow(abs(surface), vec3(4.0));

            weights /= max(
                weights.x + weights.y + weights.z,
                0.001
            );

            vec4 mixAmount = max(blend, vec4(0.0));

            mixAmount /= max(
                dot(mixAmount, vec4(1.0)),
                0.001
            );


            // Texture scale
            vec2 grassUV = p.xz * 2.5;
            vec2 sandUV = p.xz * 3.0;
            vec2 forestUV = p.xz * 2.0;

            vec3 rockUV = p * 1.4;


            // Blend the four surfaces
            vec3 grass = texture2D(grassMap, grassUV).rgb;
            vec3 sand = texture2D(sandMap, sandUV).rgb;
            vec3 forest = texture2D(forestMap, forestUV).rgb;

            vec3 rock = triplanar(
                rockMap,
                rockUV,
                weights
            );

            vec3 ground =
                grass * mixAmount.x +
                rock * mixAmount.y +
                sand * mixAmount.z +
                forest * mixAmount.w;

            diffuseColor.rgb *= ground;


            // Surface roughness and occlusion
            vec3 arm =
                texture2D(grassARM, grassUV).rgb * mixAmount.x +
                triplanar(rockARM, rockUV, weights) * mixAmount.y +
                texture2D(sandARM, sandUV).rgb * mixAmount.z +
                texture2D(forestARM, forestUV).rgb * mixAmount.w;

            float terrainAO = mix(1.0, arm.r, 0.65);
            `
        );


        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>',
            `
            float roughnessFactor = clamp(arm.g, 0.35, 1.0);
            `
        );


        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <normal_fragment_maps>',
            `
            // Small surface details
            vec3 grassN =
                texture2D(grassNormal, grassUV).rgb * 2.0 - 1.0;

            vec3 sandN =
                texture2D(sandNormal, sandUV).rgb * 2.0 - 1.0;

            vec3 forestN =
                texture2D(forestNormal, forestUV).rgb * 2.0 - 1.0;


            vec3 rockX =
                texture2D(rockNormal, rockUV.zy).rgb * 2.0 - 1.0;

            vec3 rockY =
                texture2D(rockNormal, rockUV.xz).rgb * 2.0 - 1.0;

            vec3 rockZ =
                texture2D(rockNormal, rockUV.xy).rgb * 2.0 - 1.0;


            vec3 rockDetail =
                vec3(0.0, rockX.y, rockX.x) * weights.x +
                vec3(rockY.x, 0.0, rockY.y) * weights.y +
                vec3(rockZ.x, rockZ.y, 0.0) * weights.z;


            vec3 detail =
                vec3(grassN.x, 0.0, grassN.y) * mixAmount.x +
                rockDetail * mixAmount.y +
                vec3(sandN.x, 0.0, sandN.y) * mixAmount.z +
                vec3(forestN.x, 0.0, forestN.y) * mixAmount.w;

            detail -= surface * dot(surface, detail);

            vec3 viewDetail = mat3(viewMatrix) * detail;

            normal = normalize(normal + viewDetail * 0.65);
            `
        );


        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <aomap_fragment>',
            `
            reflectedLight.indirectDiffuse *= terrainAO;
            `
        );
    };

    material.customProgramCacheKey = () => 'island-terrain-v1';

    return material;
}