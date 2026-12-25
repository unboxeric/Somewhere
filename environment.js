import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export function createEnvironment(scene, renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;

    const sky = new Sky();

    sky.scale.setScalar(400);

    scene.add(sky);

    const uniforms = sky.material.uniforms;

    uniforms.turbidity.value = 4;
    uniforms.rayleigh.value = 1.8;
    uniforms.mieCoefficient.value = 0.005;
    uniforms.mieDirectionalG.value = 0.8;

    const sunPosition = new THREE.Vector3();

    const elevation = 24;
    const azimuth = 135;

    const phi = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);

    sunPosition.setFromSphericalCoords(1, phi, theta);

    uniforms.sunPosition.value.copy(sunPosition);

    const sun = new THREE.DirectionalLight(0xffebcb, 3);

    sun.position.copy(sunPosition).multiplyScalar(80);
    sun.castShadow = true;

    sun.shadow.mapSize.set(2048, 2048);

    sun.shadow.camera.left = -50;
    sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 50;
    sun.shadow.camera.bottom = -50;

    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 180;

    sun.shadow.bias = -0.0002;
    sun.shadow.normalBias = 0.02;
    sun.shadow.camera.updateProjectionMatrix();

    scene.add(sun);

    const hemisphere = new THREE.HemisphereLight(
        0xc6e4ff,
        0x73634b,
        1.15
    );

    scene.add(hemisphere);

    scene.fog = new THREE.FogExp2(0xb5d7e5, 0.004);

    return {
        sky,
        sun,
        sunPosition
    };
}