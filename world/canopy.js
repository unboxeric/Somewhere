import * as THREE from 'three';
import { worldSize } from './scale.js';


export function createCanopy(vegetation, material) {
    const resolution = 2048;

    const canvas = document.createElement('canvas');

    canvas.width = resolution;
    canvas.height = resolution;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, resolution, resolution);

    const matrix = new THREE.Matrix4();

    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    const pixelsPerUnit = resolution / worldSize;

    let invalidTrees = 0;
    let validTrees = 0;


    // Draw soft shadows beneath the trees
    function drawCanopy(x, z, width, height) {
        if (
            !Number.isFinite(x) ||
            !Number.isFinite(z) ||
            !Number.isFinite(width) ||
            !Number.isFinite(height) ||
            width <= 0 ||
            height <= 0
        ) {
            invalidTrees++;
            return;
        }

        const px = (x / worldSize + 0.5) * resolution;
        const py = (z / worldSize + 0.5) * resolution;

        const radius = Math.max(
            1.5,
            width * pixelsPerUnit * 0.85
        );

        const strength = THREE.MathUtils.clamp(
            height * 2.8,
            0.12,
            0.38
        );

        if (
            !Number.isFinite(px) ||
            !Number.isFinite(py) ||
            !Number.isFinite(radius) ||
            !Number.isFinite(strength)
        ) {
            invalidTrees++;
            return;
        }

        const gradient = ctx.createRadialGradient(
            px,
            py,
            0,
            px,
            py,
            radius
        );

        gradient.addColorStop(
            0,
            `rgba(0, 0, 0, ${strength})`
        );

        gradient.addColorStop(
            0.45,
            `rgba(0, 0, 0, ${strength * 0.72})`
        );

        gradient.addColorStop(
            1,
            'rgba(0, 0, 0, 0)'
        );

        ctx.fillStyle = gradient;

        ctx.fillRect(
            px - radius,
            py - radius,
            radius * 2,
            radius * 2
        );

        validTrees++;
    }


    // Read each tree's position and size
    vegetation.traverse((mesh) => {
        if (!mesh.isInstancedMesh) return;

        const total = Math.min(
            mesh.userData.total ?? mesh.count,
            mesh.instanceMatrix.count
        );

        for (let i = 0; i < total; i++) {
            mesh.getMatrixAt(i, matrix);

            matrix.decompose(
                position,
                rotation,
                scale
            );

            drawCanopy(
                position.x,
                position.z,
                scale.x,
                scale.y
            );
        }
    });


    const texture = new THREE.CanvasTexture(canvas);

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
            vec2 canopyUV =
                terrainPosition.xz / canopySize + 0.5;

            float canopyLight = texture2D(
                canopyMap,
                canopyUV
            ).r;

            float cover = 1.0 - canopyLight;

            cover *= canopyStrength;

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

            diffuseColor.rgb *= ground;
            `
        );
    };


    material.customProgramCacheKey = () =>
        'island-terrain-canopy-v2';

    material.needsUpdate = true;


    function setStrength(value) {
        canopyStrength.value = THREE.MathUtils.clamp(
            value,
            0,
            1
        );
    }


    function dispose() {
        texture.dispose();
    }


    console.log(`Canopy generated for ${validTrees} trees`);

    if (invalidTrees > 0) {
        console.warn(`Skipped ${invalidTrees} invalid trees`);
    }


    return {
        texture,
        setStrength,
        dispose
    };
}