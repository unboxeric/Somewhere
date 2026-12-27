import * as THREE from 'three';
import { worldSize } from './scale.js';

export function createCanopy(treeData, material) {
    const resolution = 2048;
    const cover = new Float32Array(resolution * resolution);

    // Darken the ground under every tree
    for (const tree of treeData) {
        const px = (tree.x / worldSize + 0.5) * resolution;
        const py = (tree.z / worldSize + 0.5) * resolution;
        const radius = Math.max(
            1.1,
            tree.width / worldSize * resolution * 0.75
        );
        const x0 = Math.max(0, Math.floor(px - radius));
        const x1 = Math.min(resolution - 1, Math.ceil(px + radius));
        const y0 = Math.max(0, Math.floor(py - radius));
        const y1 = Math.min(resolution - 1, Math.ceil(py + radius));
        const strength = tree.name === 'palm' ? 0.28 : 0.62;
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const away =
                    Math.hypot(x + 0.5 - px, y + 0.5 - py) / radius;
                if (away >= 1) continue;
                const i = y * resolution + x;

                // Overlapping crowns get darker, but never fully black
                cover[i] +=
                    (1 - cover[i]) * strength * (1 - away * away);
            }
        }
    }
    const pixels = new Uint8Array(cover.length);
    for (let i = 0; i < cover.length; i++) {
        pixels[i] = 255 * (1 - cover[i]);
    }
    const texture = new THREE.DataTexture(
        pixels,
        resolution,
        resolution,
        THREE.RedFormat
    );
    texture.flipY = false;
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    const originalShader = material.onBeforeCompile;
    const canopyStrength = {
        value: 0.85
    };

    // Blend the canopy shadows into the terrain
    material.onBeforeCompile = function (shader, renderer) {
        originalShader.call(this, shader, renderer);
        shader.uniforms.canopyMap = {
            value: texture
        };
        shader.uniforms.canopySize = {
            value: worldSize
        };
        shader.uniforms.canopyStrength = canopyStrength;
        shader.fragmentShader = `
            uniform sampler2D canopyMap;
            uniform float canopySize;
            uniform float canopyStrength;
        ` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
            'diffuseColor.rgb *= ground;',
            `
            // Up close you see dark, damp soil between the plants
            float soil = 1.0 - smoothstep(
                0.02,
                0.14,
                length(vViewPosition)
            );
            ground *= mix(
                vec3(1.0),
                vec3(0.86, 0.74, 0.55),
                soil * (mixAmount.x + mixAmount.w)
            );

            #ifdef CANOPY_SHADE
            vec2 canopyUV =
                terrainPosition.xz / canopySize + 0.5;
            float canopyLight = texture2D(
                canopyMap,
                canopyUV
            ).r;
            float cover = 1.0 - canopyLight;
            cover *= canopyStrength;

            // Nearby trees already cast real shadows
            float nearby = 1.0 - smoothstep(
                0.15,
                0.5,
                length(vViewPosition)
            );
            cover *= 1.0 - nearby * 0.7;
            vec3 forestTint = vec3(
                0.68,
                0.80,
                0.66
            );
            ground *= mix(
                vec3(1.0),
                forestTint,
                cover
            );
            ground *= 1.0 - cover * 0.65;
            #endif
            diffuseColor.rgb *= ground;
            `
        );
    };
    material.customProgramCacheKey = () =>
        'island-terrain-canopy-v5';
    setStrength(canopyStrength.value);

    // 0 removes the shade from the shader, so it costs nothing
    function setStrength(value) {
        if (value > 0) material.defines.CANOPY_SHADE = '';
        else delete material.defines.CANOPY_SHADE;
        material.needsUpdate = true;
        canopyStrength.value = THREE.MathUtils.clamp(
            value,
            0,
            1
        );
    }

    function dispose() {
        texture.dispose();
    }
    console.log(`Canopy generated for ${treeData.length} trees`);
    return {
        texture,
        setStrength,
        dispose
    };
}