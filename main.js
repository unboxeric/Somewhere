import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import Stats from 'stats.js';

import { createTerrain } from './terrain.js';
import { createEnvironment } from './environment.js';


const scene = new THREE.Scene();


const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);

camera.position.set(35, 22, 45);


const renderer = new THREE.WebGLRenderer({
    canvas: document.querySelector('#game'),
    antialias: true,
    powerPreference: 'high-performance'
});

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 1.5)
);

renderer.setSize(window.innerWidth, window.innerHeight);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

renderer.outputColorSpace = THREE.SRGBColorSpace;


// Performance monitor
const stats = new Stats();

stats.showPanel(0);
document.body.appendChild(stats.dom);

window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyF' && !event.repeat) {
        stats.dom.style.display =
            stats.dom.style.display === 'none'
                ? 'block'
                : 'none';
    }
});


// Camera controls
const controls = new OrbitControls(
    camera,
    renderer.domElement
);

controls.enableDamping = true;
controls.dampingFactor = 0.05;

controls.minDistance = 5;
controls.maxDistance = 150;

controls.maxPolarAngle = Math.PI / 2 - 0.05;

controls.enablePan = false;


// Atmosphere
const environment = createEnvironment(scene, renderer);


// Temporary ocean
const oceanGeometry = new THREE.PlaneGeometry(600, 600);

const oceanMaterial = new THREE.MeshStandardMaterial({
    color: 0x168eac,
    roughness: 0.25,
    metalness: 0
});

const ocean = new THREE.Mesh(
    oceanGeometry,
    oceanMaterial
);

ocean.rotation.x = -Math.PI / 2;
ocean.receiveShadow = true;

scene.add(ocean);


// Island
createTerrain()
    .then(terrain => {
        scene.add(terrain);
        renderer.shadowMap.needsUpdate = true;

        console.log('Island loaded');
        console.log(
            'Terrain triangles:',
            terrain.geometry.index.count / 3
        );
    })
    .catch(error => {
        console.error('Terrain failed to load:', error);
    });


// Render loop
function animate() {
    stats.begin();

    controls.update();

    renderer.render(scene, camera);

    stats.end();

    requestAnimationFrame(animate);
}

animate();


window.addEventListener('resize', () => {
    camera.aspect =
        window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, 1.5)
    );

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );
});