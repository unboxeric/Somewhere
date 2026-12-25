import * as THREE from 'three';

import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';


export function createEffects(renderer, scene, camera) {
    const composer = new EffectComposer(renderer);

    const renderPass = new RenderPass(scene, camera);

    composer.addPass(renderPass);


    // Soft glow around bright surfaces
    const bloom = new UnrealBloomPass(
        new THREE.Vector2(
            window.innerWidth,
            window.innerHeight
        ),
        0.12,
        0.35,
        1.1
    );

    composer.addPass(bloom);


    // Colour grading
    const grading = new ShaderPass({
        uniforms: {
            tDiffuse: { value: null },
            contrast: { value: 1.06 },
            saturation: { value: 1.08 },
            warmth: { value: 0.015 }
        },

        vertexShader: `
            varying vec2 vUv;

            void main() {
                vUv = uv;

                gl_Position = projectionMatrix
                    * modelViewMatrix
                    * vec4(position, 1.0);
            }
        `,

        fragmentShader: `
            uniform sampler2D tDiffuse;

            uniform float contrast;
            uniform float saturation;
            uniform float warmth;

            varying vec2 vUv;

            void main() {
                vec4 original = texture2D(tDiffuse, vUv);

                vec3 color = original.rgb;

                float brightness = dot(
                    color,
                    vec3(0.2126, 0.7152, 0.0722)
                );

                color = mix(
                    vec3(brightness),
                    color,
                    saturation
                );

                color = (color - 0.18) * contrast + 0.18;

                color.r *= 1.0 + warmth;
                color.b *= 1.0 - warmth;

                gl_FragColor = vec4(
                    max(color, vec3(0.0)),
                    original.a
                );
            }
        `
    });

    composer.addPass(grading);


    // Smooth jagged edges
    const antialiasing = new SMAAPass();

    composer.addPass(antialiasing);


    // Apply tone mapping and display colours
    const output = new OutputPass();

    composer.addPass(output);


    function render() {
        composer.render();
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