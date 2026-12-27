import * as THREE from 'three';
import Stats from 'stats.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { createSky } from './rendering/sky.js';
import { createLighting } from './rendering/lighting.js';
import { createEffects } from './rendering/effects.js';
import { clock, createDaytime } from './rendering/daytime.js';
import { createTiming } from './rendering/timing.js';
import { createQuality } from './rendering/quality.js';

import { createMenu } from './menu/menu.js';
import { createMenuView } from './menu/view.js';
import { design } from './menu/design.js';
import { change, settings } from './world/settings.js';

import { createTerrain } from './world/terrain.js';
import { createOcean } from './world/ocean.js';
import { createGround } from './world/ground.js';
import { createImpostors } from './world/impostors.js';
import { createForest } from './world/forest.js';
import { createGrass } from './world/grass.js';
import { createRocks } from './world/rocks.js';
import { createCanopy } from './world/canopy.js';
import { createPlaces } from './world/places.js';
import { createExploration } from './world/exploration.js';
import { createTreeData } from './world/treeData.js';
import { createSolidTrees } from './world/solidTrees.js';

import {
    createDetailTexture,
    createTerrainMaterial
} from './world/materials.js';

// The menu also shows how far the world has loaded
const menu = createMenu();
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

// Camera controls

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
stats.dom.style.left = 'auto';
stats.dom.style.right = '0';
stats.dom.style.display = 'none';

document.body.appendChild(stats.dom);

// Messages for developers

const message = document.createElement('div');

message.className = 'message';
message.hidden = true;

document.body.appendChild(message);

let benchmark = null;

function measurePerformance(time) {
    if (!benchmark) return;
    if (benchmark.start === null) {
        benchmark.start = time;
        benchmark.previous = time;
        return;
    }
    benchmark.timing.add(time - benchmark.previous);
    benchmark.previous = time;
    if (time - benchmark.start < 10000) return;
    const { average, slowest, fps } = benchmark.timing.results();
    const { calls, triangles } = renderer.info.render;
    message.textContent =
        `${fps.toFixed(1)} FPS · slowest 1%: ${slowest.toFixed(1)} ms · ` +
        `${calls} draw calls · ` +
        `${triangles.toLocaleString()} triangles`;
    console.table({
        'Average FPS': fps.toFixed(1),
        'Frame time': average.toFixed(2) + ' ms',
        'Slowest 1%': slowest.toFixed(2) + ' ms',
        'Draw calls': calls,
        'Triangles': triangles,
        'Textures': renderer.info.memory.textures,
        'Geometries': renderer.info.memory.geometries,
        'Pixel ratio': renderer.getPixelRatio()
    });
    benchmark = null;
}

const mountain = new THREE.Vector3(3.4, 0, -4.5);

// Load the world

async function start() {
    await menu.step('sky');
    const sky = createSky(scene, renderer);
    const lighting = createLighting(
        scene,
        renderer,
        sky.sunPosition
    );
    await menu.step('terrain');
    const [island, material] = await Promise.all([
        createTerrain(),
        createTerrainMaterial()
    ]);
    const {
        geometry,
        waterDistance
    } = island;

    // Terrain
    const terrain = new THREE.Mesh(
        geometry,
        material
    );
    terrain.castShadow = true;
    terrain.receiveShadow = true;

    // Ocean
    await menu.step('ocean');
    const detail = createDetailTexture();
    const ocean = createOcean(
        waterDistance,
        detail,
        sky,
        renderer
    );

    // Sun, moon and time of day
    const daytime = createDaytime(
        scene,
        sky,
        lighting,
        ocean
    );

    // Shared vegetation data
    await menu.step('plants');
    const ground = createGround(geometry);
    const places = createPlaces(ground);
    const treeData = createTreeData(ground);
    const impostors = await createImpostors(treeData);
    const canopy = createCanopy(
        treeData,
        material
    );

    // Detailed trees and ferns
    await menu.step('trees');
    const detailedForest = await createForest(
        treeData,
        impostors
    );
    const grass = createGrass(ground);

    await menu.step('rocks');

    // Beach rocks made in Blender, and rocks for the wild land
    const rocks = await createRocks(ground);
    scene.add(
        terrain,
        grass.mesh,
        rocks.group,
        places.group,
        ocean,
        impostors.group,
        detailedForest.forest
    );
    lighting.refreshShadows();

    // Exploration camera
    const exploration = createExploration(
        camera,
        controls,
        renderer,
        terrain,
        places,
        rocks,
        createSolidTrees(treeData)
    );
    let previousTime = performance.now();

    // Graphics settings
    const effects = createEffects(
        renderer,
        scene,
        camera
    );
    let useEffects = true;

    function resize() {
        camera.aspect =
            window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(
            Math.min(
                window.devicePixelRatio,
                pixelRatio
            ) * settings.resolution
        );
        renderer.setSize(
            window.innerWidth,
            window.innerHeight
        );
        effects.resize();
    }
    window.addEventListener('resize', resize);
    const quality = createQuality({
        camera, effects, lighting, sky, daytime, canopy, grass, stats, resize
    });
    const startHour = clock.hour;

    function setHour(hour) {
        clock.hour = hour;
        daytime.skip(0);
    }

    // What the words in the menu do
    const actions = {
        lockMouse: exploration.lockMouse,
        start() {
            setView(36, 36, 43, 0, -1);
            setHour(startHour);
            quality.useFieldOfView();
            exploration.startAt(design.start);
        },
        resume() {
            if (exploration.active) exploration.lockMouse();
        },
        leave() {
            if (exploration.active) exploration.exit();
            setHour(design.view.hour);
            message.hidden = true;
        }
    };
    const menuView = createMenuView(camera);

    // The browser gives the mouse back when the player presses Esc
    let hadMouse = false;
    document.addEventListener('pointerlockchange', () => {
        const hasMouse = document.pointerLockElement !== null;
        if (hadMouse && !hasMouse && exploration.active) menu.pause();
        hadMouse = hasMouse;
    });

    // Developer controls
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
                change('bloom', !settings.bloom);
                break;
            case 'KeyG':
                change('grading', !settings.grading);
                break;
            case 'KeyM':
                change('edgeFilter', !settings.edgeFilter);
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
                change('canopyShade', !settings.canopyShade);
                break;
            case 'KeyQ':
                pixelRatio =
                    pixelRatio === 1.5 ? 1 : 1.5;
                resize();
                break;

            // Move the clock one hour back or forward
            case 'BracketLeft':
            case 'BracketRight':
                daytime.skip(event.code === 'BracketRight' ? 1 : -1);
                benchmark = null;
                message.hidden = false;
                message.textContent = daytime.label();
                return;
            case 'KeyN':
                change('timeMoves', !settings.timeMoves);
                benchmark = null;
                message.hidden = false;
                message.textContent = daytime.label();
                return;
            case 'KeyF':
                change('showFps', !settings.showFps);
                return;
            case 'KeyB':
                benchmark = {
                    start: null,
                    previous: null,
                    timing: createTiming()
                };
                message.hidden = false;
                message.textContent =
                    'Measuring for 10 seconds...';
                return;
            case 'Escape':
                benchmark = null;
                message.hidden = true;
                menu.pause();
                return;
            default:
                return;
        }
        benchmark = null;
        message.hidden = false;
        const active = [
            settings.bloom && 'Bloom',
            settings.grading && 'Colour',
            settings.edgeFilter && 'SMAA'
        ];
        const label = useEffects
            ? active.filter(Boolean).join(' + ') || 'Output only'
            : 'Effects off';
        message.textContent =
            `${label} · Pixel ratio ${renderer.getPixelRatio()}`;
    });
    console.log('World loaded');
    console.table({
        'Tree records': treeData.length,
        'Terrain vertices': geometry.attributes.position.count,
        'Terrain triangles': geometry.drawRange.count / 3
    });
    let previousTerrainDetail = -1;
    let previousForest = -1;

    // Game loop
    renderer.setAnimationLoop((time) => {
        stats.begin();
        const delta = Math.max(
            0,
            (time - previousTime) / 1000
        );
        previousTime = time;
        if (exploration.active) {
            exploration.update(delta);
        } else if (menu.atTitle) {
            menuView.update(delta);
        } else {
            controls.update();
        }

        // Adjust depth precision
        const orbiting = !exploration.active && !menu.atTitle;
        const cameraDistance = orbiting
            ? controls.getDistance()
            : camera.position.distanceTo(mountain);
        const near = !orbiting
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
        if (!menu.open) daytime.update(delta);
        ocean.material.uniforms.time.value = seconds;

        // Vegetation
        const night = THREE.MathUtils.smoothstep(
            Math.cos(clock.hour / 12 * Math.PI), -0.1, 0.25
        );
        places.update(camera, delta, night);
        impostors.update(camera);
        if (settings.grass) grass.update(camera);
        detailedForest.setTime(seconds);
        if (detailedForest.forest.visible) {
            detailedForest.update(camera);
        }
        if (detailedForest.version !== previousForest) {
            rocks.update(camera);
            lighting.followCamera(camera.position);
            previousForest = detailedForest.version;
        }

        // Terrain detail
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
        menu.countPicture();
        stats.end();
    });
    menu.ready(actions);
    if (menu.atTitle) setHour(design.view.hour);
}

start().catch(error => {
    console.error('Failed to load world:', error);
    menu.fail(error.message || 'Could not load the island');
});