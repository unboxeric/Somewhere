import * as THREE from 'three';
import { toWorld } from './scale.js';

export function createExploration(
    camera,
    controls,
    renderer,
    terrain
) {
    const canvas = renderer.domElement;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const direction = new THREE.Vector3();
    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();

    const rotation = new THREE.Euler(0, 0, 0, 'YXZ');

    const savedPosition = new THREE.Vector3();
    const savedTarget = new THREE.Vector3();

    const keys = new Set();

    let active = false;

    function enter() {
        if (active) return;

        savedPosition.copy(camera.position);
        savedTarget.copy(controls.target);

        controls.enabled = false;

        rotation.setFromQuaternion(
            camera.quaternion,
            'YXZ'
        );

        active = true;

        canvas.requestPointerLock();
    }

    function exit() {
        active = false;

        keys.clear();

        if (document.pointerLockElement === canvas) {
            document.exitPointerLock();
        }

        camera.position.copy(savedPosition);
        controls.target.copy(savedTarget);

        controls.enabled = true;

        controls.update();
    }

    function onKeyDown(event) {
        if (
            event.metaKey ||
            event.ctrlKey ||
            event.altKey
        ) return;

        if (event.code === 'KeyV' && !event.repeat) {
            if (active) {
                exit();
            } else {
                enter();
            }

            return;
        }

        if (!active) return;

        keys.add(event.code);

        if (event.code === 'Space') {
            event.preventDefault();
        }
    }

    function onKeyUp(event) {
        keys.delete(event.code);
    }

    function onMouseMove(event) {
        if (!active) return;

        if (document.pointerLockElement !== canvas) {
            return;
        }

        const sensitivity = 0.002;

        rotation.y -= event.movementX * sensitivity;
        rotation.x -= event.movementY * sensitivity;

        rotation.x = THREE.MathUtils.clamp(
            rotation.x,
            -Math.PI / 2 + 0.01,
            Math.PI / 2 - 0.01
        );

        camera.quaternion.setFromEuler(rotation);
    }

    function onDoubleClick(event) {
        if (active) return;

        const rect = canvas.getBoundingClientRect();

        mouse.x =
            ((event.clientX - rect.left) / rect.width) * 2 - 1;

        mouse.y =
            -((event.clientY - rect.top) / rect.height) * 2 + 1;

        camera.updateMatrixWorld();

        raycaster.setFromCamera(mouse, camera);

        const hits = raycaster.intersectObject(
            terrain,
            false
        );

        if (!hits.length) return;

        enter();

        camera.position.copy(hits[0].point);

        camera.position.y += toWorld(1.8);

        rotation.x = 0;
        rotation.z = 0;

        camera.quaternion.setFromEuler(rotation);
    }

    function onClick() {
        if (
            active &&
            document.pointerLockElement !== canvas
        ) {
            canvas.requestPointerLock();
        }
    }

    function clearKeys() {
        keys.clear();
    }

    function update(delta) {
        if (!active) return;

        if (document.pointerLockElement !== canvas) {
            return;
        }

        const fast =
            keys.has('ShiftLeft') ||
            keys.has('ShiftRight');

        const speed = fast
            ? toWorld(65)
            : toWorld(5);

        direction.set(0, 0, 0);

        camera.getWorldDirection(forward);

        forward.y = 0;
        forward.normalize();

        right.crossVectors(
            forward,
            camera.up
        ).normalize();

        if (keys.has('KeyW')) {
            direction.add(forward);
        }

        if (keys.has('KeyS')) {
            direction.sub(forward);
        }

        if (keys.has('KeyD')) {
            direction.add(right);
        }

        if (keys.has('KeyA')) {
            direction.sub(right);
        }

        if (keys.has('Space')) {
            direction.y += 1;
        }

        if (keys.has('KeyC')) {
            direction.y -= 1;
        }

        if (direction.lengthSq() > 0) {
            direction.normalize();

            camera.position.addScaledVector(
                direction,
                speed * Math.min(delta, 0.05)
            );
        }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);

    document.addEventListener('mousemove', onMouseMove);

    document.addEventListener(
        'pointerlockchange',
        clearKeys
    );

    canvas.addEventListener('dblclick', onDoubleClick);
    canvas.addEventListener('click', onClick);

    function dispose() {
        if (active) exit();

        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', clearKeys);

        document.removeEventListener('mousemove', onMouseMove);

        document.removeEventListener(
            'pointerlockchange',
            clearKeys
        );

        canvas.removeEventListener('dblclick', onDoubleClick);
        canvas.removeEventListener('click', onClick);
    }

    return {
        update,
        dispose,

        get active() {
            return active;
        }
    };
}