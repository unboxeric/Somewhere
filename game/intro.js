import * as THREE from 'three';
import { cloudDesign } from '../rendering/clouds.js';
import { toWorld } from '../world/scale.js';
import { createIntroScreen } from './introScreen.js';
import { createStormSound } from './stormSound.js';
import { opening } from './words.js';

const { degToRad, radToDeg, lerp, clamp } = THREE.MathUtils;
const storm = {
    x: -24, z: 3.5, lookX: 3.4, lookZ: -4.5, height: 5, hour: 19.1, clouds: 0.8
};
const crash = 8;
const boatLeaves = 15.8;
const end = 34;
const lightning = [2.5, 2.68, 5.3, 5.42, 5.75, 7.6];

const poses = [
    { at: 8, up: 0.24, turn: 4, tilt: 5, roll: 74, zoom: 1 },
    { at: 16, up: 0.24, turn: 2, tilt: 5, roll: 70, zoom: 1 },
    { at: 20.4, up: 0.3, turn: -7, tilt: 4, roll: 62, zoom: 1.15 },
    { at: 22.6, up: 0.72, turn: -4, tilt: -34, roll: 12, zoom: 1 },
    { at: 24.2, up: 0.95, turn: 3, tilt: -22, roll: -7, zoom: 1 },
    { at: 26.2, up: 1.68, turn: 2, tilt: 1, roll: 0, zoom: 1 },
    { at: 28.8, up: 1.68, turn: 0, tilt: 7, roll: 0, zoom: 1.75 },
    { at: 31.4, up: 1.68, turn: 0, tilt: 7, roll: 0, zoom: 1.8 },
    { at: end, up: 1.68, turn: 0, tilt: 0, roll: 0, zoom: 1 }
];

const lids = [
    [0, 3], [7.95, 3], [8, 0], [11.4, 0], [12.6, 0.42], [13.1, 0.12],
    [14.6, 0.75], [15.5, 0.75], [15.8, 0], [16.4, 0.95], [18.5, 3]
];
const blur = [[8, 1.8], [12, 1.5], [15.6, 0.5], [16.4, 0.7], [19, 0]];
const bars = [[8, 0], [11, 1], [31.5, 1], [33.6, 0]];

function read(list, time) {
    const i = list.findIndex(([at]) => at > time);
    if (i === 0) return list[0][1];
    if (i < 0) return list.at(-1)[1];
    const [from, a] = list[i - 1];
    const [to, b] = list[i];
    return lerp(a, b, THREE.MathUtils.smoothstep(time, from, to));
}
export function createIntro({
    camera, narrator, setHour, sendBoat, hour = 6.7, volume = 0.6
}) {
    const screen = createIntroScreen();
    const sound = createStormSound(volume);
    const last = new THREE.Vector3();
    const look = new THREE.Euler(0, 0, 0, 'YXZ');
    const pose = {};
    let lastTurn = 0;
    let lens = 52;
    let weather = 0;
    let time = 0;
    let playing = false;
    let onDone = null;
    let steps = [];

    const createSteps = () => [
        ...opening.map(({ at, say }) => ({ at, run: () => narrator.say(say) })),
        ...lightning.map((at) => ({ at, run: sound.thunder })),
        { at: crash - 0.1, run: sound.crash },
        { at: crash, run: land, needed: true },
        { at: boatLeaves, run: sendBoat, needed: true }
    ].sort((a, b) => a.at - b.at);

    function land() {
        cloudDesign.coverage = weather;
        setHour(hour);
    }

    function setCamera(up, turn, tilt, roll, zoom) {
        look.set(degToRad(tilt), lastTurn + degToRad(turn), degToRad(roll));
        camera.quaternion.setFromEuler(look);
        camera.position.copy(last);
        camera.position.y += toWorld(up - 1.68);
        setZoom(zoom);
    }

    function setZoom(zoom) {
        const fov = radToDeg(
            Math.atan(Math.tan(degToRad(lens / 2)) / zoom)
        ) * 2;
        if (Math.abs(camera.fov - fov) < 0.001) return;
        camera.fov = fov;
        camera.updateProjectionMatrix();
    }

    function showStorm() {
        const shake = Math.max(0, time - crash + 0.7) * 6;
        const jump = (speed) => Math.sin(time * speed) * shake;
        look.set(
            degToRad(3 + Math.sin(time * 1.25) * 6 + jump(47)),
            Math.atan2(storm.x - storm.lookX, storm.z - storm.lookZ)
                + degToRad(Math.sin(time * 0.6) * 5),
            degToRad(Math.sin(time * 0.95 + 1) * 13 + jump(61))
        );
        camera.quaternion.setFromEuler(look);
        camera.position.set(
            storm.x, toWorld(storm.height + Math.sin(time * 1.25 - 1) * 2.2), storm.z
        );
        setZoom(1);
    }

    function showWakingUp() {
        const i = Math.max(1, poses.findIndex(({ at }) => at > time));
        const from = poses[i - 1];
        const to = poses[i];
        const part = THREE.MathUtils.smootherstep(time, from.at, to.at);
        for (const name of ['up', 'turn', 'tilt', 'roll', 'zoom']) {
            pose[name] = lerp(from[name], to[name], part);
        }

        const breath = Math.sin(time * 1.7) * clamp((end - time) / 4, 0, 1);
        setCamera(
            pose.up + breath * 0.012, pose.turn, pose.tilt + breath * 0.5,
            pose.roll, pose.zoom
        );
    }

    function play(done) {
        onDone = done;
        time = 0;
        playing = true;
        lens = camera.fov;
        last.copy(camera.position);
        lastTurn = look.setFromQuaternion(camera.quaternion, 'YXZ').y;
        weather = cloudDesign.coverage;
        cloudDesign.coverage = storm.clouds;
        setHour(storm.hour);
        steps = createSteps();
        narrator.clear();
        sound.start();
        screen.show();
        update(0);
    }

    function finish() {
        playing = false;
        setCamera(1.68, 0, 0, 0, 1);
        screen.hide();
        sound.stop();
        onDone?.();
    }

    function skip() {
        if (!playing) return;
        for (const { run, needed } of steps) if (needed) run();
        steps = [];
        narrator.clear();
        narrator.say(opening.at(-1).say);
        finish();
    }

    function update(delta) {
        if (!playing) return;
        time += Math.min(delta, 0.1);
        while (steps.length && steps[0].at <= time) steps.shift().run();
        if (time >= end) {
            finish();
            return;
        }
        if (time < crash) showStorm();
        else showWakingUp();
        let flash = 0;
        for (const at of lightning) {
            if (time > at) flash += Math.exp((at - time) * 9);
        }
        screen.set('flash', time < crash ? Math.min(flash, 1) * 0.75 : 0);
        screen.set('lids', read(lids, time));
        screen.set('blur', time < crash ? 0 : read(blur, time));
        screen.set('bars', read(bars, time));
        screen.drawRain(delta, time < crash ? 1 : 0);
    }
    return { play, skip, update, get playing() { return playing; } };
}
