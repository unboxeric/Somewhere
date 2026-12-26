import * as THREE from 'three';
import { toWorld, worldSize } from './scale.js';

// Player movement (everything in seconds)
const player = {
    eyeHeight: 1.7,
    walkSpeed: 2.6,
    runSpeed: 7,
    jumpSpeed: 4.2,
    gravity: 11,
    steepest: 1.2,
    deepest: 1.1,
    headBob: 0.035,
    mouseSpeed: 0.002
};

export function createExploration(camera, controls, renderer, terrain) {
    const canvas = renderer.domElement;
    const heights = terrain.geometry.attributes.position;
    const cells = 768;
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const direction = new THREE.Vector3();
    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const velocity = new THREE.Vector3();
    const feet = new THREE.Vector3();
    const rotation = new THREE.Euler(0, 0, 0, 'YXZ');
    const savedPosition = new THREE.Vector3();
    const savedTarget = new THREE.Vector3();
    const keys = new Set();
    let active = false;
    let flying = false;
    let onGround = true;
    let fallSpeed = 0;
    let walked = 0;

    function heightAt(x, z) {
        const u = (x / worldSize + 0.5) * cells;
        const v = (z / worldSize + 0.5) * cells;
        const column = Math.floor(u);
        const row = Math.floor(v);
        if (column < 0 || row < 0 || column >= cells || row >= cells) {
            return -Infinity;
        }
        const s = u - column;
        const t = v - row;
        const a = row * (cells + 1) + column;
        const b = a + cells + 1;
        const left = heights.getY(b);
        const top = heights.getY(a + 1);

        if (s + t < 1) {
            const corner = heights.getY(a);
            return corner + (top - corner) * s + (left - corner) * t;
        }
        const corner = heights.getY(b + 1);
        return corner + (left - corner) * (1 - s) + (top - corner) * (1 - t);
    }

    function stand(x, z) {
        feet.set(x, heightAt(x, z), z);
        velocity.set(0, 0, 0);
        fallSpeed = 0;
        onGround = true;
        flying = false;
        camera.position.copy(feet);
        camera.position.y += toWorld(player.eyeHeight);
    }

    function enter() {
        if (active) return;
        savedPosition.copy(camera.position);
        savedTarget.copy(controls.target);
        controls.enabled = false;
        rotation.setFromQuaternion(camera.quaternion, 'YXZ');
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

    function lookAhead() {
        rotation.x = 0;
        rotation.z = 0;
        camera.quaternion.setFromEuler(rotation);
    }

    function onKeyDown(event) {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (event.code === 'KeyV' && !event.repeat) {
            if (active) {
                exit();
                return;
            }
            const { x, z } = controls.target;
            enter();

            flying = heightAt(x, z) < 0;
            if (!flying) {
                stand(x, z);
                lookAhead();
            }
            return;
        }
        if (!active) return;
        if (event.code === 'KeyX' && !event.repeat) {
            const { x, y, z } = camera.position;
            const deep = heightAt(x, z) < -toWorld(player.deepest);
            if (!flying) {
                flying = true;
            } else if (!deep) {
                // Fall to the ground from where you are
                stand(x, z);
                feet.y = Math.max(feet.y, y - toWorld(player.eyeHeight));
                onGround = false;
            }
            return;
        }
        keys.add(event.code);
        if (event.code === 'Space') event.preventDefault();
    }

    function onKeyUp(event) {
        keys.delete(event.code);
    }

    function onMouseMove(event) {
        if (!active || document.pointerLockElement !== canvas) return;
        rotation.y -= event.movementX * player.mouseSpeed;
        rotation.x = THREE.MathUtils.clamp(
            rotation.x - event.movementY * player.mouseSpeed,
            -Math.PI / 2 + 0.01,
            Math.PI / 2 - 0.01
        );
        camera.quaternion.setFromEuler(rotation);
    }

    function onDoubleClick(event) {
        if (active) return;
        const rect = canvas.getBoundingClientRect();
        mouse.set(
            (event.clientX - rect.left) / rect.width * 2 - 1,
            -(event.clientY - rect.top) / rect.height * 2 + 1
        );
        camera.updateMatrixWorld();
        raycaster.setFromCamera(mouse, camera);
        const [hit] = raycaster.intersectObject(terrain, false);

        if (!hit || hit.point.y < 0) return;
        enter();
        stand(hit.point.x, hit.point.z);
        lookAhead();
    }

    function onClick() {
        if (active && document.pointerLockElement !== canvas) {
            canvas.requestPointerLock();
        }
    }

    function clearKeys() {
        keys.clear();
    }

    function readKeys() {
        direction.set(0, 0, 0);
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        right.crossVectors(forward, camera.up).normalize();
        if (keys.has('KeyW')) direction.add(forward);
        if (keys.has('KeyS')) direction.sub(forward);
        if (keys.has('KeyD')) direction.add(right);
        if (keys.has('KeyA')) direction.sub(right);
        return keys.has('ShiftLeft') || keys.has('ShiftRight');
    }

    function fly(delta, fast) {
        if (keys.has('Space')) direction.y += 1;
        if (keys.has('KeyC')) direction.y -= 1;
        if (direction.lengthSq() === 0) return;
        direction.normalize();
        camera.position.addScaledVector(
            direction,
            toWorld(fast ? 65 : 5) * delta
        );
    }

    function canStand(x, z) {
        const ground = heightAt(x, z);
        const distance = Math.hypot(x - feet.x, z - feet.z);
        const climb = ground - heightAt(feet.x, feet.z);
        return climb <= distance * player.steepest &&
            (ground > -toWorld(player.deepest) || climb > 0);
    }

    function walk(delta, fast) {
        const depth = Math.max(0, -feet.y) / toWorld(player.deepest);
        const speed = toWorld(fast ? player.runSpeed : player.walkSpeed)
            * (1 - Math.min(depth, 1) * 0.65);
        if (direction.lengthSq() > 0) direction.normalize();
        direction.multiplyScalar(speed);

        velocity.lerp(direction, 1 - Math.exp(-delta * 9));
        const x = feet.x + velocity.x * delta;
        const z = feet.z + velocity.z * delta;
        const before = { x: feet.x, z: feet.z };
        if (canStand(x, z)) {
            feet.x = x;
            feet.z = z;
        } else if (canStand(x, feet.z)) {
            feet.x = x;
        } else if (canStand(feet.x, z)) {
            feet.z = z;
        }
        const moved = Math.hypot(feet.x - before.x, feet.z - before.z);
        const ground = heightAt(feet.x, feet.z);
        if (onGround && keys.has('Space') && depth < 0.6) {
            fallSpeed = toWorld(player.jumpSpeed);
            onGround = false;
        }
        if (onGround) {
            const soft = 1 - Math.exp(-delta * 16);
            feet.y = Math.max(
                THREE.MathUtils.lerp(feet.y, ground, soft),
                ground - toWorld(0.2)
            );
            walked += moved;
        } else {
            fallSpeed -= toWorld(player.gravity) * delta;
            feet.y += fallSpeed * delta;
            if (feet.y <= ground) {
                feet.y = ground;
                fallSpeed = 0;
                onGround = true;
            }
        }
        const steps = Math.sin(walked / toWorld(1.5) * Math.PI * 2);
        const bob = delta > 0
            ? steps * player.headBob * Math.min(moved / delta / speed, 1)
            : 0;
        camera.position.set(
            feet.x,
            feet.y + toWorld(player.eyeHeight + bob),
            feet.z
        );
    }

    function update(delta) {
        if (!active || document.pointerLockElement !== canvas) return;
        const time = Math.min(delta, 0.05);
        const fast = readKeys();
        if (flying) {
            fly(time, fast);
        } else {
            walk(time, fast);
        }
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', clearKeys);
    canvas.addEventListener('dblclick', onDoubleClick);
    canvas.addEventListener('click', onClick);

    function dispose() {
        if (active) exit();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', clearKeys);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('pointerlockchange', clearKeys);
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