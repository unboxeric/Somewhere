import * as THREE from 'three';
import { metresPerUnit } from './scale.js';

const resolution = 512;
const { lerp, clamp } = THREE.MathUtils;

const loader = new THREE.TextureLoader();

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

async function loadMaterial(name) {
    const folder = `/textures/${name}`;

    const [diffuse, normal, arm] = await Promise.all([
        loader.loadAsync(`${folder}/diffuse.jpg`),
        loader.loadAsync(`${folder}/normal.jpg`),
        loader.loadAsync(`${folder}/arm.jpg`)
    ]);

    diffuse.colorSpace = THREE.SRGBColorSpace;

    normal.colorSpace = THREE.NoColorSpace;
    arm.colorSpace = THREE.NoColorSpace;

    for (const texture of [diffuse, normal, arm]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;

        texture.anisotropy = 4;

        texture.generateMipmaps = true;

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

        shader.uniforms.metresPerUnit = {
            value: metresPerUnit
        };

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

            uniform float metresPerUnit;

            varying vec3 terrainPosition;
            varying vec3 terrainNormal;
            varying vec4 blend;

            vec3 triplanar(
                sampler2D tex,
                vec3 p,
                vec3 weights
            ) {
                vec3 x = texture2D(tex, p.zy).rgb;
                vec3 y = texture2D(tex, p.xz).rgb;
                vec3 z = texture2D(tex, p.xy).rgb;

                return x * weights.x
                     + y * weights.y
                     + z * weights.z;
            }

            vec3 rockNormals(
                vec3 p,
                vec3 weights
            ) {
                vec2 x = texture2D(
                    rockNormal,
                    p.zy
                ).rg * 2.0 - 1.0;

                vec2 y = texture2D(
                    rockNormal,
                    p.xz
                ).rg * 2.0 - 1.0;

                vec2 z = texture2D(
                    rockNormal,
                    p.xy
                ).rg * 2.0 - 1.0;

                return
                    vec3(0.0, x.y, x.x) * weights.x +
                    vec3(y.x, 0.0, y.y) * weights.y +
                    vec3(z.x, z.y, 0.0) * weights.z;
            }

            float terrainHash(vec2 p) {
                vec3 p3 = fract(
                    vec3(p.xyx) * 0.1031
                );

                p3 += dot(p3, p3.yzx + 33.33);

                return fract(
                    (p3.x + p3.y) * p3.z
                );
            }

            float terrainNoise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);

                f = f * f * (3.0 - 2.0 * f);

                float a = terrainHash(i);
                float b = terrainHash(i + vec2(1.0, 0.0));
                float c = terrainHash(i + vec2(0.0, 1.0));
                float d = terrainHash(i + vec2(1.0, 1.0));

                return mix(
                    mix(a, b, f.x),
                    mix(c, d, f.x),
                    f.y
                );
            }

        ` + shader.fragmentShader;

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
            vec3 p = terrainPosition;
            vec3 metres = p * metresPerUnit;

            vec3 surface = normalize(terrainNormal);

            float cameraDistance = length(vViewPosition);

            float closeDetail =
                1.0 - smoothstep(
                    0.12,
                    1.3,
                    cameraDistance
                );

            vec3 weights = pow(
                abs(surface),
                vec3(5.0)
            );

            weights /= max(
                weights.x + weights.y + weights.z,
                0.001
            );

            vec4 mixAmount = max(
                blend,
                vec4(0.0)
            );

            if (dot(mixAmount, vec4(1.0)) < 0.001) {
                mixAmount = vec4(1.0, 0.0, 0.0, 0.0);
            }

            mixAmount /= dot(
                mixAmount,
                vec4(1.0)
            );

            // Break up large areas of uniform colour
            float broadNoise = terrainNoise(
                metres.xz / 420.0
            );

            float mediumNoise = terrainNoise(
                metres.xz / 115.0
            );

            float variation =
                broadNoise * 0.65 +
                mediumNoise * 0.35;

            // Expose more rock on steep mountain faces
            float slope = 1.0 - clamp(
                surface.y,
                0.0,
                1.0
            );

            float cliff = smoothstep(
                0.28,
                0.67,
                slope + (mediumNoise - 0.5) * 0.12
            );

            cliff *= smoothstep(
                0.12,
                0.8,
                p.y
            );

            mixAmount = mix(
                mixAmount,
                vec4(0.0, 1.0, 0.0, 0.0),
                cliff * 0.85
            );

            // Large-scale surfaces
            vec2 grassUV = metres.xz / 94.0;
            vec2 sandUV = metres.xz / 78.0;
            vec2 forestUV = metres.xz / 117.0;

            vec3 rockUV = metres / 168.0;

            // Close-up surfaces
            vec2 grassFineUV = metres.xz / 4.0;
            vec2 sandFineUV = metres.xz / 3.0;
            vec2 forestFineUV = metres.xz / 5.0;

            vec3 rockFineUV = metres / 8.0;

            vec3 grassColour = texture2D(
                grassMap,
                grassUV
            ).rgb;

            vec3 sandColour = texture2D(
                sandMap,
                sandUV
            ).rgb;

            vec3 forestColour = texture2D(
                forestMap,
                forestUV
            ).rgb;

            vec3 rockColour = triplanar(
                rockMap,
                rockUV,
                weights
            );

            // Blend in the smaller surface details
            grassColour = mix(
                grassColour,
                texture2D(grassMap, grassFineUV).rgb,
                closeDetail * 0.72
            );

            sandColour = mix(
                sandColour,
                texture2D(sandMap, sandFineUV).rgb,
                closeDetail * 0.78
            );

            forestColour = mix(
                forestColour,
                texture2D(forestMap, forestFineUV).rgb,
                closeDetail * 0.72
            );

            rockColour = mix(
                rockColour,
                triplanar(rockMap, rockFineUV, weights),
                closeDetail * 0.62
            );

            // Tropical vegetation
            grassColour *= vec3(0.86, 1.03, 0.82);

            grassColour *= mix(
                0.82,
                1.15,
                variation
            );

            forestColour *= vec3(0.72, 0.88, 0.70);

            forestColour *= mix(
                0.78,
                1.08,
                mediumNoise
            );

            // Pale coral sand
            float sandGrain = dot(
                sandColour,
                vec3(0.2126, 0.7152, 0.0722)
            );

            sandColour = vec3(0.78, 0.66, 0.48) * clamp(
                0.55 + sandGrain * 1.9,
                0.6,
                1.25
            );

            // Only the water's edge is wet
            float wetSand =
                1.0 - smoothstep(
                    0.0004,
                    0.0022,
                    p.y
                );

            sandColour *= mix(
                1.0,
                0.68,
                wetSand
            );

            // Weathered volcanic rock
            float rockLuminance = dot(
                rockColour,
                vec3(0.2126, 0.7152, 0.0722)
            );

            rockColour = mix(
                rockColour,
                vec3(rockLuminance),
                0.38
            );

            rockColour *= vec3(0.78, 0.79, 0.78);

            float weathering = terrainNoise(
                metres.xz / 65.0 +
                metres.y * 0.002
            );

            rockColour *= mix(
                0.74,
                1.15,
                weathering
            );

            // From far away, low plants turn the soil green
            float distantGreen = smoothstep(
                0.1,
                0.9,
                cameraDistance
            );

            vec3 lowPlants = mix(
                vec3(0.032, 0.058, 0.014),
                vec3(0.075, 0.105, 0.026),
                mediumNoise
            );

            grassColour = mix(
                grassColour,
                lowPlants * 1.25,
                distantGreen * 0.72
            );

            forestColour = mix(
                forestColour,
                lowPlants * 0.8,
                distantGreen * 0.8
            );

            // Grass and leaves up close
            float nearGreen = 1.0 - distantGreen;

            grassColour *= mix(
                vec3(1.0),
                vec3(0.42, 0.56, 0.26),
                nearGreen
            );

            forestColour *= mix(
                vec3(1.0),
                vec3(0.72, 0.8, 0.5),
                nearGreen
            );

            vec3 ground =
                grassColour * mixAmount.x +
                rockColour * mixAmount.y +
                sandColour * mixAmount.z +
                forestColour * mixAmount.w;

            diffuseColor.rgb *= ground;

            // Roughness and ambient occlusion. Grass, sand and forest
            // share one picture, because a surface can only use 16.
            vec3 arm =
                texture2D(grassARM, grassUV).rgb
                    * mixAmount.x +

                triplanar(rockARM, rockUV, weights)
                    * mixAmount.y +

                texture2D(grassARM, sandUV).rgb
                    * mixAmount.z +

                texture2D(grassARM, forestUV).rgb
                    * mixAmount.w;

            float terrainAO = mix(
                1.0,
                arm.r,
                0.8
            );
            `
        );

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>',
            `
            float roughnessFactor = clamp(
                arm.g,
                0.42,
                1.0
            );

            roughnessFactor = mix(
                roughnessFactor,
                0.35,
                wetSand * mixAmount.z
            );
            `
        );

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <normal_fragment_maps>',
            `
            vec2 grassN = texture2D(
                grassNormal,
                grassFineUV
            ).rg * 2.0 - 1.0;

            vec2 sandN = texture2D(
                sandNormal,
                sandFineUV
            ).rg * 2.0 - 1.0;

            vec2 forestN = texture2D(
                forestNormal,
                forestFineUV
            ).rg * 2.0 - 1.0;

            vec3 broadRock = rockNormals(
                rockUV,
                weights
            );

            vec3 fineRock = rockNormals(
                rockFineUV,
                weights
            );

            vec3 rockDetail =
                broadRock * 0.65 +
                fineRock * closeDetail * 0.85;

            vec3 groundDetail =
                vec3(grassN.x, 0.0, grassN.y)
                    * mixAmount.x * 0.55 +

                vec3(sandN.x, 0.0, sandN.y)
                    * mixAmount.z * 0.38 +

                vec3(forestN.x, 0.0, forestN.y)
                    * mixAmount.w * 0.68;

            vec3 detail =
                groundDetail * closeDetail +
                rockDetail * mixAmount.y;

            detail -= surface * dot(
                surface,
                detail
            );

            vec3 viewDetail = mat3(viewMatrix) * detail;

            normal = normalize(
                normal + viewDetail
            );
            `
        );

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <aomap_fragment>',
            `
            reflectedLight.indirectDiffuse *= terrainAO;
            `
        );
    };

    material.customProgramCacheKey = () => 'island-terrain-v3';

    return material;
}