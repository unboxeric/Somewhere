import * as THREE from 'three';
import { size } from './terrain.js';
import { metresPerUnit } from './scale.js';
import { createWaveTexture, createFoamTexture } from './waves.js';

function createRings() {
    const rings = 240;
    const sides = 256;
    const nearest = 0.002;
    const furthest = 1300;
    const positions = [];
    const indices = [];
    for (let ring = 0; ring <= rings; ring++) {
        const radius = ring === 0
            ? 0
            : nearest * Math.pow(furthest / nearest, ring / rings);
        for (let side = 0; side < sides; side++) {
            const angle = side / sides * Math.PI * 2;
            positions.push(
                Math.cos(angle) * radius,
                0,
                Math.sin(angle) * radius
            );
            if (ring === rings) continue;
            const next = (side + 1) % sides;
            const a = ring * sides + side;
            const b = ring * sides + next;
            const c = a + sides;
            const d = b + sides;
            indices.push(a, b, c, b, d, c);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3)
    );
    geometry.setIndex(indices);
    return geometry;
}

function createSkyCamera(sky, renderer) {
    const target = new THREE.WebGLCubeRenderTarget(256, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter
    });
    const camera = new THREE.CubeCamera(0.1, 1400, target);
    const scene = new THREE.Scene();
    const disc = sky.material.uniforms.showSunDisc;

    function photograph() {
        const parent = sky.parent;
        disc.value = 0;
        scene.add(sky);
        camera.update(renderer, scene);
        disc.value = 1;
        if (parent) parent.add(sky);
    }
    photograph();
    return { texture: target.texture, photograph };
}

const waterShape = `
    uniform sampler2D coast;
    uniform sampler2D grain;
    uniform sampler2D lagoon;
    uniform float time;
    uniform float islandSize;
    uniform float gridSize;
    uniform float metres;
    float grainNoise(vec2 uv) {
        return texture2D(grain, uv).r - 0.78;
    }
    float shoreDistance(vec2 p) {
        vec2 uv = p / islandSize + 0.5;
        vec2 coastUV = (uv * (gridSize - 1.0) + 0.5) / gridSize;
        float steps = texture2D(
            coast,
            clamp(coastUV, 0.0, 1.0)
        ).r * 127.5;
        float outside = max(abs(uv.x - 0.5), abs(uv.y - 0.5));
        steps = mix(
            steps,
            127.5,
            smoothstep(0.47, 0.5, outside)
        );
        return steps * islandSize / (gridSize - 1.0) * metres;
    }

    // Real Bora Bora from space. Red: depth, green: coral, blue: reef line
    vec3 lagoonMap(vec2 p) {
        vec2 wobble = vec2(
            grainNoise(p * 1.7),
            grainNoise(p.yx * 1.9 + 0.3)
        ) * 0.09;
        return texture2D(lagoon, (p + wobble) / islandSize + 0.5).rgb;
    }

    // Metres past the reef: minus is lagoon, plus is open sea
    float pastReef(vec3 map) {
        return (map.b - 0.5) * 1200.0;
    }
    float swellStrength(float past, float shore) {
        return mix(0.1, 1.0, smoothstep(-60.0, 350.0, past))
            * smoothstep(4.0, 90.0, shore);
    }
    vec3 swell(
        vec2 m,
        vec2 direction,
        float wavelength,
        float height,
        float footprint
    ) {
        float k = 6.28318 / wavelength;
        float phase = dot(m, direction) * k - time * sqrt(9.81 * k);
        height *= 1.0 - smoothstep(0.15, 0.45, footprint / wavelength);
        float crest = exp(sin(phase) - 1.0);
        return vec3(
            crest * height,
            direction * crest * cos(phase) * k * height
        );
    }
    vec3 openWaves(vec2 m, float footprint) {
        return
            swell(m, vec2(0.80, 0.60), 71.0, 1.30, footprint) +
            swell(m, vec2(0.96, 0.28), 43.0, 0.80, footprint) +
            swell(m, vec2(0.45, 0.89), 27.0, 0.50, footprint) +
            swell(m, vec2(0.99, -0.12), 16.0, 0.28, footprint) +
            swell(m, vec2(0.62, 0.78), 9.0, 0.15, footprint);
    }
    vec2 beachWave(vec2 m, float shore) {
        float bend = grainNoise(m / 420.0) * 3.0;
        float place = fract(shore / 17.0 + time * 0.11 + bend);
        float shape =
            smoothstep(0.0, 0.16, place) *
            (1.0 - smoothstep(0.16, 0.8, place));
        float size =
            smoothstep(0.5, 9.0, shore) *
            (1.0 - smoothstep(16.0, 48.0, shore));
        return vec2(shape * size * 0.24, place);
    }
    float tide(vec2 m) {
        return sin(time * 0.69 + grainNoise(m / 420.0) * 18.0) * 0.045;
    }
`;

export function createOcean(waterDistance, detail, sky, renderer) {
    const lagoon = new THREE.TextureLoader().load('/terrain/lagoon.png');
    lagoon.flipY = false;
    lagoon.anisotropy = 8;
    const skyCamera = createSkyCamera(sky.sky, renderer);
    const material = new THREE.ShaderMaterial({
        transparent: true,

        blending: THREE.CustomBlending,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        uniforms: {
            coast: { value: waterDistance },
            grain: { value: detail },
            lagoon: { value: lagoon },
            waves: { value: createWaveTexture() },
            foamMap: { value: createFoamTexture() },
            skyMap: { value: skyCamera.texture },

            sun: { value: sky.sunPosition.clone() },
            sunlight: { value: new THREE.Color(1, 0.94, 0.82) },
            skylight: { value: new THREE.Color(1, 1, 1) },
            time: { value: 0 },
            islandSize: { value: size },
            gridSize: { value: waterDistance.image.width },
            metres: { value: metresPerUnit }
        },
        vertexShader: `
            ${waterShape}
            varying vec3 world;
            varying vec2 flatPosition;
            void main() {
                vec2 p = position.xz + cameraPosition.xz;
                vec2 m = p * metres;
                float shore = shoreDistance(p);
                float strength = swellStrength(
                    pastReef(lagoonMap(p)),
                    shore
                );
                float spacing = length(position.xz) * metres * 0.056;
                float near = 1.0 - smoothstep(1.0, 5.0, spacing);
                float height =
                    openWaves(m, spacing).x * strength +
                    beachWave(m, shore).x * near +
                    tide(m) * near;
                flatPosition = p;
                world = vec3(p.x, height / metres, p.y);
                gl_Position = projectionMatrix
                    * viewMatrix
                    * vec4(world, 1.0);
            }
        `,
        fragmentShader: `
            ${waterShape}
            uniform sampler2D waves;
            uniform sampler2D foamMap;
            uniform samplerCube skyMap;
            uniform vec3 sun;
            uniform vec3 sunlight;
            uniform vec3 skylight;
            varying vec3 world;
            varying vec2 flatPosition;
            vec3 waveLayer(
                vec2 m,
                float tile,
                float angle,
                float speed,
                float strength
            ) {
                float c = cos(angle);
                float s = sin(angle);
                mat2 turn = mat2(c, s, -s, c);
                vec4 data = texture2D(
                    waves,
                    turn * m / tile + vec2(time * speed / tile, 0.0)
                );
                vec2 slope = data.xy * strength;
                float lost = max(
                    data.w * strength * strength - dot(slope, slope),
                    0.0
                );
                return vec3(slope * turn, lost);
            }
            float caustics(vec2 m, vec2 slope) {
                float a = texture2D(
                    foamMap,
                    m / 13.0 + slope * 0.08 + time * vec2(0.021, 0.013)
                ).g;
                float b = texture2D(
                    foamMap,
                    m.yx / 10.3 - slope * 0.08 - time * vec2(0.017, 0.024)
                ).g;
                return min(a, b);
            }
            void main() {
                vec2 p = flatPosition;
                vec2 m = p * metres;
                vec3 toCamera = cameraPosition - world;
                vec3 viewDir = normalize(toCamera);
                float distanceMetres = length(toCamera) * metres;
                float footprint = max(
                    length(dFdx(m)),
                    length(dFdy(m))
                );
                float shore = shoreDistance(p);
                vec3 map = lagoonMap(p);
                float past = pastReef(map);
                float strength = swellStrength(past, shore);
                float patchNoise = grainNoise(p * 0.43);

                // Depth of the sea floor
                float beachDepth = shore * 0.082;
                float mapDepth = map.r * map.r * 36.0;
                float bumps = grainNoise(m / 75.0) * 0.9 + patchNoise * 1.2;
                float depth = min(
                    beachDepth,
                    max(mapDepth * (1.0 + bumps * 0.5), 0.45)
                );
                depth = mix(
                    depth,
                    1.2 + max(past, 0.0) * 0.2,
                    smoothstep(0.0, 40.0, past)
                );
                float ocean = smoothstep(0.0, 600.0, past);
                depth += ocean * ocean * 260.0;

                // Waves
                vec2 breaker = beachWave(m, shore);
                depth += breaker.x + tide(m);
                float wind = 1.0 + grainNoise(p * 0.21 + time * 0.0012) * 1.8;
                float ripple = mix(0.55, 1.0, ocean)
                    * smoothstep(-0.05, 0.9, depth)
                    * wind;
                vec3 small =
                    waveLayer(m, 2.9, 0.4, 0.35, 0.062 * ripple) +
                    waveLayer(m, 9.7, 2.3, 0.75, 0.075 * ripple) +
                    waveLayer(m, 37.0, 0.9, 1.5, 0.070 * ripple) +
                    waveLayer(m, 173.0, 0.6, 3.1, 0.060 * ripple);
                vec2 slope = small.xy
                    + openWaves(m, footprint * 2.0).yz * strength;
                float e = 0.004;
                vec2 toSea = vec2(
                    shoreDistance(p + vec2(e, 0.0)) - shore,
                    shoreDistance(p + vec2(0.0, e)) - shore
                ) / (e * metres);
                float ahead = beachWave(m, shore + 0.3).x;
                slope += toSea * (ahead - breaker.x) / 0.3
                    * (1.0 - smoothstep(0.5, 4.0, footprint));
                vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
                float roughness = sqrt(small.z + 0.0006);

                // Look through the surface at the sea floor
                vec3 bent = refract(-viewDir, normal, 0.75);
                float path = max(depth, 0.0) / max(-bent.y, 0.35);
                vec2 floorPosition = m + bent.xz * min(path, 25.0);
                float floorFar = smoothstep(0.4, 6.0, footprint);
                float grains = grainNoise(floorPosition / 14.0);
                float ridges = grainNoise(floorPosition / 90.0);
                vec3 seabed = vec3(0.70, 0.66, 0.55)
                    * (1.0 + grains * 0.35 + ridges * 0.5);
                float coralNoise =
                    grainNoise(floorPosition / 1500.0) * 1.1 +
                    grainNoise(floorPosition / 310.0) * 0.8 +
                    grainNoise(floorPosition / 47.0) * 0.55;
                float coral = smoothstep(0.06, 0.24, coralNoise)
                    * smoothstep(35.0, 130.0, shore)
                    * smoothstep(1.2, 3.5, mapDepth) * 0.7;
                coral = max(
                    coral,
                    map.g * smoothstep(-0.25, 0.12, coralNoise)
                );
                vec3 coralColour = mix(
                    vec3(0.12, 0.10, 0.055),
                    vec3(0.24, 0.20, 0.12),
                    clamp(0.5 + grains * 2.0, 0.0, 1.0)
                );
                seabed = mix(seabed, coralColour, coral * 0.85);
                float light = caustics(floorPosition, slope);
                float causticStrength =
                    smoothstep(0.05, 0.7, depth) *
                    exp(-max(depth, 0.0) * 0.13) *
                    (1.0 - floorFar);
                seabed *= 1.0 + (light * 1.5 - 0.3) * causticStrength;

                // Water removes red light first, then green
                vec3 absorb = vec3(0.46, 0.060, 0.038);
                vec3 through = exp(
                    -absorb * (path + max(depth, 0.0))
                );
                vec3 lagoonColour = vec3(0.004, 0.200, 0.250);
                vec3 oceanColour = vec3(0.002, 0.030, 0.082);
                vec3 channelColour = vec3(0.002, 0.048, 0.120);
                vec3 inside = mix(
                    lagoonColour,
                    channelColour,
                    smoothstep(5.0, 24.0, depth)
                );
                inside = mix(inside, oceanColour, ocean);
                float sunHeight = max(normalize(sun).y, 0.0);
                vec3 water =
                    seabed * through * (
                        skylight * 0.30 + sunlight * sunHeight * 0.66
                    ) +
                    inside * (1.0 - through) * skylight * 1.1;
                float crest = clamp(
                    dot(slope, -viewDir.xz) * 1.5,
                    0.0,
                    1.0
                );
                water += vec3(0.0, 0.10, 0.085) * skylight * crest
                    * (1.0 - exp(-max(depth, 0.0)));

                // Reflect the sky
                float facing = clamp(dot(normal, viewDir), 0.0, 1.0);
                float spread = roughness + length(small.xy) * 0.25;
                float fresnel = 0.02 + 0.98
                    * pow(1.0 - facing, 5.0 * exp(-2.69 * spread))
                    / (1.0 + 22.7 * pow(spread, 1.5));
                vec3 reflected = reflect(-viewDir, normal);
                reflected.y = abs(reflected.y) + spread * 0.9;
                vec3 skyColour = textureLod(
                    skyMap,
                    reflected,
                    2.5 + spread * 12.0
                ).rgb;
                float glow = max(
                    skyColour.r,
                    max(skyColour.g, skyColour.b)
                );
                skyColour *= 2.0 / (2.0 + glow);
                float high = smoothstep(4.0, 40.0, footprint) * viewDir.y;
                water = mix(water, skyColour, fresnel * (1.0 - high * 0.6));

                // Reflect the sun as thousands of small glints
                vec3 lightDir = normalize(sun);
                vec3 middle = normalize(lightDir + viewDir);
                float a2 = max(small.z * 2.0, 0.0007);
                float nh = max(dot(normal, middle), 0.0);
                float tail = nh * nh * (a2 - 1.0) + 1.0;
                float glint = a2 / (3.14159 * tail * tail);
                float sunFresnel = 0.02 + 0.98 * pow(
                    1.0 - clamp(dot(viewDir, middle), 0.0, 1.0),
                    5.0
                );
                water += sunlight * min(
                    glint * sunFresnel * 0.28,
                    6.0
                ) * smoothstep(0.0, 0.3, depth)
                    * mix(1.0, 0.3, smoothstep(4.0, 40.0, footprint));

                // Foam
                float laceA = texture2D(
                    foamMap,
                    m / 6.1 + slope * 0.12 + time * vec2(0.012, 0.007)
                ).r;
                float laceB = texture2D(
                    foamMap,
                    m.yx / 17.0 - time * vec2(0.006, 0.009)
                ).r;
                float lace = laceA * 0.6 + laceB * 0.55;
                float front =
                    smoothstep(0.04, 0.14, breaker.y) *
                    (1.0 - smoothstep(0.16, 0.62, breaker.y));
                float surf = front
                    * smoothstep(0.3, 4.0, shore)
                    * (1.0 - smoothstep(9.0, 27.0, shore))
                    * smoothstep(-0.18, 0.12, grainNoise(m / 330.0));
                float edge = 1.0 - smoothstep(0.02, 0.22, depth);
                float beachFoam = max(surf, edge * 0.85);
                float sets = fract(
                    past / 198.0 +
                    time * 0.055 +
                    grainNoise(p * 0.5) * 1.5
                );
                float reefFoam =
                    smoothstep(-70.0, -10.0, past) *
                    (1.0 - smoothstep(35.0, 110.0, past)) *
                    (1.0 - smoothstep(3.0, 8.0, mapDepth)) *
                    smoothstep(40.0, 160.0, shore) *
                    (0.35 + 0.65 * smoothstep(0.35, 0.9, sets)) *
                    smoothstep(-0.16, 0.14, patchNoise);
                float amount = max(beachFoam, reefFoam);
                float foam = smoothstep(
                    1.0 - amount,
                    1.55 - amount * 0.75,
                    lace + amount * 0.35
                ) * step(0.001, amount);
                water = mix(
                    water,
                    vec3(0.84, 0.90, 0.90) * skylight * 1.1,
                    clamp(foam, 0.0, 0.92)
                );

                // Fade into the real sky at the horizon
                float haze = 1.0 - exp(
                    -pow(distanceMetres / 95000.0, 1.6)
                );
                vec3 horizon = textureLod(
                    skyMap,
                    vec3(
                        -viewDir.x,
                        0.09 + max(viewDir.y, 0.0),
                        -viewDir.z
                    ),
                    4.0 + 3.0 * smoothstep(0.02, 0.3, viewDir.y)
                ).rgb;
                water = mix(water, min(horizon, vec3(1.6)), haze);
                float alpha = smoothstep(0.0, 0.5, depth);
                alpha = max(alpha, foam * smoothstep(0.0, 0.03, depth));
                gl_FragColor = vec4(water, alpha);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });
    const ocean = new THREE.Mesh(createRings(), material);

    ocean.frustumCulled = false;
    ocean.userData.photographSky = skyCamera.photograph;
    return ocean;
}