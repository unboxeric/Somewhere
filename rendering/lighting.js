import * as THREE from 'three';
import { toWorld } from '../world/scale.js';

// The island shadow map has one pixel for every seven metres. A second
// map follows the player and gives nearby trees sharp shadows. Both
// belong to the same sun, so the shader multiplies them together.
THREE.ShaderChunk.lights_fragment_begin =
    THREE.ShaderChunk.lights_fragment_begin.replace(
        /(getDirectionalLightInfo\( directionalLight, directLight \);)/,
        `$1
        #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX == 0 ) && NUM_DIR_LIGHT_SHADOWS > 1
        if ( receiveShadow ) {
            directLight.color *= getShadow(
                directionalShadowMap[ 1 ],
                directionalLightShadows[ 1 ].shadowMapSize,
                directionalLightShadows[ 1 ].shadowIntensity,
                directionalLightShadows[ 1 ].shadowBias,
                directionalLightShadows[ 1 ].shadowRadius,
                vDirectionalShadowCoord[ 1 ]
            );
        }
        #endif`
    );

export function createLighting(scene, renderer, sunPosition) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.78;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const sun = new THREE.DirectionalLight(
        0xfff1dc,
        2.65
    );
    const direction = sunPosition.clone().normalize();
    sun.position.copy(direction).multiplyScalar(100);
    sun.castShadow = true;
    scene.add(sun);
    scene.add(sun.target);
    const shadow = sun.shadow;
    shadow.mapSize.set(2048, 2048);
    const camera = shadow.camera;
    camera.left = -32;
    camera.right = 32;
    camera.top = 32;
    camera.bottom = -32;
    camera.near = 45;
    camera.far = 155;
    camera.updateProjectionMatrix();
    shadow.bias = -0.0009;
    shadow.normalBias = 0.012;
    shadow.radius = 1.5;

    // Sharp shadows around the player. This light adds no brightness.
    const closeSun = new THREE.DirectionalLight(0xffffff, 0);
    closeSun.castShadow = true;
    scene.add(closeSun);
    scene.add(closeSun.target);
    const reach = toWorld(110);
    const closeShadow = closeSun.shadow;
    closeShadow.mapSize.set(2048, 2048);
    closeShadow.camera.left = -reach;
    closeShadow.camera.right = reach;
    closeShadow.camera.top = reach;
    closeShadow.camera.bottom = -reach;
    closeShadow.camera.near = toWorld(10);
    closeShadow.camera.far = toWorld(900);
    closeShadow.camera.updateProjectionMatrix();
    closeShadow.bias = -0.0006;
    closeShadow.normalBias = toWorld(0.12);
    closeShadow.radius = 1.6;
    shadow.autoUpdate = false;
    closeShadow.autoUpdate = false;
    const skyLight = new THREE.HemisphereLight(
        0xd6e4ee,
        0x8d8259,
        0.9
    );
    scene.add(skyLight);
    scene.environmentIntensity = 0.1;
    scene.fog = new THREE.FogExp2(
        0xb9d2e0,
        0.0062
    );
    renderer.shadowMap.autoUpdate = false;
    refreshShadows();

    function refreshShadows() {
        shadow.needsUpdate = true;
        closeShadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = true;
    }
    const step = reach * 2 / 2048 * 8;
    const player = new THREE.Vector3();

    // Drawing the shadows again is slow, so only do it every few metres
    function followCamera(position) {
        if (player.distanceTo(position) < toWorld(4)) return;
        player.copy(position);
        placeCloseSun();
    }

    function placeCloseSun() {
        closeSun.target.position.set(
            Math.round(player.x / step) * step,
            Math.round(player.y / step) * step,
            Math.round(player.z / step) * step
        );
        closeSun.position
            .copy(direction)
            .multiplyScalar(toWorld(450))
            .add(closeSun.target.position);
        closeShadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = true;
    }

    // Shadows and light must always come from the same place, so both
    // move together in small steps of a third of a degree.
    const smallestTurn = Math.cos(THREE.MathUtils.degToRad(0.33));

    function setSun(newDirection, color, intensity) {
        sun.color.copy(color);
        sun.intensity = intensity;
        if (direction.dot(newDirection) > smallestTurn) return;
        direction.copy(newDirection);
        sun.position.copy(direction).multiplyScalar(100);
        placeCloseSun();
        refreshShadows();
    }

    const shadowSizes = { off: 0, low: 1024, high: 2048, ultra: 4096 };

    function setShadows(quality) {
        const pixels = shadowSizes[quality];
        for (const light of [sun, closeSun]) {
            light.castShadow = pixels > 0;
            if (!pixels || light.shadow.mapSize.x === pixels) continue;
            light.shadow.mapSize.set(pixels, pixels);
            light.shadow.map?.dispose();
            light.shadow.map = null;
        }
        refreshShadows();
    }

    function setExposure(value) {
        renderer.toneMappingExposure = value;
    }

    function dispose() {
        scene.remove(sun);
        scene.remove(sun.target);
        scene.remove(closeSun);
        scene.remove(closeSun.target);
        scene.remove(skyLight);
        sun.dispose();
        closeSun.dispose();
        skyLight.dispose();
    }
    return {
        sun,
        skyLight,
        refreshShadows,
        followCamera,
        setSun,
        setShadows,
        setExposure,
        dispose
    };
}