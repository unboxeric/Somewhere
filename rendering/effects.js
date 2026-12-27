import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { toWorld } from '../world/scale.js';
import { cloudsInAir, createClouds } from './clouds.js';

const look = {
  
    smoothEdges: 4,
    shade: 1.25,
    haze: 0.003,
    hazeHeight: 4.0,
    sunGlow: 0.42,
    cloudShadow: 0.45,
    contactShadow: 0.85,
    sunRays: 0.85,


    reflections: 0.85,
    exposure: 1.45,
    contrast: 1.3,
    saturation: 1.28,
    warmth: 0.025,
    naturalGreen: 0.5,
    darkCorners: 0.16
};

const vertexShader = `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
    }
`;

const position = `
    uniform sampler2D depthMap;
    uniform vec2 lens;
    uniform vec2 range;
    varying vec2 vUv;
    float distanceAt(vec2 uv) {
        float depth = texture2D(depthMap, uv).r;
        return range.x * range.y /
            (range.y * (1.0 - depth) + range.x * depth);
    }
    vec3 positionAt(vec2 uv) {
        // Read the exact middle of a pixel, or flat sand gets stripes
        vec2 size = vec2(textureSize(depthMap, 0));
        uv = (floor(uv * size) + 0.5) / size;
        return vec3((uv * 2.0 - 1.0) * lens, -1.0) * distanceAt(uv);
    }
`;

// Asks the shadow map of the sun if a place is in the light
const sunlit = `
    uniform highp sampler2DShadow sunMap;
    uniform mat4 toSunMap;
    float litAt(vec3 here) {
        vec3 place = (toSunMap * vec4(here, 1.0)).xyz;
        vec2 inside = step(abs(place.xy - 0.5), vec2(0.5));
        return inside.x * inside.y < 0.5
            ? 1.0
            : texture(sunMap, vec3(place.xy, place.z - 0.0008));
    }
`;

// Red is soft shade in corners and gaps. Green is sunlight around objects.
// Blue is a small shadow where things touch. Alpha is sunlight in the air.
const shadeShader = `
    ${position}
    ${sunlit}
    uniform vec2 pixel;
    uniform vec3 sunOnScreen;
    uniform vec3 sunSide;
    uniform float metre;

    // Follow a short ray from the ground to the sun
    float contactShadow(vec3 here, vec3 normal, float away, float noise) {
        float facing = smoothstep(0.02, 0.25, dot(normal, sunSide));
        if (facing <= 0.0 || litAt(here + normal * metre * 0.05) < 0.5) {
            return 0.0;
        }
        float reach = min(metre * 1.4, away * 0.12);
        vec3 start = here + normal * away * 0.0015;
        for (int i = 0; i < 14; i++) {
            float part = (float(i) + noise) / 14.0;
            vec3 ray = start + sunSide * reach * part * part;
            if (ray.z > -range.x) break;
            vec2 uv = ray.xy / -ray.z / lens * 0.5 + 0.5;
            if (any(greaterThan(abs(uv - 0.5), vec2(0.5)))) break;
            float behind = -ray.z - distanceAt(uv);
            if (behind > away * 0.0006 && behind < reach * 0.3) {
                return facing * (1.0 - part * part * 0.7);
            }
        }
        return 0.0;
    }

    // Walk along the view and count how much of the air is in the sun
    float raysInAir(vec3 here, float noise) {
        float end = min(length(here), metre * 95.0);
        vec3 way = normalize(here);
        float light = 0.0;
        for (int i = 0; i < 18; i++) {
            float part = (float(i) + noise) / 18.0;
            light += litAt(way * end * part * part) * part;
        }
        return light / 9.0 * (1.0 - exp(-end / (metre * 45.0)));
    }
    void main() {
        vec3 here = positionAt(vUv);
        float away = -here.z;
        float noise = fract(52.9829189 * fract(
            dot(mod(floor(gl_FragCoord.xy), 4.0), vec2(0.754877, 0.569840))
        ));
        float shade = 0.0;
        float contact = 0.0;
        if (away < range.y * 0.9) {
            vec3 left = here - positionAt(vUv - vec2(pixel.x, 0.0));
            vec3 right = positionAt(vUv + vec2(pixel.x, 0.0)) - here;
            vec3 down = here - positionAt(vUv - vec2(0.0, pixel.y));
            vec3 up = positionAt(vUv + vec2(0.0, pixel.y)) - here;
            vec3 across = abs(left.z) < abs(right.z) ? left : right;
            vec3 along = abs(down.z) < abs(up.z) ? down : up;
            vec3 normal = normalize(cross(across, along));
            #ifdef CORNER_SHADE
            float reach = away * 0.075;
            for (int i = 0; i < 12; i++) {
                float part = (float(i) + noise) / 12.0;
                float angle = float(i) * 2.39996 + noise * 6.28318;
                vec2 offset = vec2(cos(angle), sin(angle))
                    * part * 0.075 / lens * 0.5;
                vec3 gap = positionAt(vUv + offset) - here;
                float size = length(gap);
                shade +=
                    max(dot(gap / max(size, 1e-6), normal) - 0.12, 0.0) *
                    (1.0 - smoothstep(reach * 0.4, reach * 1.6, size));
            }
            shade /= 12.0;
            #endif
            #ifdef CONTACT_SHADOWS
            if (away < metre * 120.0) {
                contact = contactShadow(here, normal, away, noise)
                    * (1.0 - smoothstep(60.0, 120.0, away / metre));
            }
            #endif
        }
        float light = 0.0;
        float rays = 0.0;
        #ifdef SUN_RAYS
        rays = raysInAir(here, noise);
        if (sunOnScreen.z > 0.0) {
            vec2 stride = (sunOnScreen.xy - vUv) / 20.0;
            for (int i = 0; i < 20; i++) {
                vec2 uv = vUv + stride * (float(i) + noise);
                float open = float(
                    texture2D(depthMap, clamp(uv, 0.0, 1.0)).r >= 1.0
                );
                light += open * (1.0 - float(i) / 40.0);
            }
            light /= 15.0;
        }
        #endif
        gl_FragColor = vec4(shade, light, contact, rays);
    }
`;

const airShader = `
    ${position}
    ${sunlit}
    uniform sampler2D tDiffuse;
    uniform sampler2D shadeMap;
    uniform samplerCube skyMap;
    uniform vec2 pixel;
    uniform mat3 turn;
    uniform vec3 eye;
    uniform vec3 sun;
    uniform vec3 sunlight;
    uniform float shadeStrength;
    uniform float haze;
    uniform float hazeHeight;
    uniform float sunGlow;
    uniform float cloudShadow;
    uniform float time;
    uniform float contactStrength;
    uniform float sunRays;
    uniform sampler2D bodyMap;
    uniform mat4 toBodyMap;
    uniform float bodyPixel;
    uniform sampler2D waves;
    uniform float reflections;
    uniform float metres;
    ${cloudsInAir}

    // The shadow of the player's body
    float bodyShadow(vec3 here) {
        vec3 place = (toBodyMap * vec4(here, 1.0)).xyz;
        if (any(greaterThan(abs(place - 0.5), vec3(0.49)))) return 0.0;
        float dark = 0.0;
        for (int x = -1; x < 2; x++) {
            for (int y = -1; y < 2; y++) {
                vec2 uv = place.xy + vec2(x, y) * bodyPixel * 1.3;
                dark += step(texture2D(bodyMap, uv).r, place.z - 0.012);
            }
        }
        return dark / 9.0 * litAt(here);
    }
    float hash(vec2 p) {
        vec3 q = fract(p.xyx * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
    }
    float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x),
            f.y
        );
    }

    // Clouds drift with the wind and block the sun
    float cloudAt(vec3 place) {
        if (cloudsOn > 0.5) {
            return cloudShadowAt(place) * smoothstep(0.05, 0.35, sun.y);
        }
        vec2 p = place.xz - sun.xz / max(sun.y, 0.2) * place.y;
        p = p * 0.21 + time * vec2(0.0058, 0.0034);
        float cloud =
            noise(p) * 0.55 +
            noise(p * 2.3 + 5.2) * 0.29 +
            noise(p * 5.1 + 1.7) * 0.16;
        return smoothstep(0.47, 0.72, cloud) * smoothstep(0.05, 0.35, sun.y);
    }
    vec2 onScreen(vec3 place) {
        return place.xy / -place.z / lens * 0.5 + 0.5;
    }

    // Follow a ray from the water until it hits something on the screen
    vec4 traceReflection(vec3 here, vec3 way, float jitter) {
        float reach = 60.0;
        if (way.z > 0.0) {
            reach = min(reach, (-here.z - range.x * 1.5) / way.z);
        }
        vec3 end = here + way * reach;
        vec2 from = onScreen(here);
        vec2 path = onScreen(end) - from;
        vec2 room = (step(vec2(0.0), path) - from)
            / (path + vec2(1e-6) * (step(vec2(0.0), path) * 2.0 - 1.0));
        float last = min(1.0, min(room.x, room.y));
        float nearer = 1.0 / -here.z;
        float further = 1.0 / -end.z;
        float before = 0.0;
        for (int i = 0; i < 48; i++) {
            float part = (float(i) + 0.4 + jitter) / 48.4;
            float t = last * part * mix(part, 1.0, 0.45);
            float ray = 1.0 / mix(nearer, further, t);
            float behind = ray - distanceAt(from + path * t);
            if (behind > ray * 0.002) {
                float low = before;
                float high = t;
                for (int j = 0; j < 5; j++) {
                    float half_ = (low + high) * 0.5;
                    float r = 1.0 / mix(nearer, further, half_);
                    if (r > distanceAt(from + path * half_)) high = half_;
                    else low = half_;
                }
                vec2 uv = from + path * high;
                float solid = distanceAt(uv);
                float gap = 1.0 / mix(nearer, further, high) - solid;
                vec4 found = texture2D(tDiffuse, uv);
                if (gap < solid * 0.12 && found.a > 0.6) {
                    // Small waves smear the picture up and down
                    float smear = 0.002 + distance(uv, from) * 0.035;
                    for (int j = -2; j < 3; j++) {
                        if (j == 0) continue;
                        vec4 more = texture2D(
                            tDiffuse, uv + vec2(0.0, float(j) * smear)
                        );
                        found += more.a > 0.6 ? more : vec4(found.rgb / found.a, 1.0);
                    }
                    found /= found.a;
                    vec2 edge = smoothstep(
                        vec2(0.0), vec2(0.08), 0.5 - abs(uv - 0.5)
                    );
                    float away = distance(here, vec3(
                        (uv * 2.0 - 1.0) * lens, -1.0
                    ) * solid);
                    return vec4(
                        mix(found.rgb, vec3(dot(found.rgb, vec3(0.33))),
                            0.1) * exp(-away * haze * 6.0),
                        edge.x * edge.y
                    );
                }
            }
            before = t;
        }
        return cloudMirror(way);
    }
    vec3 addReflection(vec3 color, vec3 here, float water, vec3 direction) {
        vec2 m = (eye + turn * here).xz * metres;
        vec2 slope = vec2(0.0);
        for (int i = 0; i < 3; i++) {
            float tile = i == 0 ? 2.9 : (i == 1 ? 9.7 : 37.0);
            float angle = i == 0 ? 0.4 : (i == 1 ? 2.3 : 0.9);
            float speed = i == 0 ? 0.35 : (i == 1 ? 0.75 : 1.5);
            mat2 spin = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
            slope += texture2D(
                waves, spin * m / tile + vec2(time * speed / tile, 0.0)
            ).xy * spin * 0.035;
        }
        float jitter = 0.5;

        // Far waves are too small to see, but they still stretch reflections
        float far = smoothstep(0.1, 2.0, length(here));
        slope *= mix(0.7, 0.25, far);
        vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
        float facing = clamp(dot(normal, -direction), 0.0, 1.0);
        float mirror = 0.02 + 0.98 * pow(1.0 - facing, 4.2) / 1.25;
        if (mirror < 0.03) return color;
        vec3 way = reflect(direction, normal);
        way.y = max(way.y, 0.004);
        vec4 found = traceReflection(
            here, normalize(way * turn), fract(jitter * 7.31)
        );
        return mix(color, found.rgb, mirror * water * found.a * reflections);
    }
    void main() {
        vec4 pixelColour = texture2D(tDiffuse, vUv);
        vec3 color = pixelColour.rgb;
        vec3 here = positionAt(vUv);
        float away = length(here);
        bool isSky = texture2D(depthMap, vUv).r >= 1.0;
        vec4 soft = vec4(0.0);
        float total = 0.0;

        // Blur the shade without crossing the edge of an object
        #ifdef SOFT_SHADE
        vec2 middle = floor(vUv / pixel - 0.5);
        for (int x = -1; x < 3; x++) {
            for (int y = -1; y < 3; y++) {
                vec2 uv = (middle + vec2(x, y) + 0.5) * pixel;
                float difference = abs(distanceAt(uv) + here.z) / -here.z;
                float weight = exp(-difference * 24.0) + 0.0001;
                soft += texture2D(shadeMap, uv) * weight;
                total += weight;
            }
        }
        soft /= total;
        #endif
        vec3 direction = normalize(turn * here);
        float towardSun = max(dot(direction, sun), 0.0);
        float water = 1.0 - pixelColour.a;
        #ifdef REFLECTIONS
        if (!isSky && water > 0.02 && reflections > 0.0) {
            color = addReflection(color, here, water, direction);
        }
        #endif
        if (!isSky) {
            float open = clamp(1.0 - soft.r * 3.2 * shadeStrength, 0.12, 1.0);
            color *= pow(vec3(open), vec3(1.0, 1.04, 1.1));
            float block = max(soft.b * contactStrength, bodyShadow(here));
            color *= 1.0 - block * vec3(0.8, 0.75, 0.66);

            // Shade from a cloud is a little blue, because the sky lights it
            #ifdef CLOUD_SHADOWS
            float cloud = cloudAt(eye + turn * here) * cloudShadow
                * (1.0 - smoothstep(20.0, 60.0, away));
            color *= 1.0 - cloud * vec3(1.0, 0.94, 0.84);
            #endif

            // Air is thick near the sea and thin on the mountain
            #ifdef HAZE
            float bottom = max(eye.y, 0.0) / hazeHeight;
            float rise = direction.y * away / hazeHeight;
            float thickness = abs(rise) < 0.001
                ? 1.0
                : (1.0 - exp(-rise)) / rise;
            float air = haze * away * exp(-bottom) * min(thickness, 60.0);

            // Blue light scatters most, so far mountains look blue
            vec3 through = exp(-air * vec3(0.62, 0.92, 1.35));
            vec3 horizon = textureLod(
                skyMap,
                vec3(
                    direction.x,
                    0.09 + max(-direction.y, 0.0),
                    direction.z
                ),
                4.0 + 3.0 * smoothstep(0.02, 0.3, -direction.y)
            ).rgb;
            horizon = min(horizon, vec3(1.3)) * 0.8;
            horizon += sunlight * pow(towardSun, 8.0) * 0.25;
            color = color * through + horizon * (1.0 - through);
            #endif
        }
        vec4 cloud = cloudsAt(vUv);
        color = color * (1.0 - cloud.a) + cloud.rgb;
        soft.g *= 1.0 - cloud.a * 0.8;
        float glow = pow(towardSun, 10.0) * 0.5 + pow(towardSun, 90.0);
        color += sunlight * soft.g * glow * sunGlow;

        // Dust and wet air light up between the shadows of the trees
        float dust = 0.012 + pow(towardSun, 5.0) * 0.09;
        color += sunlight * vec3(1.0, 0.9, 0.72) * soft.a * dust * sunRays
            * (1.0 - smoothstep(1.0, 3.0, eye.y));
        gl_FragColor = vec4(min(color, vec3(40.0)), 1.0);
    }
`;

function createAirPass(scene, camera) {
    const pass = new Pass();
    const small = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        depthBuffer: false
    });

    const world = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        samples: look.smoothEdges,
        depthTexture: new THREE.DepthTexture(1, 1)
    });
    const ocean = scene.children.find((child) => child.userData.photographSky);
    const [light, closeLight] = scene.children.filter(
        (child) => child.isDirectionalLight
    );
    const player = scene.getObjectByName('Player');
    const empty = new THREE.DepthTexture(1, 1);
    empty.compareFunction = THREE.LessEqualCompare;
    const nowhere = new THREE.Matrix4().makeTranslation(9, 9, 9);
    const shared = {
        depthMap: { value: null },
        lens: { value: new THREE.Vector2() },
        range: { value: new THREE.Vector2() },
        pixel: { value: new THREE.Vector2() },
        sunMap: { value: empty },
        toSunMap: { value: new THREE.Matrix4() }
    };
    const shade = new THREE.ShaderMaterial({
        uniforms: {
            ...shared,
            sunOnScreen: { value: new THREE.Vector3() },
            sunSide: { value: new THREE.Vector3() },
            metre: { value: toWorld(1) }
        },
        vertexShader,
        fragmentShader: shadeShader,
        depthTest: false,
        depthWrite: false
    });
    const air = new THREE.ShaderMaterial({
        uniforms: {
            ...shared,
            tDiffuse: { value: null },
            shadeMap: { value: small.texture },
            skyMap: ocean.material.uniforms.skyMap,
            turn: { value: new THREE.Matrix3() },
            eye: { value: new THREE.Vector3() },
            sun: { value: new THREE.Vector3() },
            sunlight: { value: new THREE.Color() },
            shadeStrength: { value: look.shade },
            haze: { value: look.haze },
            hazeHeight: { value: look.hazeHeight },
            sunGlow: { value: look.sunGlow },
            cloudShadow: { value: look.cloudShadow },
            time: { value: 0 },
            contactStrength: { value: look.contactShadow },
            sunRays: { value: look.sunRays },
            waves: ocean.material.uniforms.waves,
            reflections: { value: look.reflections },
            metres: ocean.material.uniforms.metres,
            bodyMap: { value: player.userData.shadowMap },
            bodyPixel: { value: 1 / player.userData.shadowMap.image.width },
            toBodyMap: { value: new THREE.Matrix4() }
        },
        vertexShader,
        fragmentShader: airShader,
        depthTest: false,
        depthWrite: false
    });
    const clouds = createClouds(scene, air.uniforms);
    pass.setClouds = clouds.setLevel;
    const quad = new FullScreenQuad();
    const point = new THREE.Vector3();
    let softShade = true;

    pass.setFeatures = (features) => {
        const words = {};
        for (const [name, wanted] of Object.entries(features)) {
            if (wanted) words[name] = '';
        }
        softShade = features.CORNER_SHADE ||
            features.CONTACT_SHADOWS || features.SUN_RAYS;
        if (softShade) words.SOFT_SHADE = '';
        for (const material of [shade, air]) {
            material.defines = words;
            material.needsUpdate = true;
        }
    };

    pass.setSmoothEdges = (samples) => {
        world.samples = samples;
        world.dispose();
    };
    pass.setSize = (width, height) => {
        world.setSize(width, height);
        const w = Math.ceil(width / 2);
        const h = Math.ceil(height / 2);
        small.setSize(w, h);
        shared.pixel.value.set(1 / w, 1 / h);
        clouds.setSize(width, height);
    };
    pass.render = (renderer, writeBuffer) => {
        air.uniforms.toBodyMap.value.copy(
            player.visible && light.castShadow
                ? player.userData.drawShadow(renderer, light.position, camera)
                : nowhere
        );
        renderer.setRenderTarget(world);
        renderer.clear();
        renderer.render(scene, camera);
        const { sun, sunlight, eye, turn } = air.uniforms;
        const height = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        shared.depthMap.value = world.depthTexture;
        shared.lens.value.set(height * camera.aspect, height);
        shared.range.value.set(camera.near, camera.far);
        eye.value.setFromMatrixPosition(camera.matrixWorld);
        turn.value.setFromMatrix4(camera.matrixWorld);
        sun.value.copy(light.position).normalize();
        air.uniforms.time.value = performance.now() / 1000;
        sunlight.value.copy(light.color).multiplyScalar(light.intensity);
        const { matrix } = closeLight.shadow;
        const map = closeLight.castShadow ? closeLight.shadow.map : null;
        shared.sunMap.value = map ? map.depthTexture : empty;
        shared.toSunMap.value.copy(map ? matrix : nowhere)
            .multiply(camera.matrixWorld);

        point.copy(sun.value).transformDirection(camera.matrixWorldInverse);
        shade.uniforms.sunSide.value.copy(point);
        const ahead = point.z < -0.2;
        shade.uniforms.sunOnScreen.value.set(
            point.x / -point.z / shared.lens.value.x * 0.5 + 0.5,
            point.y / -point.z / shared.lens.value.y * 0.5 + 0.5,
            ahead ? 1 : 0
        );
        if (softShade) {
            quad.material = shade;
            renderer.setRenderTarget(small);
            quad.render(renderer);
        }
        clouds.render(renderer, quad);
        air.uniforms.tDiffuse.value = world.texture;
        quad.material = air;
        renderer.setRenderTarget(pass.renderToScreen ? null : writeBuffer);
        quad.render(renderer);
    };
    pass.dispose = () => {
        world.dispose();
        small.dispose();
        clouds.dispose();
        shade.dispose();
        air.dispose();
        quad.dispose();
    };
    return pass;
}

const gradingShader = {
    uniforms: {
        tDiffuse: { value: null },
        exposure: { value: look.exposure },
        contrast: { value: look.contrast },
        saturation: { value: look.saturation },
        warmth: { value: look.warmth },
        naturalGreen: { value: look.naturalGreen },
        darkCorners: { value: look.darkCorners }
    },
    vertexShader,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float exposure;
        uniform float contrast;
        uniform float saturation;
        uniform float warmth;
        uniform float naturalGreen;
        uniform float darkCorners;
        varying vec2 vUv;
        void main() {
            vec3 color = max(texture2D(tDiffuse, vUv).rgb, 0.0) * exposure;

            // Real leaves are olive, not neon
            float other = max(color.r, color.b);
            float neon = clamp(
                (color.g - other) / max(color.g, 0.0001) * 1.6,
                0.0,
                1.0
            ) * step(color.b, color.r * 1.6);
            float brightness = dot(color, vec3(0.2126, 0.7152, 0.0722));
            vec3 olive = mix(
                vec3(brightness),
                color * vec3(1.16, 0.86, 1.0),
                0.72
            );
            color = mix(color, olive, neon * naturalGreen);
            brightness = dot(color, vec3(0.2126, 0.7152, 0.0722));
            color = max(mix(vec3(brightness), color, saturation), 0.0);

            // Contrast that never turns shadows completely black
            color = 0.18 * pow(color / 0.18 + 0.0001, vec3(contrast));
            color *= vec3(1.0 + warmth, 1.0, 1.0 - warmth);
            vec2 corner = vUv - 0.5;
            color *= 1.0 - dot(corner, corner) * 2.0 * darkCorners;
            gl_FragColor = vec4(color, 1.0);
        }
    `
};

export function createEffects(renderer, scene, camera) {
    // AgX keeps bright colours natural
    renderer.toneMapping = THREE.AgXToneMapping;
    const target = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        depthBuffer: false
    });
    const composer = new EffectComposer(renderer, target);
    const air = createAirPass(scene, camera);
    const bloom = new UnrealBloomPass(
        new THREE.Vector2(
            window.innerWidth,
            window.innerHeight
        ),
        0.12,
        0.35,
        1.1
    );
    const grading = new ShaderPass(gradingShader);
    const output = new OutputPass();
    const antialiasing = new SMAAPass();
    for (const pass of [
        air,
        bloom,
        grading,
        output,
        antialiasing
    ]) {
        composer.addPass(pass);
    }

    function render() {
        // The air pass draws better haze than the simple fog
        const { density } = scene.fog;
        scene.fog.density = 0;
        composer.render();
        scene.fog.density = density;
    }

    function resize() {
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(
            window.innerWidth,
            window.innerHeight
        );
    }

    function setBloom(enabled) {
        bloom.enabled = enabled;
    }

    function setAntialiasing(enabled) {
        antialiasing.enabled = enabled;
    }

    function setGrading(enabled) {
        grading.enabled = enabled;
    }

    // Used by the settings menu, see rendering/quality.js
    const { setFeatures, setSmoothEdges } = air;

    function dispose() {
        for (const pass of composer.passes) {
            pass.dispose();
        }
        composer.dispose();
    }
    return {
        render,
        resize,
        setBloom,
        setAntialiasing,
        setGrading,
        setFeatures,
        setSmoothEdges,
        setClouds: air.setClouds,
        dispose
    };
}