import * as THREE from 'three';


export function createLighting(scene, renderer, sunPosition) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;


    // Afternoon sunlight
    const sun = new THREE.DirectionalLight(0xffefd6, 3.2);

    sun.position.copy(sunPosition).multiplyScalar(100);

    sun.castShadow = true;

    scene.add(sun);
    scene.add(sun.target);


    // Keep the shadow map focused on the island
    const shadow = sun.shadow;

    shadow.mapSize.set(2048, 2048);

    const camera = shadow.camera;

    camera.left = -40;
    camera.right = 40;
    camera.top = 40;
    camera.bottom = -40;

    camera.near = 1;
    camera.far = 200;

    camera.updateProjectionMatrix();

    shadow.bias = -0.00015;
    shadow.normalBias = 0.015;
    shadow.radius = 2;


    // Keep shaded vegetation visible
    const skyLight = new THREE.HemisphereLight(
        0xc9e5ff,
        0x8b795a,
        0.85
    );

    scene.add(skyLight);


    // Atmospheric haze
    scene.fog = new THREE.FogExp2(
        0xb8d7e6,
        0.0045
    );


    // Only recalculate shadows when needed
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

        sun.shadow.dispose();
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