import * as THREE from 'three';
import { toWorld } from './scale.js';

// Values shared by every plant on the island
export const foliage = {
    time: { value: 0 },

    // Real trees turn into pictures between these distances
    fadeStart: { value: toWorld(70) },
    fadeEnd: { value: toWorld(85) }
};


export const windShader = `
    uniform float foliageTime;

    // Slow gusts travel across the island
    vec2 windAt(vec3 root) {
        float gust = sin(
            foliageTime * 0.55 + root.x * 3.1 + root.z * 2.3
        ) * 0.5 + 0.5;

        float sway = sin(foliageTime * 1.7 + root.x * 47.0 + root.z * 61.0);

        return vec2(0.86, 0.5) * (0.35 + gust * 0.65) * (0.55 + sway * 0.45);
    }
`;


// The same pattern hides the picture exactly where the real tree
// appears, so the swap has no jump and needs no transparency.
export const fadeShader = `
    float fadePattern() {
        return fract(52.9829189 * fract(
            dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))
        ));
    }
`;


// Sunlight that shines through the leaves
export const leafLight = `
    #include <lights_fragment_end>

    // Light bounces between the leaves, so shade is never black
    reflectedLight.indirectDiffuse *=
        1.0 + leafiness * vec3(0.95, 1.0, 0.6);

    #if NUM_DIR_LIGHTS > 0
        vec3 sunSide = directionalLights[0].direction;

        float through = pow(
            saturate(dot(normalize(-vViewPosition), sunSide)),
            3.0
        );

        float wrap = saturate(0.45 - dot(normal, sunSide) * 0.55);

        reflectedLight.directDiffuse +=
            directionalLights[0].color *
            diffuseColor.rgb *
            vec3(1.15, 1.25, 0.45) *
            leafiness *
            (through * 0.16 + wrap * 0.045);
    #endif
`;


export function createFoliageMaterial(options) {
    const { leaves = false, sway = 1, fade = true, ...settings } = options;

    const material = new THREE.MeshLambertMaterial({
        vertexColors: true,
        color: leaves ? 0xffffff : 0xd2c4b4,
        side: leaves ? THREE.DoubleSide : THREE.FrontSide,
        ...settings
    });

    material.onBeforeCompile = (shader) => {
        shader.uniforms.foliageTime = foliage.time;
        shader.uniforms.fadeStart = foliage.fadeStart;
        shader.uniforms.fadeEnd = foliage.fadeEnd;

        shader.vertexShader = `
            varying float vFade;

            uniform float fadeStart;
            uniform float fadeEnd;

            ${windShader}
        ` + shader.vertexShader;

        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>

            vFade = 1.0;

            #ifdef USE_INSTANCING
                vec3 root = instanceMatrix[3].xyz;

                mat3 turn = mat3(instanceMatrix);
                float size = length(turn[0]);

                float metres = max(position.y, 0.0);

                vec2 wind = windAt(root) *
                    metres * metres * ${(0.0035 * sway).toFixed(5)};

                ${leaves ? `
                    float flutter = sin(
                        foliageTime * 4.3 +
                        position.x * 7.0 + position.z * 9.0
                    );

                    wind += flutter * ${(0.012 * sway).toFixed(5)};
                ` : ''}

                transformed +=
                    transpose(turn) * vec3(wind.x, 0.0, wind.y) / size;

                vFade = 1.0 - smoothstep(
                    fadeStart, fadeEnd, distance(cameraPosition, root)
                );
            #endif
            `
        );

        shader.fragmentShader = `
            varying float vFade;
            const float leafiness = ${leaves ? '1.0' : '0.0'};

            ${fadeShader}
        ` + shader.fragmentShader;

        if (fade) {
            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <map_fragment>',
                `
                if (fadePattern() >= vFade) discard;
                #include <map_fragment>
                `
            );
        }

        if (leaves) {
            // Both sides of a leaf use the soft shape of the whole crown
            shader.fragmentShader = shader.fragmentShader
                .replace(
                    '#include <normal_fragment_begin>',
                    `
                    vec3 normal = normalize(vNormal);
                    vec3 nonPerturbedNormal = normal;
                    `
                )
                .replace('#include <lights_fragment_end>', leafLight);
        }
    };

    material.customProgramCacheKey = () =>
        `foliage-${leaves}-${sway}-${fade}`;

    return material;
}


// Give every tree a slightly different green
export function tintTree(tree, color) {
    return color.setRGB(
        tree.brightness * (0.7 + tree.warmth * 0.34),
        tree.brightness * (1.02 + tree.warmth * 0.06),
        tree.brightness * (0.98 - tree.warmth * 0.2)
    );
}