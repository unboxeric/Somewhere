import * as THREE from 'three';
import { toWorld } from '../world/scale.js';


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
        0xc3deff,
        0x665b43,
        0.55
    );

    scene.add(skyLight);

    scene.environmentIntensity = 0.25;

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

    function followCamera(position) {
        closeSun.target.position.set(
            Math.round(position.x / step) * step,
            Math.round(position.y / step) * step,
            Math.round(position.z / step) * step
        );

        closeSun.position
            .copy(sunPosition)
            .normalize()
            .multiplyScalar(toWorld(450))
            .add(closeSun.target.position);

        closeShadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = true;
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
        setExposure,
        dispose
    };
}