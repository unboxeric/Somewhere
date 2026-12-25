import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';


export function createEnvironment(scene, renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    renderer.outputColorSpace = THREE.SRGBColorSpace;


    // Sky
    const sky = new Sky();

    sky.scale.setScalar(600);

    scene.add(sky);

    const uniforms = sky.material.uniforms;

    uniforms.rayleigh.value = 1.8;
    uniforms.mieCoefficient.value = 0.01;
    uniforms.mieDirectionalG.value = 0.8;


    // Sun position
    const elevation = 33;
    const azimuth = 135;

    const phi = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);

    const sunPosition = new THREE.Vector3();

    sunPosition.setFromSphericalCoords(1, phi, theta);

    uniforms.sunPosition.value.copy(sunPosition);


    // Sunlight
    const sun = new THREE.DirectionalLight(0xffebcb, 3);

    sun.position.copy(sunPosition).multiplyScalar(80);

    sun.castShadow = true;

    sun.shadow.mapSize.set(2048, 2048);

    const shadowCamera = sun.shadow.camera;

    shadowCamera.left = -50;
    shadowCamera.right = 50;
    shadowCamera.top = 50;
    shadowCamera.bottom = -50;

    shadowCamera.near = 1;
    shadowCamera.far = 180;

    shadowCamera.updateProjectionMatrix();

    sun.shadow.bias = -0.0002;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 2;

    scene.add(sun);


    // Light reflected from the sky and ground
    const hemisphere = new THREE.HemisphereLight(
        0xc6e4ff,
        0x73634b,
        2.05
    );

    scene.add(hemisphere);


    // Distant atmospheric haze
    scene.fog = new THREE.FogExp2(0xb5d7e5, 0.0055);

    return { sky, sun, sunPosition };
}