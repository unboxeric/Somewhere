import * as THREE from 'three';
import { toWorld } from '../world/scale.js';
import { createPuffs, createWeather } from './cloudNoise.js';

const { lerp, smoothstep } = THREE.MathUtils;

export const cloudDesign = {
    coverage: 0.3,
    base: 600,
    top: 1400,

    size: 1,

    softness: 0.13,

    thickness: 13,

    speed: 9,

    cap: 1
};

const levels = {
    low: { divide: 3, steps: 44, lightSteps: 2 },
    high: { divide: 2, steps: 72, lightSteps: 3 }
};

const mountainMetre = 0.007;
const summit = new THREE.Vector3(3.7, 5.25, -4.3);

const weatherCode = `
    uniform sampler2D weather;
    uniform float coverage;
    uniform vec2 heights;
    uniform vec2 drift;
    uniform float size;

    // 0 at the flat bottom of the clouds and 1 at the highest top
    float heightIn(float y) {
        return (y - heights.x) / (heights.y - heights.x);
    }

    // Above 0 there is a cloud over this place on the map
    float cloudOver(vec2 place) {
        float map = textureLod(weather, (place - drift) / size / 46.0, 0.0).r;
        return map * 1.8 - mix(2.2, -0.4, coverage);
    }
`;

const marchShader = `
    ${weatherCode}
    uniform highp sampler3D puffs;
    uniform sampler2D depthMap;
    uniform samplerCube skyMap;
    uniform vec2 lens;
    uniform vec2 range;
    uniform mat3 turn;
    uniform vec3 eye;
    uniform vec3 sun;
    uniform vec3 cloudSun;
    uniform float haze;
    uniform float hazeHeight;
    uniform float time;
    uniform float softness;
    uniform float thickness;
    uniform vec4 cap;
    uniform float pixelAngle;
    varying vec2 vUv;

    // High on round puffs, low in the gaps between them
    float lump;

    // Above 0 is inside a cloud. Below 0 tells how far the next cloud is
    float cloudShape(vec3 p, float level, bool fine) {
        float h = heightIn(p.y);
        float shape = cloudOver(p.xz) - h * (0.45 + h * 0.9);
        vec3 q = (p - cap.xyz) / vec3(1.5, 0.5, 1.2);
        shape = max(shape, (1.0 - length(q)) * 0.45 - 1.05 + cap.w);
        if (shape < -0.4) return shape + 0.2;
        vec3 moving = p - vec3(drift.x, time * 0.006, drift.y);
        float puff = textureLod(puffs, moving / size / 5.0, level).r - 0.7;
        lump = puff;
        shape += puff * mix(0.6, 1.0, smoothstep(-0.3, 0.2, shape));
        h += puff * 0.07;
        if (fine && shape > -0.15 && level < 2.5) {
            puff = textureLod(puffs, moving / size / 1.2, level + 2.1).r - 0.7;
            lump += puff * 0.8;
            shape += puff * 0.38;
        }
        if (fine && shape > -0.1 && level < -1.0) {
            puff = textureLod(puffs, moving / size / 0.31, level + 4.0).r - 0.7;
            shape += puff * 0.1;
        }
        return min(shape, h * 6.0);
    }

    // Tops are firm like cauliflower. Low down the cloud is soft like mist
    float solid(float shape, float y) {
        float soft = softness * mix(2.2, 1.0, smoothstep(0.0, 0.3, heightIn(y)));
        float part = clamp(shape / soft, 0.0, 1.0);
        return part * part * thickness;
    }

    // Count how much cloud is between this place and the sun
    vec3 sunInCloud(vec3 p, float level, float toSun) {
        float blocked = 0.0;
        float reach = 0.12;
        for (int i = 0; i < LIGHT_STEPS; i++) {
            vec3 q = p + sun * reach;
            blocked += solid(cloudShape(q, level, i == 0), q.y) * reach * 1.2;
            reach *= 3.5;
        }

        // Light jumps around inside a cloud, so shade is never black
        float glow = 0.35 + 1.6 * pow(max(toSun, 0.0), 12.0);
        float light = exp(-blocked) * glow
            + exp(-blocked * 0.28) * 0.42
            + exp(-blocked * 0.07) * 0.16;
        return cloudSun * light * 0.33;
    }
    float distanceAt(vec2 uv) {
        float depth = texture2D(depthMap, uv).r;
        return depth >= 1.0 ? 1e5 : range.x * range.y /
            (range.y * (1.0 - depth) + range.x * depth);
    }

    // The same air as in effects.js, so far clouds turn blue too
    vec3 addHaze(vec3 color, vec3 way, float away) {
        float rise = way.y * away / hazeHeight;
        float thick = abs(rise) < 0.001 ? 1.0 : (1.0 - exp(-rise)) / rise;
        float air = haze * away * exp(-max(eye.y, 0.0) / hazeHeight)
            * min(thick, 60.0);
        vec3 through = exp(-air * vec3(0.62, 0.92, 1.35));
        vec3 horizon = textureLod(
            skyMap, vec3(way.x, max(way.y, 0.09), way.z), 4.0
        ).rgb;
        return color * through + min(horizon, vec3(1.3)) * (1.0 - through);
    }
    void main() {
        vec3 view = vec3((vUv * 2.0 - 1.0) * lens, -1.0);

        // Never read on the line between two pixels, so add a quarter
        vec2 spot = vUv + 0.25 / vec2(textureSize(depthMap, 0));
        float end = min(distanceAt(spot) * length(view), 110.0);
        vec3 way = normalize(turn * view);
        way.y = abs(way.y) < 0.0005 ? 0.0005 : way.y;
        vec2 hits = (heights - eye.y) / way.y;
        float t = max(min(hits.x, hits.y), range.x);
        end = min(end, max(hits.x, hits.y));
        gl_FragColor = vec4(0.0);
        if (t >= end) return;
        vec3 skylight = textureLod(skyMap, vec3(0.0, 1.0, 0.0), 6.0).rgb;
        skylight = dot(skylight, vec3(0.24)) * vec3(0.88, 1.0, 1.15);
        skylight += textureLod(skyMap, vec3(1.0, 0.3, 0.0), 6.0).rgb * 0.1;
        skylight += textureLod(skyMap, vec3(-1.0, 0.3, 0.0), 6.0).rgb * 0.1;
        float toSun = dot(way, sun);
        vec3 color = vec3(0.0);
        float clear = 1.0;
        float middle = 0.0;
        float before = 0.0;
        float last = 0.0;
        for (int i = 0; i < STEPS; i++) {
            if (t >= end || clear < 0.03) break;
            vec3 p = eye + way * t;
            float level = log2(t * pixelAngle * 13.0 / size);
            float shape = cloudShape(p, level, true);
            float stride = 0.045 + t * 0.0035;
            if (shape <= 0.0) {
                last = max(stride * 1.6, -shape * 1.4);
                before = shape;
                t += last;
                continue;
            }

            // The first step into a cloud goes back to its exact edge
            if (before < 0.0) {
                float outside = t - last;
                for (int j = 0; j < 4; j++) {
                    float guess = j == 1 ? 0.5 : before / (before - shape);
                    float edge = mix(outside, t, guess);
                    float here = cloudShape(eye + way * edge, level, true);
                    if (here > 0.0) {
                        t = edge;
                        shape = here;
                    } else {
                        outside = edge;
                        before = here - 0.0001;
                    }
                }
                before = 0.0;
                p = eye + way * t;
            }
            stride = min(stride * (1.0 + 2.0 * (1.0 - clear)), end - t);
            float fade = exp(-solid(shape, p.y) * stride);
            float open = clamp(1.0 + lump * 0.9, 0.4, 1.2);
            vec3 light = open * (sunInCloud(p, level, toSun)
                + skylight * mix(0.35, 1.0, smoothstep(0.0, 0.7, heightIn(p.y))));
            float part = clear * (1.0 - fade);
            color += light * part;
            middle += t * part;
            clear *= fade;
            t += stride;
        }
        float alpha = min((1.0 - clear) * 1.03, 1.0);
        if (alpha < 0.004) return;
        middle /= 1.0 - clear;
        color = addHaze(color / (1.0 - clear), way, middle);
        alpha *= 1.0 - smoothstep(65.0, 110.0, middle);
        gl_FragColor = vec4(color * alpha, alpha);
    }
`;

export const cloudsInAir = `
    ${weatherCode}
    uniform sampler2D cloudMap;
    uniform float cloudsOn;

    // The shadow lies where the sun shines through the real cloud
    float cloudShadowAt(vec3 place) {
        float rise = max(heights.x + 0.6 - place.y, 0.0);
        vec2 up = place.xz + sun.xz / max(sun.y, 0.2) * rise;
        return smoothstep(-0.15, 0.2, cloudOver(up));
    }

    // Mix the four nearest cloud pixels, but never across the edge of a hill
    vec4 mixClouds(vec2 uv, float away) {
        vec2 pixels = vec2(textureSize(cloudMap, 0));
        vec2 place = uv * pixels - 0.5;
        vec2 part = fract(place);
        vec4 sum = vec4(0.0);
        float total = 0.0;
        for (int i = 0; i < 4; i++) {
            vec2 corner = vec2(i % 2, i / 2);
            vec2 at = (floor(place) + corner + 0.5) / pixels;
            vec2 near = mix(1.0 - part, part, corner);
            vec2 spot = at + 0.25 / vec2(textureSize(depthMap, 0));
            float gap = abs(distanceAt(spot) - away) / away;
            float weight = near.x * near.y / (0.01 + gap) + 0.00001;
            sum += texture2D(cloudMap, at) * weight;
            total += weight;
        }
        return sum / total;
    }
    vec4 cloudsAt(vec2 uv) {
        if (cloudsOn < 0.5 || texture2D(cloudMap, uv).a < 0.002) {
            return vec4(0.0);
        }
        float away = distanceAt(uv);
        vec2 next = 1.0 / vec2(textureSize(depthMap, 0));
        float right = distanceAt(uv + vec2(next.x, 0.0));
        float left = distanceAt(uv - vec2(next.x, 0.0));
        float up = distanceAt(uv + vec2(0.0, next.y));
        float down = distanceAt(uv - vec2(0.0, next.y));
        float behind = max(max(right, left), max(up, down));
        vec4 cloud = mixClouds(uv, away);

        // A pixel on the edge of a hill is half hill and half sky
        if (behind < away * 1.3) return cloud;
        return mix(cloud, mixClouds(uv, behind), 0.8);
    }

    // The clouds that the water sees. Small waves smear them up and down
    vec4 cloudMirror(vec3 way) {
        if (cloudsOn < 0.5 || way.z > -0.05) return vec4(0.0);
        vec2 uv = way.xy / -way.z / lens * 0.5 + 0.5;
        vec2 edge = smoothstep(vec2(0.0), vec2(0.1), 0.5 - abs(uv - 0.5));
        vec4 sum = vec4(0.0);
        for (int i = -2; i < 3; i++) {
            sum += texture2D(cloudMap, uv + vec2(0.0, float(i) * 0.02)) * 0.2;
        }
        return vec4(sum.rgb / max(sum.a, 0.001), sum.a * edge.x * edge.y);
    }
`;

export function createClouds(scene, air) {
    const target = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        depthBuffer: false
    });
    const dome = scene.children.find((child) => child.isSky);
    const painted = dome.material.uniforms.cloudCoverage;
    const paintedAmount = painted.value;
    const weather = createWeather();
    const heights = new THREE.Vector2();
    const drift = new THREE.Vector2();
    const cap = new THREE.Vector4();
    const cloudSun = new THREE.Color();
    const screen = new THREE.Vector2(1, 1);
    let level = 'off';

    Object.assign(air, {
        weather: { value: weather },
        coverage: { value: 0 },
        heights: { value: heights },
        drift: { value: drift },
        size: { value: 1 },
        cloudMap: { value: target.texture },
        cloudsOn: { value: 0 }
    });
    const material = new THREE.ShaderMaterial({
        uniforms: {
            ...air,
            puffs: { value: createPuffs() },
            cap: { value: cap },
            cloudSun: { value: cloudSun },
            softness: { value: 0 },
            thickness: { value: 0 },
            pixelAngle: { value: 0 }
        },
        defines: { STEPS: 1, LIGHT_STEPS: 1 },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = vec4(position.xy, 0.0, 1.0);
            }
        `,
        fragmentShader: marchShader,
        depthTest: false,
        depthWrite: false
    });

    function setSize(width, height) {
        screen.set(width, height);
        const { divide } = levels[level] ?? { divide: width };
        target.setSize(
            Math.ceil(width / divide),
            Math.ceil(height / divide)
        );
    }

    function setLevel(name) {
        level = levels[name] ? name : 'off';
        air.cloudsOn.value = level === 'off' ? 0 : 1;

        painted.value = level === 'off' ? paintedAmount : 0;
        setSize(screen.x, screen.y);
        if (level === 'off') return;
        material.defines.STEPS = levels[level].steps;
        material.defines.LIGHT_STEPS = levels[level].lightSteps;
        material.needsUpdate = true;
    }

    function setLight() {
        const { r, g, b } = air.sunlight.value;
        const isMoon = b > r;
        const low = 1 - smoothstep(air.sun.value.y, 0.05, 0.4);
        const white = lerp(0.6, 0.12, low);
        cloudSun.setRGB(r, lerp(g, r, white + 0.2), lerp(b, r, white));
        cloudSun.multiplyScalar(isMoon ? 0.28 : 1 + low * 0.4);
    }

    function setDesign() {
        const { coverage, base, top, speed, size } = cloudDesign;
        const { softness, thickness, pixelAngle } = material.uniforms;
        air.coverage.value = coverage;
        air.size.value = size;
        heights.set(base, top).multiplyScalar(mountainMetre);
        drift.set(-0.86, -0.5).multiplyScalar(toWorld(air.time.value * speed));
        cap.copy(summit);
        cap.w = cloudDesign.cap * Math.min(coverage * 10, 1);
        softness.value = cloudDesign.softness;
        thickness.value = cloudDesign.thickness;
        pixelAngle.value = air.lens.value.y * 2 / target.height;
    }

    function render(renderer, quad) {
        if (level === 'off') return;
        setLight();
        setDesign();
        quad.material = material;
        renderer.setRenderTarget(target);
        quad.render(renderer);
    }

    function dispose() {
        target.dispose();
        weather.dispose();
        material.uniforms.puffs.value.dispose();
        material.dispose();
    }
    return { setSize, setLevel, render, dispose };
}