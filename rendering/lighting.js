import * as THREE from 'three';

export function createLighting(scene, renderer, sunPosition) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.78;

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    // Sunlight
    const sun = new THREE.DirectionalLight(
        0xfff1dc,
        2.65
    );

    sun.position.copy(sunPosition).multiplyScalar(100);

    sun.castShadow = true;

    scene.add(sun);
    scene.add(sun.target);

    // Island shadows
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

    shadow.bias = -0.00008;
    shadow.normalBias = 0.003;
    shadow.radius = 1.5;

    // Light scattered by the atmosphere
    const skyLight = new THREE.HemisphereLight(
        0xc3deff,
        0x665b43,
        0.55
    );

    scene.add(skyLight);

    scene.environmentIntensity = 0.25;

    // Distant haze
    scene.fog = new THREE.FogExp2(
        0x9ebdce,
        0.0032
    );

    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    function refreshShadows() {
        renderer.shadowMap.needsUpdate = true;
    }

    function setExposure(value) {
        renderer.toneMappingExposure = value;
    }

    function dispose() {
        scene.remove(sun);
        scene.remove(sun.target);
        scene.remove(skyLight);

        sun.dispose();
        skyLight.dispose();
    }

    return {
        sun,
        skyLight,
        refreshShadows,
        setExposure,
        dispose
    };
}