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
    const [grass, rock, sand] = await Promise.all([
        loadMaterial('grass'),
        loadMaterial('rock'),
        loadMaterial('sand')
    ]);
    const material = new THREE.MeshStandardMaterial({
        roughness: 1,
        metalness: 0
    });
    material.onBeforeCompile = (shader) => {
        const surfaces = { grass, rock, sand };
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
            attribute vec4 terrainKind;
            varying vec3 terrainPosition;
            varying vec3 terrainNormal;
            varying vec4 blend;
            varying vec4 kind;
        ` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            terrainPosition = position;
            terrainNormal = normal;
            blend = terrainBlend;
            kind = terrainKind;
            `
        );
        shader.fragmentShader = `
            uniform sampler2D grassMap;
            uniform sampler2D rockMap;
            uniform sampler2D sandMap;
            uniform sampler2D grassNormal;
            uniform sampler2D rockNormal;
            uniform sampler2D sandNormal;
            uniform sampler2D grassARM;
            uniform sampler2D rockARM;
            uniform sampler2D sandARM;
            uniform float metresPerUnit;
            varying vec3 terrainPosition;
            varying vec3 terrainNormal;
            varying vec4 blend;
            varying vec4 kind;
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

            // Loose stones: a tint for each one, and how close its edge is
            vec4 stones(vec2 p) {
                vec2 cell = floor(p);
                vec2 f = fract(p);
                float first = 9.0;
                float second = 9.0;
                vec2 nearest = vec2(0.0);
                vec2 tilt = vec2(0.0);
                for (int j = -1; j <= 1; j++) {
                    for (int i = -1; i <= 1; i++) {
                        vec2 c = vec2(float(i), float(j));
                        vec2 middle = c + 0.5 + 0.42 * (vec2(
                            terrainHash(cell + c),
                            terrainHash(cell + c + 57.3)
                        ) * 2.0 - 1.0);
                        float away = length(middle - f);
                        if (away < first) {
                            second = first;
                            first = away;
                            nearest = cell + c;
                            tilt = f - middle;
                        } else if (away < second) {
                            second = away;
                        }
                    }
                }
                return vec4(
                    terrainHash(nearest + 11.7), second - first, tilt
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
                0.42,
                0.64,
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

            // Rocky land ends in patches and tongues, not in a soft fade
            vec4 land = max(kind, vec4(0.0)) * (1.0 - cliff);
            float ragged = (terrainNoise(metres.xz / 14.0) - 0.5) * 0.5
                + (terrainNoise(metres.xz / 3.2) - 0.5) * 0.35;
            land = smoothstep(
                vec4(0.36), vec4(0.62), land + ragged * step(0.02, land)
            );

            // Only a thin line of dark rock lies between the trees and the sea
            float tideRocks = 1.0 - smoothstep(0.003, 0.0065, p.y
                + (terrainNoise(metres.xz / 6.0) - 0.5) * 0.004);
            land.xw *= tideRocks;
            float rocky = min(dot(land, vec4(1.0)), 1.0);
            land /= max(dot(land, vec4(1.0)), 1.0);
            float plain = max(
                1.0 - smoothstep(0.02, 0.2, dot(kind.yz, vec2(1.0))), cliff
            );
            mixAmount = mix(
                mix(mixAmount, vec4(0.45, 0.0, 0.1, 0.45), 1.0 - plain),
                vec4(0.0, 1.0, 0.0, 0.0),
                rocky
            );

            // The beach stays a beach beside the lava
            float byTheSea = (1.0 - plain) * (1.0 - rocky)
                * (1.0 - smoothstep(0.012, 0.02, p.y));
            mixAmount = mix(mixAmount, vec4(0.0, 0.0, 1.0, 0.0), byTheSea);

            // Large-scale surfaces
            vec2 grassUV = metres.xz / 94.0;
            vec2 sandUV = metres.xz / 78.0;
            vec2 forestUV = metres.xz / 117.0;
            vec3 rockUV = metres / 168.0;

            // Close-up surfaces
            vec2 grassFineUV = metres.xz / 4.0;
            vec2 sandFineUV = metres.xz / 3.0;
            vec2 forestFineUV = metres.zx / 2.7;
            vec3 rockFineUV = metres / 8.0;
            vec3 grassColour = texture2D(
                grassMap,
                grassUV
            ).rgb;
            vec3 sandColour = texture2D(
                sandMap,
                sandUV
            ).rgb;

            // Fallen leaves, from the grass photo at another size
            vec3 forestColour = texture2D(
                grassMap,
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
                texture2D(grassMap, forestFineUV).rgb,
                closeDetail * 0.9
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
            forestColour *= vec3(0.95, 0.92, 0.74);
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
            sandColour = vec3(0.84, 0.69, 0.48) * clamp(
                0.55 + sandGrain * 1.9,
                0.6,
                1.25
            );

            // Dunes and old footprints: soft light and dark patches
            sandColour *= 0.86 + mediumNoise * 0.16
                + (terrainNoise(metres.xz / 7.0) - 0.5) * 0.12
                + (terrainNoise(metres.xz / 1.3) - 0.5) * 0.1 * closeDetail;

            // The sea reaches further up in some places
            float tideLine = p.y
                + (terrainNoise(metres.xz / 19.0) - 0.5) * 0.0016
                + (terrainNoise(metres.xz / 4.0) - 0.5) * 0.0004;
            float wetSand = 1.0 - smoothstep(0.0006, 0.0021, tideLine);
            sandColour *= mix(vec3(1.0), vec3(0.6, 0.55, 0.5), wetSand);

            // Seaweed, shells and coral pieces left behind by the last tide
            float line = 1.0 - smoothstep(
                0.0, 0.00055, abs(tideLine - 0.0031)
            );
            float pieces = smoothstep(
                0.62, 0.8,
                terrainNoise(metres.xz * 3.1) * 0.6 +
                terrainNoise(metres.zx * 9.0) * 0.5
            );
            float shells = step(0.955, terrainHash(floor(metres.xz * 22.0)));
            sandColour = mix(
                sandColour,
                mix(vec3(0.10, 0.075, 0.04), vec3(0.85, 0.8, 0.72), shells),
                line * max(pieces * 0.8, shells * 0.7)
                    * (1.0 - smoothstep(0.1, 0.5, cameraDistance))
            );
            sandColour *= 1.0 - line * 0.1;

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

            // Old lava lies in layers, a little bent and uneven
            float bend = terrainNoise(metres.xz / 90.0) * 26.0
                + terrainNoise(metres.xz / 23.0) * 7.0;
            float layer = terrainNoise(vec2((metres.y + bend) / 11.0, 3.0));
            float thin = terrainNoise(vec2((metres.y + bend) / 2.6, 9.0));
            rockColour *= 0.72 + layer * 0.42 + thin * 0.16;

            // Rain leaves dark streaks that run straight down the cliff
            float streakX = terrainNoise(vec2(metres.z / 6.5, metres.y / 95.0))
                * 0.6 + terrainNoise(vec2(metres.z / 2.1, metres.y / 40.0)) * 0.4;
            float streakZ = terrainNoise(vec2(metres.x / 6.5, metres.y / 95.0))
                * 0.6 + terrainNoise(vec2(metres.x / 2.1, metres.y / 40.0)) * 0.4;
            float streak = mix(
                streakZ,
                streakX,
                weights.x / max(weights.x + weights.z, 0.001)
            );
            float steep = smoothstep(0.35, 0.75, slope);
            rockColour *= mix(
                vec3(1.0),
                vec3(0.44, 0.43, 0.42),
                smoothstep(0.5, 0.72, streak) * steep
            );

            // Warm rust in some places, instead of flat grey
            rockColour *= mix(
                vec3(1.0, 0.97, 0.92),
                vec3(1.1, 0.98, 0.86),
                smoothstep(0.45, 0.8, terrainNoise(metres.xz / 140.0 + 4.0))
            );

            // Buttresses, gullies and cracks that run down the mountain
            float mountain = steep * smoothstep(0.15, 0.5, p.y)
                * (1.0 - rocky);
            float relief = 0.5;

            // How high the small bumps are, in metres
            float bump = 0.0;
            if (mountain > 0.01) {
                float side = weights.x > weights.z ? metres.z : metres.x;
                float tall = metres.y;
                float wander = terrainNoise(vec2(side / 60.0, tall / 45.0));
                float wide = abs(terrainNoise(vec2(
                    side / 34.0 + wander * 1.3, tall / 190.0
                )) * 2.0 - 1.0);
                float middle = abs(terrainNoise(vec2(
                    side / 11.0 + wander * 2.4, tall / 58.0 + 5.0
                )) * 2.0 - 1.0);
                float crack = abs(terrainNoise(vec2(
                    side / 3.4 + wander * 5.0, tall / 17.0 + 11.0
                )) * 2.0 - 1.0);
                float block = terrainNoise(vec2(
                    side / 5.0, (tall + bend) / 3.6
                ));
                float fine = 1.0 - smoothstep(1.0, 7.0, cameraDistance);
                relief = wide * 0.5 + middle * 0.3
                    + (crack * 0.12 + block * 0.14) * fine
                    + (layer * 0.16 + thin * 0.07);
                rockColour *= mix(
                    vec3(1.0),
                    mix(vec3(0.3, 0.31, 0.33), vec3(1.15, 1.13, 1.08),
                        smoothstep(0.12, 0.72, relief)),
                    mountain
                );
                rockColour *= 1.0 - mountain * fine * 0.55
                    * (1.0 - smoothstep(0.0, 0.14, crack));

                // Broken rock leaves pale fresh scars
                rockColour = mix(
                    rockColour, vec3(0.25, 0.215, 0.17) * (0.5 + relief),
                    mountain * 0.5 * smoothstep(0.7, 0.82, terrainNoise(
                        vec2(side / 41.0 + 3.0, tall / 63.0)
                    ))
                );
            }

            // Moss and small plants grow on every ledge that holds water
            float ledge = 1.0 - smoothstep(
                0.18,
                0.6,
                slope - (layer - 0.5) * 0.35 - (mediumNoise - 0.5) * 0.3
            );
            float moss = max(ledge, smoothstep(0.62, 0.8, thin * 0.5 + weathering * 0.6) * 0.45);
            rockColour = mix(
                rockColour,
                mix(
                    vec3(0.045, 0.062, 0.018),
                    vec3(0.095, 0.115, 0.035),
                    terrainNoise(metres.xz / 3.0)
                ),
                moss * 0.8
            );

            // Bushes hold on to ledges and wet gullies
            vec2 bushTilt = vec2(0.0);
            if (mountain > 0.01) {
                float side = weights.x > weights.z ? metres.z : metres.x;
                vec2 leafy = vec2(side, metres.y * 1.25);
                leafy += vec2(
                    terrainNoise(leafy / 1.3), terrainNoise(leafy.yx / 1.3 + 5.0)
                ) * 2.4 + terrainNoise(leafy * 2.3) * 0.5;
                vec4 bush = stones(leafy / 5.2);
                float lush = 0.2 * (1.0 - smoothstep(0.55, 0.85, slope));
                float grows = smoothstep(0.46 - lush, 0.62 - lush,
                    terrainNoise(vec2(side / 27.0, (metres.y + bend) / 12.0))
                        * 0.62
                    + (1.0 - relief) * 0.34 + ledge * 0.25);
                grows *= smoothstep(0.05, 0.3, bush.y) * step(0.25, bush.x)
                    * mountain;
                rockColour = mix(
                    rockColour,
                    mix(vec3(0.02, 0.045, 0.009), vec3(0.08, 0.125, 0.024),
                        bush.x * 0.4 + 0.6 * smoothstep(-0.4, 0.5, bush.w))
                        * (0.6 + terrainNoise(metres.xy + metres.zy) * 0.7),
                    grows * 0.92
                );
                bushTilt = bush.zw * grows * 0.35;
                relief = mix(relief, 0.5, grows);
                bump = relief * 11.0 * mountain;
            }

            // Four special kinds of rocky land
            vec2 stoneTilt = vec2(0.0);
            float stoneShine = 0.0;
            if (rocky > 0.01) {
                vec3 basic = rockColour;
                float grain = clamp(rockLuminance * 3.2, 0.45, 1.7);
                float close = 1.0 - smoothstep(0.05, 0.5, cameraDistance);
                vec2 bent = metres.xz + 1.1 * vec2(
                    terrainNoise(metres.xz / 1.7),
                    terrainNoise(metres.zx / 1.7 + 9.0)
                );
                vec4 big = stones(bent / 2.9);
                vec4 small = stones(metres.zx / 0.62);
                float gaps = mix(
                    smoothstep(0.0, 0.16, big.y), 0.8,
                    max(
                        smoothstep(0.4, 3.0, cameraDistance),
                        smoothstep(0.35, 0.65, terrainNoise(metres.xz / 7.5))
                    )
                );
                float smallGaps = smoothstep(0.0, 0.2, small.y);

                // Sharp folds and cracks, from two metres down to a hand
                float folds = abs(terrainNoise(bent / 2.6) * 2.0 - 1.0);
                float sharp = abs(terrainNoise(bent.yx / 0.8 + 3.0) * 2.0 - 1.0);
                float tiny = abs(terrainNoise(metres.xz / 0.21) * 2.0 - 1.0);
                float rough = folds * 0.55 + sharp * 0.3 * (0.3 + close * 0.7)
                    + tiny * 0.15 * close;
                float cracks = smoothstep(0.02, 0.2, folds)
                    * mix(1.0, smoothstep(0.0, 0.22, sharp), close * 0.7);
                bump += rough * (land.x + land.w * 0.7 + land.y * 0.5
                    + land.z * 0.25) * 0.75 * (1.0 - smoothstep(
                        0.3, 2.0, cameraDistance
                    ));

                // Lava: nearly black, full of cracks, and wet by the waves
                float holes = smoothstep(
                    0.6, 0.78, terrainNoise(metres.xz * 5.0)
                ) * close;
                float splash = 1.0 - smoothstep(
                    0.0005, 0.003,
                    p.y + (terrainNoise(metres.xz / 5.0) - 0.5) * 0.003
                );
                vec3 lava = mix(
                    vec3(0.062, 0.053, 0.046),
                    vec3(0.15, 0.122, 0.098),
                    mediumNoise * 0.5 + big.x * 0.5
                ) * grain;
                lava *= (0.3 + cracks * 0.5 + rough * 0.7)
                    * (1.0 - holes * 0.5);
                lava = mix(lava, vec3(0.03, 0.045, 0.018), splash * 0.45
                    * smoothstep(0.4, 0.7, terrainNoise(metres.xz / 2.0)));
                lava *= mix(1.0, 0.6, splash);

                // Scree: grey and brown stones with dark gaps between
                vec3 scree = mix(
                    vec3(0.17, 0.142, 0.108),
                    vec3(0.36, 0.295, 0.215),
                    mix(big.x, small.x, 0.55)
                ) * grain * (0.35 + gaps * 0.65);
                scree *= mix(1.0, 0.4 + smallGaps * 0.6, close);
                scree = mix(scree, vec3(0.06, 0.08, 0.022), 0.5
                    * smoothstep(0.55, 0.75, terrainNoise(metres.xz / 6.0)));

                // Red soil: iron in the old lava rusts, and rain cuts it
                float rills = terrainNoise(vec2(
                    dot(metres.xz, normalize(
                        vec2(-surface.z, surface.x) + vec2(0.001)
                    )) / 1.9,
                    p.y * metresPerUnit / 14.0
                ));
                vec3 red = mix(
                    vec3(0.12, 0.075, 0.038),
                    vec3(0.21, 0.145, 0.075),
                    variation * 0.6 + terrainNoise(metres.xz / 2.4) * 0.4
                ) * (0.6 + grain * 0.4);
                red *= 0.7 + 0.42 * smoothstep(0.2, 0.55, rills);
                red = mix(red, red * 0.6 + 0.05, smoothstep(0.86, 0.9, small.x)
                    * smallGaps * close);

                // Old coral: pale and sharp, and grey where it is dry
                float pits = terrainNoise(metres.xz * 3.4) * 0.6
                    + terrainNoise(metres.zx * 8.0) * 0.4;
                vec3 coral = mix(
                    vec3(0.2, 0.19, 0.17),
                    vec3(0.56, 0.5, 0.4),
                    smoothstep(0.25, 0.75, terrainNoise(metres.xz / 4.5) * 0.6
                        + big.x * 0.4)
                ) * (0.6 + grain * 0.4);
                coral *= mix(1.0, 0.45 + smoothstep(0.3, 0.6, pits) * 0.7, close);
                coral *= 0.35 + cracks * 0.45 + rough * 0.45;
                rockColour = basic * (1.0 - dot(land, vec4(1.0)))
                    + lava * land.x + scree * land.y
                    + red * land.z + coral * land.w;
                stoneTilt = (big.zw * gaps * 0.9 * (1.0 - close * 0.5)
                    + vec2(small.w, small.z) * smallGaps * close)
                    * (land.y + land.x * 0.6 + land.w * 0.5);
                stoneShine = splash * land.x;
            }

            // From far away, low plants turn the soil green
            // Close up, the real grass and plants stand in front of it
            float distantGreen = smoothstep(
                0.02,
                0.16,
                cameraDistance
            );
            vec3 lowPlants = mix(
                vec3(0.032, 0.062, 0.014),
                vec3(0.075, 0.112, 0.026),
                mediumNoise
            );

            // Light and dark spots, like leaves with gaps between them
            float leafSpots = terrainNoise(metres.xz * 1.7)
                * terrainNoise(metres.zx * 0.6 + 7.0);
            lowPlants *= mix(
                0.45 + leafSpots * 2.2,
                1.0,
                smoothstep(0.15, 1.0, cameraDistance)
            );
            grassColour = mix(
                grassColour,
                lowPlants * 1.25,
                distantGreen * 0.8
            );
            forestColour = mix(
                forestColour,
                lowPlants * 0.8,
                distantGreen * 0.88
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

            // Roughness and ambient occlusion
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
            roughnessFactor = mix(roughnessFactor, 0.55, stoneShine);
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
                grassNormal,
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
                    * mixAmount.z * 0.6 +
                vec3(forestN.x, 0.0, forestN.y)
                    * mixAmount.w * 0.68;
            vec3 detail =
                groundDetail * closeDetail +
                rockDetail * mixAmount.y +
                vec3(stoneTilt.x, 0.0, stoneTilt.y) * mixAmount.y;

            // The light must follow the gullies and the round bushes
            detail += (
                (weights.x > weights.z
                    ? vec3(0.0, bushTilt.y, bushTilt.x)
                    : vec3(bushTilt.x, bushTilt.y, 0.0)) * 1.3
            ) * mixAmount.y;
            detail -= surface * dot(
                surface,
                detail
            );
            vec3 viewDetail = mat3(viewMatrix) * detail;
            normal = normalize(
                normal + viewDetail
            );
            if (bump > 0.0) {
                vec3 alongX = dFdx(-vViewPosition);
                vec3 alongY = dFdy(-vViewPosition);
                vec3 sideX = cross(alongY, normal);
                vec3 sideY = cross(normal, alongX);
                float area = dot(alongX, sideX);
                vec3 lean = sign(area) / metresPerUnit
                    * (dFdx(bump) * sideX + dFdy(bump) * sideY);
                normal = normalize(
                    max(abs(area), 1e-12) * normal - clamp(
                        lean, -abs(area) * 1.4, abs(area) * 1.4
                    )
                );
            }
            `
        );
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <aomap_fragment>',
            `
            reflectedLight.indirectDiffuse *= terrainAO;

            // Soil and plants must not mirror the blue sky like plastic
            float shine = mix(
                1.0,
                0.06,
                clamp(mixAmount.x + mixAmount.w, 0.0, 1.0)
            ) * mix(1.0, 0.35, mixAmount.z * (1.0 - wetSand));
            reflectedLight.indirectSpecular *= shine * terrainAO;
            reflectedLight.directSpecular *= shine;
            `
        );
    };
    material.customProgramCacheKey = () => 'island-terrain-v10';
    return material;
}