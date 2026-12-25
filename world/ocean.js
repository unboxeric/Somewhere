import * as THREE from 'three';
import { size } from './terrain.js';
import { metresPerUnit } from './scale.js';

export function createOcean(waterDistance, detail, sunPosition) {
    const geometry = new THREE.PlaneGeometry(
        1500,
        1500,
        128,
        128
    );

    const material = new THREE.ShaderMaterial({
        // The shallow part lets the sand show through
        transparent: true,

        uniforms: {
            coast: { value: waterDistance },
            grain: { value: detail },
            sun: { value: sunPosition },
            time: { value: 0 },
            islandSize: { value: size },
            gridSize: { value: waterDistance.image.width },
            reflectionStrength: { value: 0.00 },
            metres: { value: metresPerUnit }
        },

        vertexShader: `
            varying vec3 world;

            void main() {
                world = (
                    modelMatrix * vec4(position, 1.0)
                ).xyz;

                gl_Position = projectionMatrix
                    * viewMatrix
                    * vec4(world, 1.0);
            }
        `,

        fragmentShader: `
            uniform sampler2D coast;
            uniform sampler2D grain;

            uniform vec3 sun;

            uniform float time;
            uniform float islandSize;
            uniform float gridSize;
            uniform float reflectionStrength;
            uniform float metres;

            varying vec3 world;

            float waterNoise(vec2 uv) {
                return texture2D(grain, uv).r - 0.78;
            }

            // Small waves you can see from the beach. Far away, the
            // texture's mipmaps smooth them out without flickering.
            vec2 ripples(vec2 uv, float width) {
                float e = 1.0 / 256.0;

                return vec2(
                    waterNoise(uv + vec2(e, 0.0)) -
                    waterNoise(uv - vec2(e, 0.0)),
                    waterNoise(uv + vec2(0.0, e)) -
                    waterNoise(uv - vec2(0.0, e))
                ) * width;
            }

            void main() {
                vec2 p = world.xz;

                vec3 viewDir = normalize(
                    cameraPosition - world
                );

                float cameraDistance = distance(
                    cameraPosition,
                    world
                );

                float nearDetail = 1.0 - smoothstep(
                    3.0,
                    35.0,
                    cameraDistance
                );

                vec2 uv = p / islandSize + 0.5;

                vec2 coastUV = (
                    uv * (gridSize - 1.0) + 0.5
                ) / gridSize;

                float distanceToLand = texture2D(
                    coast,
                    clamp(coastUV, 0.0, 1.0)
                ).r;

                distanceToLand *=
                    127.5 * islandSize / (gridSize - 1.0);

                float outside = max(
                    abs(uv.x - 0.5),
                    abs(uv.y - 0.5)
                );

                distanceToLand = mix(
                    distanceToLand,
                    30.0,
                    smoothstep(0.49, 0.51, outside)
                );

                // Coral and seabed variation

                float reef = waterNoise(
                    p * 0.038
                );

                float coral = waterNoise(
                    p * 0.19
                );

                float seabed = waterNoise(
                    p * 0.53
                );

                vec2 lagoon = (
                    p - vec2(1.0, -6.0)
                ) / vec2(22.0, 28.0);

                lagoon.x -= lagoon.y * 0.19;

                float radius =
                    length(lagoon) +
                    reef * 0.11 +
                    coral * 0.032;

                float shelf = 1.0 - smoothstep(
                    0.95,
                    1.12,
                    radius
                );

                float shallow = 1.0 - smoothstep(
                    0.05,
                    4.5,
                    distanceToLand * max(
                        0.3,
                        1.0 + reef * 0.8 + coral * 0.45
                    )
                );

                float rim = 1.0 - smoothstep(
                    0.0,
                    0.095,
                    abs(radius - 0.97)
                );

                // Tropical water

                vec3 deepOcean = vec3(
                    0.002,
                    0.027,
                    0.069
                );

                vec3 offshore = vec3(
                    0.003,
                    0.097,
                    0.155
                );

                vec3 lagoonWater = vec3(
                    0.008,
                    0.235,
                    0.265
                );

                vec3 turquoise = vec3(
                    0.038,
                    0.49,
                    0.43
                );

                vec3 sandWater = vec3(
                    0.24,
                    0.59,
                    0.48
                );

                vec3 water = mix(
                    deepOcean,
                    offshore,
                    1.0 - smoothstep(1.0, 1.7, radius)
                );

                water = mix(
                    water,
                    lagoonWater,
                    shelf
                );

                water = mix(
                    water,
                    turquoise,
                    max(shallow, rim * 0.72)
                );

                float coastline = 1.0 - smoothstep(
                    0.02,
                    0.65,
                    distanceToLand
                );

                water = mix(
                    water,
                    sandWater,
                    coastline
                );

                float bottomVariation =
                    reef * 0.55 +
                    coral * 0.32 +
                    seabed * 0.15;

                water *= 1.0 + bottomVariation
                    * max(shallow, shelf);

                // Surface movement

                vec2 driftA = time * vec2(
                    0.008,
                    0.003
                );

                vec2 driftB = time * vec2(
                    -0.004,
                    0.006
                );

                vec2 driftC = time * vec2(
                    0.012,
                    -0.008
                );

                vec2 warp = vec2(
                    reef,
                    coral
                ) * 0.16;

                vec2 ripple = p + warp;

                float waveA = waterNoise(
                    ripple * vec2(0.12, 0.34) + driftA
                );

                float waveB = waterNoise(
                    ripple.yx * vec2(0.27, 0.09) + driftB
                );

                float waveC = waterNoise(
                    ripple * vec2(0.75, 1.25) + driftC
                );

                float waveD = waterNoise(
                    ripple.yx * vec2(1.4, 0.68) - driftA
                );

                float waveStrength = mix(
                    0.055,
                    0.16,
                    nearDetail
                );

                waveStrength *= mix(
                    1.0,
                    0.68,
                    shallow
                );

                vec3 normal = normalize(vec3(
                    (waveA + waveC * 0.35 * nearDetail)
                        * waveStrength,

                    1.0,

                    (waveB + waveD * 0.35 * nearDetail)
                        * waveStrength
                ));

                // Waves measured in metres, for the beach view

                vec2 m = p * metres;

                float closeWater = 1.0 - smoothstep(
                    1.5,
                    9.0,
                    cameraDistance
                );

                float shoreMetres = distanceToLand * metres;

                float calm = mix(
                    0.35,
                    1.0,
                    smoothstep(5.0, 90.0, shoreMetres)
                );

                vec2 smallWaves =
                    ripples(m / 85.0 + time * vec2(0.013, 0.006), 0.95) +
                    ripples(
                        vec2(m.x * 0.8 - m.y * 0.6, m.x * 0.6 + m.y * 0.8)
                            / 31.0 - time * vec2(0.017, 0.022),
                        0.55
                    );

                normal = normalize(normal + vec3(
                    smallWaves.x,
                    0.0,
                    smallWaves.y
                ) * closeWater * calm);

                // Light bends in the waves and moves over the sand
                float glow = waterNoise(m / 41.0 + smallWaves * 0.12
                    + time * 0.01);

                water *= 1.0 + closeWater * shallow * glow * 0.9;

                // Sky reflection

                float facing = clamp(
                    dot(normal, viewDir),
                    0.0,
                    1.0
                );

                float fresnel =
                    0.02 +
                    0.98 * pow(1.0 - facing, 5.0);

                vec3 reflectedView = reflect(
                    -viewDir,
                    normal
                );

                vec3 horizonColour = vec3(
                    0.39,
                    0.58,
                    0.72
                );

                vec3 upperSky = vec3(
                    0.12,
                    0.32,
                    0.58
                );

                vec3 skyReflection = mix(
                    horizonColour,
                    upperSky,
                    smoothstep(
                        0.0,
                        0.85,
                        reflectedView.y
                    )
                );

                water = mix(
                    water,
                    skyReflection,
                    fresnel * 0.72
                );

                // Sun reflection

                vec3 lightDir = normalize(sun);

                float alignment = clamp(
                    dot(
                        reflect(-lightDir, normal),
                        viewDir
                    ),
                    0.0,
                    1.0
                );

                float sharpness = mix(
                    32.0,
                    85.0,
                    nearDetail
                );

                float variance = min(
                    length(dFdx(normal)) +
                    length(dFdy(normal)),
                    1.0
                );

                float filteredSharpness =
                    sharpness / (1.0 + variance * 45.0);

                float highlight = pow(
                    alignment,
                    filteredSharpness
                );

                highlight *= filteredSharpness / sharpness;

                float broadHighlight = pow(
                    alignment,
                    12.0
                ) * 0.055;

                vec3 sunlight = vec3(
                    1.0,
                    0.94,
                    0.82
                );

                water += sunlight * (
                    highlight * 0.55 +
                    broadHighlight
                ) * reflectionStrength;

                // Sun sparkles on the small waves
                float sparkle = pow(alignment, 420.0) * 5.0
                    + pow(alignment, 60.0) * 0.16;

                water += sunlight * min(sparkle, 4.0) * closeWater;

                // Shoreline foam

                float foamNoise = waterNoise(
                    p * 0.85 + driftB
                );

                float beachFoam = 1.0 - smoothstep(
                    0.015,
                    0.14,
                    distanceToLand + foamNoise * 0.045
                );

                float reefFoam =
                    rim *
                    smoothstep(
                        0.08,
                        0.34,
                        waveA + waveB
                    );

                float foam = clamp(
                    beachFoam * 0.46 +
                    reefFoam * 0.28,
                    0.0,
                    0.65
                );

                vec3 foamColour = vec3(
                    0.76,
                    0.85,
                    0.83
                );

                // Waves roll up the beach and leave thin lines of foam
                float rolling = fract(
                    shoreMetres / 13.0 + time * 0.085 +
                    waterNoise(m / 260.0) * 1.6
                );

                float lace = smoothstep(
                    -0.12,
                    0.2,
                    waterNoise(m / 19.0 + smallWaves * 0.05)
                );

                float surf =
                    smoothstep(0.72, 0.97, rolling) *
                    (1.0 - smoothstep(0.97, 1.0, rolling)) *
                    (1.0 - smoothstep(9.0, 34.0, shoreMetres));

                float edge = 1.0 - smoothstep(
                    0.5,
                    4.0 + sin(time * 0.53) * 1.5,
                    shoreMetres
                );

                float beach = clamp(
                    (surf * 0.95 + edge * 0.7) * lace,
                    0.0,
                    0.85
                );

                foam = mix(foam, beach, closeWater);

                water = mix(
                    water,
                    foamColour,
                    foam
                );

                // Ocean horizon

                float haze = smoothstep(
                    40.0,
                    430.0,
                    cameraDistance
                );

                haze = pow(haze, 0.8);

                water = mix(
                    water,
                    vec3(0.74, 0.84, 0.9),
                    haze
                );

                float clear = mix(
                    1.0,
                    smoothstep(-2.0, 9.0, shoreMetres),
                    closeWater
                );

                gl_FragColor = vec4(
                    max(water, vec3(0.0)),
                    max(max(clear, foam), fresnel)
                );

                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });

    const ocean = new THREE.Mesh(
        geometry,
        material
    );

    ocean.rotation.x = -Math.PI / 2;

    return ocean;
}