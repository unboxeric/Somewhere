import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';


export function createSky(scene, renderer) {
    const sky = new Sky();

    sky.scale.setScalar(600);

    const uniforms = sky.material.uniforms;


    // Tropical afternoon
    const elevation = 38;
    const azimuth = 135;

    const sunPosition = new THREE.Vector3();

    sunPosition.setFromSphericalCoords(
        1,
        THREE.MathUtils.degToRad(90 - elevation),
        THREE.MathUtils.degToRad(azimuth)
    );

    uniforms.sunPosition.value.copy(sunPosition);


    // Atmosphere
    uniforms.rayleigh.value = 1.2;
    uniforms.mieCoefficient.value = 0.003;
    uniforms.mieDirectionalG.value = 0.82;

    uniforms.absorptionScale.value = 1;

    uniforms.showSunDisc.value = 1;
    uniforms.sunSize.value = 1;


    // Clouds
    uniforms.cloudCoverage.value = 0.35;
    uniforms.cloudDensity.value = 0.45;
    uniforms.cloudElevation.value = 0.55;
    uniforms.cloudScale.value = 0.0002;
    uniforms.cloudSpeed.value = 0.00002;


    // Capture the sky for indirect lighting
    const skyScene = new THREE.Scene();

    skyScene.add(sky);

    const generator = new THREE.PMREMGenerator(renderer);

    const environmentMap = generator.fromScene(
        skyScene,
        0.04,
        0.1,
        1400,
        { size: 256 }
    );

    scene.environment = environmentMap.texture;
    scene.environmentIntensity = 0.35;

    generator.dispose();

    scene.add(sky);


    function update(time) {
        uniforms.time.value = time;
    }

    function dispose() {
        scene.remove(sky);
        scene.environment = null;

        environmentMap.dispose();
        sky.geometry.dispose();
        sky.material.dispose();
    }

    return {
        sky,
        sunPosition,
        update,
        dispose
    };
}