import * as THREE from 'three';
import Stats from 'stats.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { createSky } from './rendering/sky.js';
import { createLighting } from './rendering/lighting.js';
import { createEffects } from './rendering/effects.js';

import { createTerrain } from './world/terrain.js';
import { createOcean } from './world/ocean.js';
import { createGround } from './world/ground.js';
import { createImpostors } from './world/impostors.js';
import { createForest } from './world/forest.js';
import { createGrass } from './world/grass.js';
import { createCanopy } from './world/canopy.js';
import { createExploration } from './world/exploration.js';
import { createTreeData } from './world/treeData.js';

import {
    createDetailTexture,
    createTerrainMaterial
} from './world/materials.js';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
    52,
    window.innerWidth / window.innerHeight,
    0.5,
    1400
);

const renderer = new THREE.WebGLRenderer({
    canvas: document.querySelector('#game'),
    powerPreference: 'high-performance',
    antialias: false
});

let pixelRatio = 1.5;

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, pixelRatio)
);

renderer.setSize(
    window.innerWidth,
    window.innerHeight
);

renderer.info.autoReset = false;


const controls = new OrbitControls(
    camera,
    renderer.domElement
);

controls.enableDamping = true;
controls.dampingFactor = 0.05;

controls.minDistance = 0.025;
controls.maxDistance = 120;

controls.maxPolarAngle = Math.PI * 0.46;
controls.screenSpacePanning = false;

function setView(x, y, z, targetY, targetZ) {
    camera.position.set(x, y, z);

    controls.target.set(1, targetY, targetZ);

    controls.update();
}

setView(36, 36, 43, 0, -1);

// Performance counter

const stats = new Stats();

stats.showPanel(0);

document.body.appendChild(stats.dom);

// Loading messages

const message = document.createElement('div');

message.style.cssText = `
    position: fixed;
    bottom: 16px;
    left: 16px;
    padding: 10px 14px;
    background: #10212bdd;
    color: white;
    font: 14px system-ui;
    border-radius: 8px;
    pointer-events: none;
`;

document.body.appendChild(message);

message.textContent = 'Loading island...';

let benchmark = null;

function measurePerformance(time) {
    if (!benchmark) return;

    if (benchmark.start === null) {
        benchmark.start = time;
        return;
    }

    benchmark.frames++;

    const elapsed = time - benchmark.start;

    if (elapsed < 10000) return;

    const fps = (
        benchmark.frames * 1000 / elapsed
    ).toFixed(1);

    const { calls, triangles } = renderer.info.render;

    message.textContent =
        `${fps} FPS · ${calls} draw calls · ` +
        `${triangles.toLocaleString()} triangles`;

    console.table({
        'Average FPS': fps,
        'Frame time': (1000 / fps).toFixed(2) + ' ms',
        'Draw calls': calls,
        'Triangles': triangles,
        'Textures': renderer.info.memory.textures,
        'Geometries': renderer.info.memory.geometries,
        'Pixel ratio': renderer.getPixelRatio()
    });

    benchmark = null;
}


async function start() {
    message.textContent = 'Creating sky and lighting...';

    const sky = createSky(scene, renderer);

    const lighting = createLighting(
        scene,
        renderer,
        sky.sunPosition
    );

    message.textContent = 'Generating terrain...';

    const [island, material] = await Promise.all([
        createTerrain(),
        createTerrainMaterial()
    ]);

    const {
        geometry,
        waterDistance
    } = island;


    const terrain = new THREE.Mesh(
        geometry,
        material
    );

    terrain.castShadow = true;
    terrain.receiveShadow = true;

    message.textContent = 'Creating ocean...';

    const detail = createDetailTexture();

    const ocean = createOcean(
        waterDistance,
        detail,
        sky.sunPosition
    );

    message.textContent = 'Generating vegetation...';

    const ground = createGround(geometry);
    const treeData = createTreeData(ground);

    const impostors = await createImpostors(treeData);

    const canopy = createCanopy(
        treeData,
        material
    );

    // Detailed trees

    message.textContent = 'Loading forest models...';

    const detailedForest = await createForest(
        treeData,
        impostors
    );

    const grass = createGrass(ground);

    scene.add(
        terrain,
        grass.mesh,
        ocean,
        impostors.group,
        detailedForest.forest
    );

    lighting.refreshShadows();

     // Exploration Camera

    const exploration = createExploration(
        camera,
        controls,
        renderer,
        terrain
    );

    let previousTime = performance.now();

    // Graphics Settings

    const effects = createEffects(
        renderer,
        scene,
        camera
    );

    let useEffects = true;
    let bloom = false;
    let grading = true;
    let smoothing = true;
    let canopyEnabled = true;

    effects.setBloom(bloom);
    effects.setGrading(grading);
    effects.setAntialiasing(smoothing);

    function resize() {
        camera.aspect =
            window.innerWidth / window.innerHeight;

        camera.updateProjectionMatrix();

        renderer.setPixelRatio(
            Math.min(
                window.devicePixelRatio,
                pixelRatio
            )
        );

        renderer.setSize(
            window.innerWidth,
            window.innerHeight
        );

        effects.resize();
    }

    resize();

    window.addEventListener('resize', resize);

    // Dev Controlls

    window.addEventListener('keydown', (event) => {
        if (
            event.repeat ||
            event.metaKey ||
            event.ctrlKey ||
            event.altKey
        ) return;

        switch (event.code) {
            case 'Digit1':
                if (!exploration.active) {
                    setView(36, 36, 43, 0, -1);
                }
                break;

            case 'Digit2':
                if (!exploration.active) {
                    setView(9, 6, 10, 1.5, -6);
                }
                break;

            case 'Digit3':
                if (!exploration.active) {
                    setView(6, 2.8, 2, 1, -5);
                }
                break;

            case 'KeyP':
                useEffects = !useEffects;
                break;

            case 'KeyL':
                bloom = !bloom;
                effects.setBloom(bloom);
                break;

            case 'KeyG':
                grading = !grading;
                effects.setGrading(grading);
                break;

            case 'KeyM':
                smoothing = !smoothing;
                effects.setAntialiasing(smoothing);
                break;

            case 'KeyT':
                impostors.group.visible =
                    !impostors.group.visible;
                break;

            case 'KeyY':
                detailedForest.setVisible(
                    !detailedForest.forest.visible
                );
                break;

            case 'KeyH':
                canopyEnabled = !canopyEnabled;

                canopy.setStrength(
                    canopyEnabled ? 0.85 : 0
                );

                break;

            case 'KeyQ':
                pixelRatio =
                    pixelRatio === 1.5 ? 1 : 1.5;

                resize();
                break;

            case 'KeyF':
                stats.dom.style.display =
                    stats.dom.style.display === 'none'
                        ? 'block'
                        : 'none';

                return;

            case 'KeyB':
                benchmark = {
                    start: null,
                    frames: 0
                };

                message.hidden = false;

                message.textContent =
                    'Measuring for 10 seconds...';

                return;

            case 'Escape':
                benchmark = null;
                message.hidden = true;
                return;

            default:
                return;
        }

        benchmark = null;
        message.hidden = false;

        const active = [
            bloom && 'Bloom',
            grading && 'Colour',
            smoothing && 'SMAA'
        ];

        const label = useEffects
            ? active.filter(Boolean).join(' + ') || 'Output only'
            : 'Effects off';

        message.textContent =
            `${label} · Pixel ratio ${renderer.getPixelRatio()}`;
    });

    message.hidden = true;

    console.log('World loaded');

    console.table({
        'Tree records': treeData.length,
        'Terrain vertices': geometry.attributes.position.count,
        'Terrain triangles': geometry.drawRange.count / 3
    });

    let previousTerrainDetail = -1;
    let previousForest = -1;

    // Game Loop

    renderer.setAnimationLoop((time) => {
        stats.begin();

        const delta = Math.max(
            0,
            (time - previousTime) / 1000
        );

        previousTime = time;

        if (exploration.active) {
            exploration.update(delta);
        } else {
            controls.update();
        }

        // Adjust Depth

        const cameraDistance = exploration.active
            ? 0.1
            : controls.getDistance();

        const near = exploration.active
            ? 0.001
            : THREE.MathUtils.clamp(
                cameraDistance * 0.025,
                0.001,
                1.5
            );

        if (camera.near !== near) {
            camera.near = near;
            camera.updateProjectionMatrix();
        }

        const seconds = time / 1000;

        sky.update(seconds);

        ocean.material.uniforms.time.value = seconds;

        // Vegetation

        impostors.update(camera);
        grass.update(camera);
        detailedForest.setTime(seconds);

        if (detailedForest.forest.visible) {
            detailedForest.update(camera);
        }

        if (detailedForest.version !== previousForest) {
            lighting.followCamera(camera.position);

            previousForest = detailedForest.version;
        }

        // Terrain

        terrain.geometry.userData.updateDetail(
            cameraDistance
        );

        const currentDetail =
            terrain.geometry.drawRange.start;

        if (currentDetail !== previousTerrainDetail) {
            lighting.refreshShadows();

            previousTerrainDetail = currentDetail;
        }

        // Render

        renderer.info.reset();

        if (useEffects) {
            effects.render();
        } else {
            renderer.render(scene, camera);
        }

        measurePerformance(time);

        stats.end();
    });
}

start().catch(error => {
    console.error('Failed to load world:', error);

    message.hidden = false;

    message.textContent =
        error.message || 'Could not load the island';
});