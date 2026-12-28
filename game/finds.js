import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createKit } from '../world/kit.js';
import { props } from '../world/props.js';
import { metresPerUnit, toWorld } from '../world/scale.js';
const iron = { surface: 'metal', color: 0x57534d, solid: false };
const gold = { surface: 'metal', color: 0xb98a3a, solid: false };
const white = { surface: 'stone', color: 0xe9dcc3, solid: false };
const wood = { surface: 'wood', color: 0x7a5230, solid: false };

const models = {
    ...props,
    bell(kit) {
        kit.pole([0, 0.1, 0], [0, 0.42, 0], 0.2, { ...gold, taper: 0.5, sides: 14 });
        kit.ball(0, 0.06, 0, 0.12, 0.12, 0.12, iron);
        kit.ball(0, 0.47, 0, 0.14, 0.12, 0.14, gold);
    },
    shell(kit) {
        for (let i = 0; i < 5; i++) {
            const size = 0.3 - i * 0.05;
            kit.ball(i * 0.1, 0.12, i * 0.03, size, size, size * 0.9, white);
        }
    },
    cup(kit) {
        const shape = new THREE.CylinderGeometry(0.13, 0.1, 0.22, 14);
        kit.add(shape, { surface: 'metal', color: 0x9a4a00, at: [0, 0.12, 0] });
        kit.pole([0.12, 0.17, 0], [0.22, 0.12, 0], 0.02, iron);
    },
    breadfruit(kit) {
        kit.ball(0, 0.14, 0, 0.32, 0.3, 0.32, { surface: 'leaves', color: 0x9cb84a, rough: 0.05 });
        kit.pole([0, 0.28, 0], [0.03, 0.4, 0], 0.02, wood);
    },
    float(kit) {
        kit.ball(0, 0.1, 0, 0.6, 0.6, 0.6, { surface: 'metal', color: 0x3f8f7a });
        kit.pole([0, 0.35, 0], [0, 1.1, 0], 0.025, wood);
        kit.cloth(0.22, 0.95, 0, 0.42, 0.28, { color: 0xe9dcc3 });
    },
    book(kit) {
        kit.box(0, 0.05, 0, 0.42, 0.09, 0.32, { surface: 'cloth', color: 0x7c3f2a, solid: false });
        kit.box(0, 0.05, 0.01, 0.39, 0.06, 0.32, white);
    },
    radio(kit) {
        kit.box(0, 0.2, 0, 0.5, 0.36, 0.24, { surface: 'concrete', color: 0x55663a, solid: false });
        kit.pole([0.2, 0.36, 0], [0.32, 0.95, 0], 0.012, iron);
        kit.ball(-0.1, 0.22, 0.12, 0.2, 0.2, 0.04, iron);
    }
};

export function createFinds({ scene, places, ground, jobs }) {
    const mesh = new THREE.Mesh(
        new THREE.BufferGeometry(), places.loose.axe.material
    );
    mesh.name = 'Finds';
    mesh.visible = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.scale.setScalar(toWorld(1));
    scene.add(mesh);
    let drawn = '';

    function show() {
        const open = jobs.taken.filter(({ kind, find }) => kind === 'find' && models[find]);
        const things = open.flatMap((job) => jobs.left(job).map((place) =>
            ({ ...place, type: job.find })));
        const look = things.map(({ type, x, z }) => `${type} ${x} ${z}`).join();
        if (look === drawn) return;
        drawn = look;
        mesh.geometry.dispose();
        mesh.visible = things.length > 0;
        if (!mesh.visible) return;

        const [{ x, z }] = things;
        const kit = createKit(() => 0);
        for (const item of things) {
            const y = Math.max(ground.heightAt(item.x, item.z), 0) * metresPerUnit;
            kit.moveTo(
                (item.x - x) * metresPerUnit, y, (item.z - z) * metresPerUnit,
                item.x * 40, 0.12, 0.08
            );
            models[item.type](kit, item);
        }
        mesh.geometry = mergeGeometries(kit.parts);
        mesh.position.set(x, 0, z);
    }
    return { mesh, show };
}
