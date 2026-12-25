import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import Stats from 'stats.js';

import { createEnvironment } from './environment.js';
import { createTerrain } from './world/terrain.js';
import { createOcean } from './world/ocean.js';
import { createVegetation } from './world/vegetation.js';
import {
    createDetailTexture,
    createTerrainMaterial
} from './world/materials.js';


const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
    52,
    window.innerWidth / window.innerHeight,
    0.05,
    1400
);

camera.position.set(36, 36, 43);


const renderer = new THREE.WebGLRenderer({
    canvas: document.querySelector('#game'),
    antialias: true,
    powerPreference: 'high-performance'
});

let pixelRatio = 1.5;

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, pixelRatio)
);

renderer.setSize(window.innerWidth, window.innerHeight);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

// The island doesn't move, so its shadows can be reused
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;


// Camera controls
const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;
controls.dampingFactor = 0.05;

controls.minDistance = 6;
controls.maxDistance = 120;

controls.maxPolarAngle = Math.PI * 0.46;
controls.screenSpacePanning = false;

controls.target.set(1, 0, -1);
controls.update();


// Performance monitor
const stats = new Stats();

stats.showPanel(0);
document.body.appendChild(stats.dom);


const environment = createEnvironment(scene, renderer);

let ocean;
let vegetation;


// Load the island
async function loadWorld() {
    const {
        geometry,
        waterDistance,
        treePositions
    } = await createTerrain();

    const detail = createDetailTexture();
    const material = createTerrainMaterial(detail);

    const terrain = new THREE.Mesh(geometry, material);

    terrain.castShadow = true;
    terrain.receiveShadow = true;

    scene.add(terrain);

    ocean = createOcean(
        waterDistance,
        detail,
        environment.sunPosition
    );

    scene.add(ocean);

    vegetation = createVegetation(geometry, treePositions);

    scene.add(vegetation.trees);

    renderer.shadowMap.needsUpdate = true;

    console.log('World loaded');
    console.log('Trees:', vegetation.trees.count);
    console.log('Terrain triangles:', geometry.index.count / 3);
}


// Temporary controls for testing
window.addEventListener('keydown', (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey) return;

    switch (event.code) {
        case 'KeyF':
            stats.dom.style.display =
                stats.dom.style.display === 'none' ? 'block' : 'none';
            break;

        case 'KeyT':
            if (vegetation) {
                vegetation.trees.visible = !vegetation.trees.visible;
            }
            break;

        case 'KeyQ':
            pixelRatio = pixelRatio === 1.5 ? 1 : 1.5;
            resize();
            break;

        case 'Digit1':
            camera.position.set(36, 36, 43);
            controls.target.set(1, 0, -1);
            controls.update();
            break;

        case 'Digit2':
            camera.position.set(9, 6, 10);
            controls.target.set(1, 1.5, -6);
            controls.update();
            break;
    }
});


// Render the world
function animate(time) {
    stats.begin();

    controls.update();

    if (ocean) {
        ocean.material.uniforms.time.value = time * 0.001;
    }

    if (vegetation) {
        vegetation.update(controls.getDistance());
    }

    renderer.render(scene, camera);

    stats.end();
}

renderer.setAnimationLoop(animate);


function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, pixelRatio)
    );

    renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', resize);


loadWorld().catch(error => {
    console.error('Failed to load world:', error);
});