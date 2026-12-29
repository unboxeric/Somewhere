import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metresPerUnit, toWorld } from '../world/scale.js';
import { rewardIcon, rewardText, sumBonuses } from './rewards.js';
import { rewards, ribbonLook, ribbons as plan } from './ribbonList.js';

function createShape() {
    const parts = [];

    function add(shape, colour, swayAt = () => 0) {
        const { position } = shape.attributes;
        const colours = new Float32Array(position.count * 3);
        const sway = new Float32Array(position.count);
        const tint = new THREE.Color(colour);
        for (let i = 0; i < position.count; i++) {
            tint.toArray(colours, i * 3);
            sway[i] = swayAt(position.getY(i));
        }
        shape.deleteAttribute('uv');
        shape.setAttribute('color', new THREE.BufferAttribute(colours, 3));
        shape.setAttribute('sway', new THREE.BufferAttribute(sway, 1));
        parts.push(shape);
    }
    const knot = 0.98;
    add(new THREE.CylinderGeometry(0.018, 0.028, 1.9, 6).translate(0, 0.15, 0), 0x6d5239);
    add(new THREE.SphereGeometry(0.055, 8, 6).translate(0, knot, 0), ribbonLook.colour);
    for (const [side, long] of [[-1, 0.55], [1, 0.42]]) {
        const tail = new THREE.PlaneGeometry(0.1, long, 1, 7);
        tail.translate(0, -long / 2, 0).rotateZ(side * 0.5).translate(0, knot, 0);
        add(tail, ribbonLook.colour, (y) => (knot - y) / long);

        const loop = new THREE.TorusGeometry(0.075, 0.02, 4, 10);
        loop.scale(1, 0.62, 1.6).rotateZ(side * 0.35).translate(side * 0.085, knot + 0.035, 0);
        add(loop, ribbonLook.colour);
    }
    return mergeGeometries(parts.map((part) => part.toNonIndexed()));
}

function createMaterial(time) {
    const material = new THREE.MeshLambertMaterial({
        vertexColors: true, side: THREE.DoubleSide
    });
    material.onBeforeCompile = (shader) => {
        shader.uniforms.time = time;
        shader.vertexShader = `
            attribute float sway;
            uniform float time;
        ` + shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            float own = instanceMatrix[3].x * 37.0 + instanceMatrix[3].z * 11.0;
            float wave = sin(time * 6.0 + own - sway * 4.0);
            transformed.z += sway * (0.16 + wave * 0.11);
            transformed.x += sway * sin(time * 3.7 + own) * 0.05;
            transformed.y += sway * (0.1 + wave * 0.03);
        `);

        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            'totalEmissiveRadiance += diffuseColor.rgb * 0.08;'
        );
    };
    return material;
}

export function createRibbons({ scene, ground, feet, exploration }, onTake) {
    const time = { value: 0 };
    const list = plan.flatMap(({ name, at }) => at.map(([x, z, up = 0]) => ({
        area: name, x, z, isFound: false,
        y: Math.max(ground.heightAt(x, z), 0) + toWorld(up)
    })));
    const mesh = new THREE.InstancedMesh(createShape(), createMaterial(time), list.length);
    mesh.name = 'Ribbons';
    mesh.frustumCulled = false;
    scene.add(mesh);
    const dummy = new THREE.Object3D();
    let bonuses = {};
    let near = null;

    function draw(i) {
        const { x, y, z, isFound } = list[i];
        dummy.position.set(x, y, z);
        dummy.rotation.set(0.06, x * 91, 0.05);
        dummy.scale.setScalar(isFound ? 0 : toWorld(1));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.instanceMatrix.needsUpdate = true;
    }
    const count = () => list.reduce((sum, { isFound }) => sum + isFound, 0);

    function drawAll() {
        list.forEach((_, i) => draw(i));
        bonuses = sumBonuses(rewards.filter(({ at }) => at <= count()));
        near = null;
    }

    function away() {
        near = null;
        const isRiding = exploration.play.vehicle !== null;
        let best = isRiding ? ribbonLook.boatReach : ribbonLook.reach;
        for (const ribbon of list) {
            if (ribbon.isFound) continue;
            const metres = Math.hypot(ribbon.x - feet.x, ribbon.z - feet.z) * metresPerUnit;
            if (metres >= best) continue;
            if (Math.abs(ribbon.y - feet.y) * metresPerUnit > 2.5) continue;
            best = metres;
            near = ribbon;
        }
        return near ? best : Infinity;
    }

    function take() {
        if (!near) return;
        near.isFound = true;
        drawAll();
        onTake(rewards.find(({ at }) => at === count()));
    }

    const nameOf = ({ x, z }) => `${x} ${z}`;
    const save = () => list.filter(({ isFound }) => isFound).map(nameOf);

    function load(saved = []) {
        for (const ribbon of list) ribbon.isFound = saved.includes(nameOf(ribbon));
        drawAll();
    }
    drawAll();
    return {
        away, take, save, load,
        update(delta) { time.value += delta; },
        bonus: (name) => bonuses[name] ?? 0,
        total: list.length,
        get found() { return count(); },
        areas: plan.map(({ name, at }) => ({
            name, total: at.length,
            get found() {
                return list.filter(({ area, isFound }) => isFound && area === name).length;
            }
        })),
        rewards: rewards.map((reward) => ({
            ...reward, name: rewardText(reward), icon: rewardIcon(reward),
            get isDone() { return count() >= reward.at; }
        }))
    };
}
