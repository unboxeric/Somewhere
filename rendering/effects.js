import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Customisation for effects!

const look = {
    shade: 1.25,
    haze: 0.0065,
    hazeHeight: 5.5,
    sunGlow: 0.3,
    exposure: 1.45,
    contrast: 1.3,
    saturation: 1.16,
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

// Position/Pixel finder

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

const shadeShader = `
    ${position}
    uniform vec2 pixel;
    uniform vec3 sunOnScreen;

    void main() {
        vec3 here = positionAt(vUv);
        float away = -here.z;
        float noise = fract(52.9829189 * fract(
            dot(mod(floor(gl_FragCoord.xy), 4.0), vec2(0.754877, 0.569840))
        ));
        float shade = 0.0;

        if (away < range.y * 0.9) {
            vec3 left = here - positionAt(vUv - vec2(pixel.x, 0.0));
            vec3 right = positionAt(vUv + vec2(pixel.x, 0.0)) - here;
            vec3 down = here - positionAt(vUv - vec2(0.0, pixel.y));
            vec3 up = positionAt(vUv + vec2(0.0, pixel.y)) - here;
            vec3 across = abs(left.z) < abs(right.z) ? left : right;
            vec3 along = abs(down.z) < abs(up.z) ? down : up;
            vec3 normal = normalize(cross(across, along));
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
        }
        float light = 0.0;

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
        gl_FragColor = vec4(shade, light, 0.0, 1.0);
    }
`;

const airShader = `
    ${position}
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

    void main() {
        vec3 color = texture2D(tDiffuse, vUv).rgb;
        vec3 here = positionAt(vUv);
        float away = length(here);
        bool isSky = texture2D(depthMap, vUv).r >= 1.0;
        vec2 soft = vec2(0.0);
        float total = 0.0;

        // Blur the shade without crossing the edge of an object
        for (int x = -2; x < 2; x++) {
            for (int y = -2; y < 2; y++) {
                vec2 uv = vUv + (vec2(x, y) + 0.5) * pixel;
                float difference = abs(distanceAt(uv) + here.z) / -here.z;
                float weight = exp(-difference * 24.0) + 0.0001;
                soft += texture2D(shadeMap, uv).rg * weight;
                total += weight;
            }
        }
        soft /= total;
        vec3 direction = normalize(turn * here);
        float towardSun = max(dot(direction, sun), 0.0);

        if (!isSky) {
            float open = clamp(1.0 - soft.r * 3.2 * shadeStrength, 0.12, 1.0);
            color *= pow(vec3(open), vec3(1.0, 1.04, 1.1));

            // Air is thick near the sea and thin on the mountain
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
                vec3(direction.x, 0.05, direction.z),
                4.0
            ).rgb;
            horizon = min(horizon, vec3(1.3)) * 0.8;
            horizon += sunlight * pow(towardSun, 8.0) * 0.25;
            color = color * through + horizon * (1.0 - through);
        }
        float glow = pow(towardSun, 10.0) * 0.5 + pow(towardSun, 90.0);
        color += sunlight * soft.g * glow * sunGlow;
        gl_FragColor = vec4(color, 1.0);
    }
`;

function createAirPass(scene, camera) {
    const pass = new Pass();
    const small = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        depthBuffer: false
    });
    const ocean = scene.children.find((child) => child.userData.photographSky);
    const light = scene.children.find((child) => child.isDirectionalLight);
    const shared = {
        depthMap: { value: null },
        lens: { value: new THREE.Vector2() },
        range: { value: new THREE.Vector2() },
        pixel: { value: new THREE.Vector2() }
    };
    const shade = new THREE.ShaderMaterial({
        uniforms: {
            ...shared,
            sunOnScreen: { value: new THREE.Vector3() }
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
            sunGlow: { value: look.sunGlow }
        },
        vertexShader,
        fragmentShader: airShader,
        depthTest: false,
        depthWrite: false
    });
    const quad = new FullScreenQuad();
    const point = new THREE.Vector3();

    pass.setSize = (width, height) => {
        const w = Math.ceil(width / 2);
        const h = Math.ceil(height / 2);
        small.setSize(w, h);
        shared.pixel.value.set(1 / w, 1 / h);
    };

    pass.render = (renderer, writeBuffer, readBuffer) => {
        const { sun, sunlight, eye, turn } = air.uniforms;
        const height = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        shared.depthMap.value = readBuffer.depthTexture;
        shared.lens.value.set(height * camera.aspect, height);
        shared.range.value.set(camera.near, camera.far);
        eye.value.setFromMatrixPosition(camera.matrixWorld);
        turn.value.setFromMatrix4(camera.matrixWorld);
        sun.value.copy(light.position).normalize();
        sunlight.value.copy(light.color).multiplyScalar(light.intensity);

        point.copy(sun.value).transformDirection(camera.matrixWorldInverse);
        const ahead = point.z < -0.2;
        shade.uniforms.sunOnScreen.value.set(
            point.x / -point.z / shared.lens.value.x * 0.5 + 0.5,
            point.y / -point.z / shared.lens.value.y * 0.5 + 0.5,
            ahead ? 1 : 0
        );
        quad.material = shade;
        renderer.setRenderTarget(small);
        quad.render(renderer);
        air.uniforms.tDiffuse.value = readBuffer.texture;
        quad.material = air;
        renderer.setRenderTarget(pass.renderToScreen ? null : writeBuffer);
        quad.render(renderer);
    };

    pass.dispose = () => {
        small.dispose();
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
    // AgX - more natural colors
    renderer.toneMapping = THREE.AgXToneMapping;
    const target = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        depthTexture: new THREE.DepthTexture(1, 1)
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
        new RenderPass(scene, camera),
        air,
        bloom,
        grading,
        output,
        antialiasing
    ]) {
        composer.addPass(pass);
    }

    function render() {
    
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
        dispose
    };
}