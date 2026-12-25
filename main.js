import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// WORLD 

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x9edbf1);

scene.fog = new THREE.Fog(
    0x9edbf1,
    80,
    220
);

// CAMERA

const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.1,
    500
);

camera.position.set(35, 30, 45);

// RENDERER

const renderer = new THREE.WebGLRenderer({
    canvas: document.querySelector('#game'),
    antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// CAMERA CONTROLS

const controls = new OrbitControls(
    camera,
    renderer.domElement
);

controls.enableDamping = true;
controls.dampingFactor = 0.05;

controls.minDistance = 12;
controls.maxDistance = 120;

controls.maxPolarAngle = Math.PI / 2 - 0.12;

controls.enablePan = false;

// SUNLIGHT

const sun = new THREE.DirectionalLight(
    0xffedce,
    2.5
);

sun.position.set(40, 60, 30);
sun.castShadow = true;

sun.shadow.mapSize.set(2048, 2048);

sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;

scene.add(sun);

// SKY LIGHT

const skyLight = new THREE.HemisphereLight(
    0xdff5ff,
    0xb7a582,
    1.5
);

scene.add(skyLight);

// OCEAN

const oceanGeometry = new THREE.PlaneGeometry(
    600,
    600
);

const oceanMaterial = new THREE.MeshStandardMaterial({
    color: 0x32bcbc,
    roughness: 0.35,
    metalness: 0.05
});

const ocean = new THREE.Mesh(
    oceanGeometry,
    oceanMaterial
);

ocean.rotation.x = -Math.PI / 2;
ocean.receiveShadow = true;

scene.add(ocean);

// SAND

const sandGeometry = new THREE.CylinderGeometry(
    18,
    22,
    3,
    64
);

const sandMaterial = new THREE.MeshStandardMaterial({
    color: 0xebd6a0,
    roughness: 1
});

const sand = new THREE.Mesh(
    sandGeometry,
    sandMaterial
);

sand.position.y = 0;

sand.castShadow = true;
sand.receiveShadow = true;

scene.add(sand);

// GRASS

const grassGeometry = new THREE.CylinderGeometry(
    14,
    17,
    2,
    64
);

const grassMaterial = new THREE.MeshStandardMaterial({
    color: 0x79b869,
    roughness: 1
});

const grass = new THREE.Mesh(
    grassGeometry,
    grassMaterial
);

grass.position.y = 2;

grass.castShadow = true;
grass.receiveShadow = true;

scene.add(grass);

// GAME LOOP

function animate() {
    requestAnimationFrame(animate);

    controls.update();

    renderer.render(scene, camera);
}

animate();

// WINDOW RESIZING

window.addEventListener('resize', () => {

    camera.aspect =
        window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );
});