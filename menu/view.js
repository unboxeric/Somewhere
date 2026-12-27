import * as THREE from 'three';
import { toWorld } from '../world/scale.js';
import { design } from './design.js';

export function createMenuView(camera) {
    const { view } = design;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rotation = new THREE.Euler(0, 0, 0, 'YXZ');
    const away = Math.hypot(view.lookX - view.x, view.lookZ - view.z);
    const aheadX = (view.lookX - view.x) / away;
    const aheadZ = (view.lookZ - view.z) / away;
    let time = 0;

    function update(delta) {
        if (!calm.matches) time += Math.min(delta, 0.1);
        if (camera.fov !== view.fieldOfView) {
            camera.fov = view.fieldOfView;
            camera.updateProjectionMatrix();
        }
        const turn = time / view.seconds * Math.PI * 2;
        const side = toWorld(view.sway) * Math.sin(turn);
        const ahead = toWorld(view.sway) * 0.6 * Math.sin(turn * 0.5);
        camera.position.set(
            view.x - aheadZ * side + aheadX * ahead,
            toWorld(view.height + Math.sin(time * 0.7) * 0.25),
            view.z + aheadX * side + aheadZ * ahead
        );

        const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        rotation.x = Math.atan((view.horizon * 2 - 1) * half);
        rotation.y = Math.atan2(
            camera.position.x - view.lookX, camera.position.z - view.lookZ
        );
        camera.quaternion.setFromEuler(rotation);
    }
    return { update };
}